"""Format the audible mix without accepting paths or media containers over HTTP."""

import asyncio
import io
import json
import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np
from aiohttp import web

MIME = {
    "wav": "audio/wav",
    "flac": "audio/flac",
    "mp3": "audio/mpeg",
    "ogg": "audio/ogg",
    "opus": "audio/ogg",
}


def encode(pcm, rate, channels, fmt, metadata=None):
    if fmt not in MIME or channels not in (1, 2) or not 8000 <= rate <= 192000:
        raise ValueError("Sprawdź format, liczbę kanałów i częstotliwość próbkowania.")
    buf = io.BytesIO()
    if fmt == "wav":
        with wave.open(buf, "wb") as stream:
            stream.setparams((channels, 2, rate, 0, "NONE", ""))
            stream.writeframes(pcm)
        return buf.getvalue()
    if fmt == "ogg":
        # PyAV wheels on Linux do not always include the Vorbis encoder.
        program = shutil.which("ffmpeg")
        if not program:
            raise RuntimeError(
                "Do OGG Vorbis zainstaluj FFmpeg z libvorbis na serwerze."
            )
        try:
            return subprocess.run(
                [
                    program,
                    "-v",
                    "error",
                    "-f",
                    "s16le",
                    "-ar",
                    str(rate),
                    "-ac",
                    str(channels),
                    "-i",
                    "pipe:0",
                    "-c:a",
                    "libvorbis",
                    "-q:a",
                    "6",
                    "-f",
                    "ogg",
                    "pipe:1",
                ],
                input=pcm,
                capture_output=True,
                check=True,
                timeout=180,
            ).stdout
        except subprocess.SubprocessError as exc:
            raise RuntimeError(
                "Nie udało się zapisać OGG. Sprawdź FFmpeg i libvorbis."
            ) from exc

    import av

    codec = {"flac": "flac", "mp3": "libmp3lame", "opus": "libopus"}[fmt]
    layout = "stereo" if channels == 2 else "mono"
    target = (
        48000
        if fmt == "opus" or (fmt == "mp3" and rate not in (44100, 48000))
        else rate
    )
    audio = np.frombuffer(pcm, dtype="<i2")
    with av.open(buf, mode="w", format=fmt) as container:
        if metadata:
            container.metadata.update(metadata)
        out = container.add_stream(codec, rate=target, layout=layout)
        if fmt != "flac":
            out.bit_rate = 320000 if fmt == "mp3" else 192000
        for offset in range(0, audio.size, 32768):
            data = audio[offset : offset + 32768].reshape(1, -1)
            frame = av.AudioFrame.from_ndarray(data, format="s16", layout=layout)
            frame.sample_rate = rate
            container.mux(out.encode(frame))
        container.mux(out.encode(None))
    return buf.getvalue()


class SaveStudioAudio:
    CATEGORY = "Muzyka / Studio"
    RETURN_TYPES = ("AUDIO",)
    RETURN_NAMES = ("audio",)
    FUNCTION = "save"
    OUTPUT_NODE = True
    DESCRIPTION = "Tryb Studio pobiera format z połączonego edytora. Własny wybór dotyczy tylko tego zapisu."

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "audio": ("AUDIO",),
                "filename_prefix": ("STRING", {"default": "audio/Studio"}),
                "format": (
                    ["Studio", *MIME],
                    {
                        "tooltip": "Studio odczytuje format bezpośrednio z edytora lub przez Mikser YuE2. W innych układach użyje FLAC."
                    },
                ),
            },
            "hidden": {"prompt": "PROMPT", "extra_pnginfo": "EXTRA_PNGINFO"},
        }

    def save(self, audio, filename_prefix, format, prompt=None, extra_pnginfo=None):
        import folder_paths
        from comfy.cli_args import args

        fmt = "flac" if format == "Studio" else format
        if fmt not in MIME:
            raise ValueError("Nieznany format nagrania.")
        folder, name, counter, sub, _ = folder_paths.get_save_image_path(
            filename_prefix, folder_paths.get_output_directory()
        )
        metadata = {}
        if not args.disable_metadata:
            if prompt is not None:
                metadata["prompt"] = json.dumps(prompt)
            if extra_pnginfo and "workflow" in extra_pnginfo:
                metadata["workflow"] = json.dumps(extra_pnginfo["workflow"])
        files = []
        for batch, samples in enumerate(audio["waveform"]):
            pcm = samples.detach().cpu().float().T.contiguous().numpy()
            # Match the editor's peak protection without changing the AUDIO output.
            peak = max(1.0, float(pcm.max()), -float(pcm.min()))
            raw = (pcm * (32767 / peak)).round().astype("<i2").tobytes()
            data = encode(
                raw, int(audio["sample_rate"]), samples.shape[0], fmt, metadata
            )
            prefix = name.replace("%batch_num%", str(batch))
            while True:
                file = f"{prefix}_{counter:05}.{fmt}"
                counter += 1
                try:
                    with (Path(folder) / file).open("xb") as f:
                        f.write(data)
                    break
                except FileExistsError:
                    continue
            files.append({"filename": file, "subfolder": sub, "type": "output"})
        return {"ui": {"audio": files}, "result": (audio,)}


def register_export(routes):
    # Only signed 16-bit stereo samples, 44100 Hz. Never open uploaded files.
    slots = asyncio.Semaphore(2)

    @routes.post("/music-studio/export/{fmt}")
    async def export(request):
        fmt = request.match_info["fmt"]
        if fmt not in MIME or request.content_type != "application/octet-stream":
            raise web.HTTPBadRequest(text="Nieznany format eksportu.")
        limit = 15 * 60 * 44100 * 4
        size = request.content_length
        if not size or size % 4:
            raise web.HTTPBadRequest(text="Brak pełnych próbek stereo.")
        if size > limit:
            raise web.HTTPRequestEntityTooLarge(max_size=limit, actual_size=size)
        if slots.locked():
            raise web.HTTPServiceUnavailable(
                text="Trwa inny eksport. Spróbuj za chwilę."
            )
        async with slots:
            pcm = await request.read()
            if len(pcm) != size:
                raise web.HTTPBadRequest(text="Niekompletny miks.")
            try:
                data = await asyncio.to_thread(encode, pcm, 44100, 2, fmt)
            except RuntimeError as exc:
                raise web.HTTPBadRequest(text=str(exc)) from exc
            except (OSError, ValueError) as exc:
                raise web.HTTPBadRequest(
                    text="Serwer nie obsługuje tego kodera."
                ) from exc
            return web.Response(
                body=data, content_type=MIME[fmt], headers={"Cache-Control": "no-store"}
            )
