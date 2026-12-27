"""Loopback-only client for the local ACE Music V1 Flash service."""

import io
import json
import os
import re
import signal
import socket
import subprocess
import time
from contextlib import contextmanager, suppress
from http.client import HTTPConnection, HTTPException

import numpy as np
import torch


def _call(port, path, body=None, *, audio=False):
    data = None if body is None else json.dumps(body, ensure_ascii=False).encode()
    if data and len(data) > 65536:
        raise ValueError("Skróć tekst lub partyturę. Limit zapytania Flash to 64 KiB.")
    # Do not follow redirects or use proxy settings for the local service.
    connection = HTTPConnection(
        "127.0.0.1", port, timeout=120 if audio or path == "sessions" else 15
    )
    try:
        connection.request(
            "POST" if data else "GET",
            "/api/" + path,
            data,
            {"Content-Type": "application/json"},
        )
        response = connection.getresponse()
        if response.status >= 300:
            detail = response.read(500).decode(errors="replace")
            raise RuntimeError(f"ACE Music HTTP {response.status} · {detail}")
        raw = response.read()
        return raw if audio else json.loads(raw)
    finally:
        connection.close()


def _read(port, path, interrupt, process, *, audio=False):
    # A busy worker can miss a poll. Only retry reads, never submit twice.
    for attempt in range(4):
        interrupt()
        if process and process.poll() is not None:
            raise RuntimeError("Proces ACE Music zakończył pracę. Sprawdź log usługi.")
        try:
            return _call(port, path, audio=audio)
        except (OSError, HTTPException):
            if attempt == 3:
                raise
            time.sleep(1)


@contextmanager
def _service():
    # An administrator can opt into a per-job service. Neither executable,
    # command-line arguments nor address come from the workflow.
    launcher = os.environ.get("ACE_FLASH_LAUNCHER")
    if not launcher:
        yield int(os.environ.get("ACE_FLASH_PORT", "23765")), None
        return
    if not os.path.isabs(launcher) or os.name != "posix":
        raise RuntimeError(
            "ACE_FLASH_LAUNCHER wymaga pełnej ścieżki na Linux lub macOS."
        )
    import comfy.model_management as mm

    mm.unload_all_models()
    mm.soft_empty_cache()
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    process = subprocess.Popen([launcher, str(port)], start_new_session=True)
    try:
        yield port, process
    finally:
        # Only the processes started by this job are ours to terminate.
        with suppress(ProcessLookupError):
            os.killpg(process.pid, signal.SIGTERM)
        with suppress(subprocess.TimeoutExpired):
            process.wait(timeout=12)
        with suppress(ProcessLookupError):
            os.killpg(process.pid, signal.SIGKILL)
        process.wait()


def _ready(port, process, interrupt):
    deadline = time.monotonic() + 1800
    while time.monotonic() < deadline:
        interrupt()
        if process and process.poll() is not None:
            raise RuntimeError(
                "Proces ACE Music zakończył się podczas startu. Sprawdź log usługi."
            )
        try:
            if _read(port, "identity", interrupt, process).get("service") != "acemusic":
                raise RuntimeError("Pod wybranym portem nie działa ACE Music.")
            info = _read(port, "info", interrupt, process)
        except ConnectionRefusedError as exc:
            if not process:
                raise RuntimeError(
                    f"Uruchom ACE Music V1 Flash na porcie {port} (acemusic service start)."
                ) from exc
        else:
            if info.get("model", "flash") != "flash":
                raise RuntimeError("Wybierz model Flash w lokalnym ACE Music.")
            status = info.get("readiness")
            if status == "ready":
                return
            if status == "failed":
                raise RuntimeError(
                    "Nie udało się załadować Flash. Sprawdź modele i dostępną pamięć."
                )
            if status == "cold":
                _call(port, "model/wake", {})
        time.sleep(1)
    raise RuntimeError("ACE Music nie osiągnął gotowości w ciągu 30 minut.")


def _decode(data):
    import av

    with av.open(io.BytesIO(data), format="flac") as stream:
        convert = av.AudioResampler(format="fltp", layout="stereo", rate=48000)
        frames = [
            f.to_ndarray()
            for packet in stream.decode(audio=0)
            for f in convert.resample(packet)
        ]
        frames.extend(f.to_ndarray() for f in convert.resample(None))
    if not frames:
        raise RuntimeError("ACE Music zwrócił puste nagranie.")
    return {
        "waveform": torch.from_numpy(np.concatenate(frames, axis=1)).unsqueeze(0),
        "sample_rate": 48000,
    }


def generate(options):
    from comfy.model_management import (
        throw_exception_if_processing_interrupted as interrupt,
    )
    from comfy.utils import ProgressBar

    # Flash truncates the formatted prompt, including its two headings.
    length = len("# Caption\n\n\n# Lyric\n\n") + len(options["caption"])
    if length + max(len(options["lyrics"]), len("[Instrumental]")) > 4096:
        raise ValueError(
            "Opis, tekst i nagłówki mogą mieć razem do 4096 znaków. Skróć tekst lub wybierz mniej kafelków."
        )
    progress = ProgressBar(100)
    with _service() as (port, process):
        _ready(port, process, interrupt)
        interrupt()
        progress.update_absolute(2)
        session = _call(port, "sessions", options)["id"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", session):
            raise RuntimeError("Niepoprawny identyfikator sesji ACE Music.")
        path = "sessions/" + session
        since, produced, last_error = 0, 0, ""
        status = "created"
        deadline = time.monotonic() + 3 * 3600
        try:
            while time.monotonic() < deadline:
                interrupt()
                page = _read(
                    port, f"{path}/events?since={since}&progress=1", interrupt, process
                )
                status = page["status"]
                events = page["events"]
                for event in events:
                    since = event["seq"]
                    if event["event"] == "error":
                        last_error = event["message"]
                    if event["event"] == "audio":
                        produced = event["end"] / 48000
                if status == "complete":
                    break
                if status in ("stopped", "failed", "paused"):
                    raise RuntimeError(last_error or "Sesja ACE Music przerwana.")
                progress.update_absolute(
                    min(98, 3 + int(95 * produced / options["duration"]))
                )
                if len(events) < 256:
                    time.sleep(1)
            else:
                raise RuntimeError("Przekroczono czas oczekiwania na Flash.")
        except BaseException:
            if status not in ("stopped", "failed", "paused", "pausing", "complete"):
                with suppress(Exception):
                    if _call(port, path)["status"] in (
                        "created",
                        "queued",
                        "running",
                        "dispatching",
                    ):
                        _call(port, path + "/stop", {})
            raise
        interrupt()
        result = _decode(_read(port, path + "/flac", interrupt, process, audio=True))
        progress.update_absolute(100)
        return result
