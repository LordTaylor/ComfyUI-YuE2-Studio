import { accompaniments } from "./accompaniment.mjs?v=6";
import { transcribe } from "./melody.mjs?v=6";
import { phrase } from "./music.mjs?v=6";

const $ = (id) => document.getElementById(id);
const limit = 12;
const mic = $("humMic");
const dialog = $("humming");
const canvas = $("signal");
const pen = canvas.getContext("2d");
const color = () => getComputedStyle(dialog).getPropertyValue("--mint");
const available = () =>
  navigator.mediaDevices?.getUserMedia && window.MediaRecorder;
function message(text, error = false) {
  $("humStatus").classList.toggle("error", error);
  $("humStatus").textContent = text;
}
function draw(result) {
  pen.clearRect(0, 0, canvas.width, canvas.height);
  $("humEmpty").hidden = !!result;
  if (!result) return;
  pen.fillStyle = color();
  const dx = canvas.width / 32;
  const pitches = result.notes.filter((n) => n !== null);
  const low = Math.min(0, ...pitches),
    high = Math.max(11, ...pitches);
  const dy = canvas.height / (high - low + 1);
  for (const { n, i, length } of phrase(result.notes, result.held)) {
    if (n === null) continue;
    pen.fillRect(
      i * dx + 2,
      (high - n + 0.16) * dy,
      length * dx - 4,
      dy * 0.68,
    );
  }
}

// decodeAudioData expands the entire file. Check the duration before
// decoding a compressed file, even though we only analyse a short excerpt.
async function checkFile(file) {
  if (file.size > 16 * 1024 * 1024)
    throw Error(
      "Wybierz krótsze nagranie do 16 MiB albo skorzystaj ze ścieżki.",
    );
  const probe = new Audio();
  const url = URL.createObjectURL(file);
  let timeout;
  try {
    await new Promise((resolve) => {
      probe.preload = "metadata";
      probe.onloadedmetadata = probe.onerror = resolve;
      timeout = setTimeout(resolve, 5000);
      probe.src = url;
    });
    if (!Number.isFinite(probe.duration))
      throw Error(
        "Nie mogę sprawdzić długości pliku. Zapisz krótki fragment jako WAV.",
      );
    if (probe.duration > 60)
      throw Error(
        "Plik jest dłuższy niż minuta. Wybierz krótki fragment albo skorzystaj ze ścieżki.",
      );
  } finally {
    clearTimeout(timeout);
    probe.removeAttribute("src");
    probe.load();
    URL.revokeObjectURL(url);
  }
}

// Each opening owns the recording, audio buffers and outstanding permission
// request. Closing before permission is granted must release the late stream.
export function setupHumming({ audio, playNotes, flash, pause, clip, apply }) {
  let session = 0,
    capture,
    take,
    melody,
    variants,
    selection,
    current,
    selected,
    players = [];
  function stopListening() {
    for (const node of players) node.stop();
    players = [];
    current = null;
    $("humOriginal").textContent = "▷ Nagranie";
    $("humPreview").textContent = "▷ Rozpoznane nuty";
    $("humTogether").textContent = "▷ Z akordami";
  }
  function release() {
    const active = capture;
    capture = null;
    if (!active) return;
    clearTimeout(active.timeout);
    cancelAnimationFrame(active.frame);
    if (active.recorder?.state === "recording") active.recorder.stop();
    active.stream.getTracks().forEach((track) => track.stop());
  }
  function reset() {
    ++session;
    release();
    stopListening();
    take = melody = variants = null;
    $("humResult").hidden = true;
    draw(null);
  }
  function controls(busy) {
    mic.disabled = !available() || (busy && !capture);
    mic.classList.toggle("recording", !!capture);
    mic.textContent = capture ? "■ Zatrzymaj" : "● Nagraj";
    $("humClip").disabled = busy || !selected;
    $("humFile").disabled = busy;
  }
  function open() {
    pause();
    reset();
    selected = clip();
    controls(false);
    $("micHint").hidden = !!available();
    $("micHint").textContent = window.isSecureContext
      ? "Ta przeglądarka nie obsługuje nagrywania. Możesz wczytać plik."
      : "Mikrofon wymaga HTTPS lub lokalnego adresu ComfyUI (localhost). Tutaj możesz wczytać nagranie z dyktafonu.";
    $("humClip").title = selected
      ? selected.name
      : "Najpierw wybierz nagranie na osi czasu.";
    message("Rozpoznam pierwsze 12 s. Wybierz plik do minuty i 16 MiB.");
    dialog.showModal();
  }
  function close() {
    reset();
    selected = null;
    dialog.close();
  }
  $("hum").onclick = open;
  $("humClose").onclick = close;
  dialog.oncancel = close;
  window.addEventListener("pagehide", close);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && capture) finish();
  });
  const alive = (id) => id === session && dialog.open;
  function failed(id, text) {
    if (!alive(id)) return;
    reset();
    controls(false);
    message(text, true);
  }
  function choose(name) {
    selection = name;
    const { key, chords } = variants[name];
    for (const b of $("humVariants").children)
      b.setAttribute("aria-pressed", String(name === b.value));
    $("humKey").textContent = key
      .replace(" minor", " moll")
      .replace(" major", " dur");
    $("humChords").replaceChildren(
      ...chords.map((chord) => {
        const el = document.createElement("span");
        el.textContent = chord;
        return el;
      }),
    );
    $("humApply").textContent =
      name === "keep" ? "Wstaw nuty" : "Wstaw z akordami";
    $("humInfo").textContent =
      (melody.moved
        ? "Strzałki na siatce pokażą dźwięki grane wyżej lub niżej. "
        : "") +
      (name === "keep"
        ? "Wstawisz melodię bez zmiany tonacji i akordów."
        : "Wstawisz melodię, tonację i cztery akordy. Cofnij przywróci poprzedni motyw.");
    if (current === $("humTogether")) {
      stopListening();
      listen($("humTogether"));
    }
  }
  if (flash) {
    $("humHarmony").hidden = $("humTogether").hidden = false;
    for (const button of $("humVariants").children)
      button.onclick = () => choose(button.value);
  }
  async function analyse(id, blob, track) {
    if (!alive(id)) return;
    controls(true);
    message("Szukam melodii…");
    try {
      if (blob instanceof File) await checkFile(blob);
      if (!alive(id)) return;
      const buffer = track
        ? track.buffer
        : await audio().decodeAudioData(await blob.arrayBuffer());
      if (!alive(id)) return;
      const begin = track?.begin ?? 0;
      const seconds = Math.min(limit, (track?.end ?? buffer.duration) - begin);
      const result = await transcribe(buffer, begin, seconds);
      if (!alive(id)) return;
      take = { buffer, begin, seconds };
      melody = result;
      draw(result);
      message(
        "Rozpoznane dźwięki · " + result.count + "   /   Motyw na 2 takty",
      );
      $("humTempo").checked = false;
      $("humTempoText").textContent =
        "Dopasuj tempo do nagrania (około " + result.bpm + " BPM)";
      $("humInfo").textContent =
        (result.moved
          ? "Strzałki na siatce pokażą dźwięki grane wyżej lub niżej. "
          : "") +
        "Wstawienie zastąpi motyw i włączy „Moja melodia”. Nuty poprawisz na siatce albo cofniesz jednym kliknięciem.";
      if (flash) {
        const state = flash.read();
        variants = {
          ...accompaniments(result.notes, result.held, state),
          keep: state,
        };
        choose("auto");
      }
      $("humResult").hidden = false;
      controls(false);
    } catch (e) {
      failed(
        id,
        e instanceof DOMException
          ? "Nie udało się odczytać dźwięku. Spróbuj z plikiem WAV."
          : e.message,
      );
    }
  }
  function finish() {
    if (!capture) return;
    release();
    controls(true);
    message("Odczytuję nagranie…");
  }
  mic.onclick = async () => {
    if (capture) return finish();
    reset();
    const id = session;
    controls(true);
    message("Czekam na dostęp do mikrofonu…");
    try {
      const ctx = audio();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: false,
          echoCancellation: false,
          autoGainControl: false,
        },
      });
      if (!alive(id) || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        failed(id, "Wróć do karty i spróbuj ponownie.");
        return;
      }
      capture = { stream };
      const recorder = (capture.recorder = new MediaRecorder(stream));
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (alive(id) && e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () =>
        failed(id, "Nagrywanie przerwane. Sprawdź mikrofon.");
      recorder.onstop = () => {
        if (!alive(id)) return;
        release();
        analyse(id, new Blob(chunks, { type: recorder.mimeType }));
      };
      const meter = ctx.createAnalyser();
      // Some browsers cannot connect a 48 kHz mic to a 44.1 kHz meter.
      // Keep MediaRecorder running even when there is no live waveform.
      let showWave = true;
      try {
        ctx.createMediaStreamSource(stream).connect(meter);
      } catch {
        showWave = false;
      }
      const samples = new Float32Array(512);
      meter.fftSize = samples.length;
      recorder.start();
      controls(true);
      capture.timeout = setTimeout(finish, limit * 1000);
      const start = performance.now();
      let previousSecond = -1;
      $("humEmpty").hidden = true;
      pen.strokeStyle = color();
      pen.lineWidth = 3;
      function wave() {
        const elapsed = (performance.now() - start) / 1000;
        if (previousSecond !== Math.floor(elapsed)) {
          previousSecond = Math.floor(elapsed);
          message("Nagrywam · " + previousSecond + " / 12 s");
        }
        if (!showWave) {
          pen.fillStyle = color();
          pen.fillRect(
            0,
            canvas.height / 2,
            (canvas.width * elapsed) / limit,
            4,
          );
          capture.frame = requestAnimationFrame(wave);
          return;
        }
        meter.getFloatTimeDomainData(samples);
        let peak = 0.1;
        for (const v of samples) peak = Math.max(peak, Math.abs(v));
        pen.clearRect(0, 0, canvas.width, canvas.height);
        pen.beginPath();
        samples.forEach((v, i) =>
          pen.lineTo(
            (i * canvas.width) / samples.length,
            canvas.height * (0.5 - (0.44 * v) / peak),
          ),
        );
        pen.stroke();
        capture.frame = requestAnimationFrame(wave);
      }
      wave();
    } catch (e) {
      failed(
        id,
        e.name === "NotAllowedError"
          ? "Brak zgody na mikrofon. Zezwól na nagrywanie w przeglądarce lub wybierz plik."
          : "Nie mogę uruchomić mikrofonu. Sprawdź urządzenie lub wybierz plik.",
      );
    }
  };
  $("humFile").onclick = () => {
    stopListening();
    $("humInput").click();
  };
  $("humInput").onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    reset();
    analyse(session, file);
  };
  $("humClip").onclick = () => {
    reset();
    analyse(session, null, selected);
  };
  function tempo() {
    return $("humTempo").checked ? melody.bpm : +$("tempo_BPM").value || 90;
  }
  $("humTempo").onchange = stopListening;
  function listen(button) {
    const same = current === button;
    stopListening();
    if (same) return;
    const c = audio(),
      now = c.currentTime;
    current = button;
    if (button === $("humOriginal")) {
      const node = c.createBufferSource();
      node.buffer = take.buffer;
      node.connect(c.destination);
      node.start(now, take.begin, take.seconds);
      players.push(node);
    } else {
      const dt = 15 / Math.max(40, Math.min(210, tempo()));
      const chords =
        button === $("humTogether") ? variants[selection].chords : null;
      players = playNotes(c, now, dt, melody.notes, melody.held, chords);
    }
    button.textContent = "■ Zatrzymaj";
    const playing = players;
    let pending = playing.length;
    for (const node of playing)
      node.onended = () => {
        if (--pending === 0 && players === playing) stopListening();
      };
  }
  for (const id of ["humOriginal", "humPreview", "humTogether"])
    $(id).onclick = () => listen($(id));
  for (const id of ["humApply", "humSounds"])
    $(id).onclick = () => {
      const result = melody;
      const changeTempo = $("humTempo").checked;
      const fitted = selection === "keep" ? null : variants?.[selection];
      close();
      apply(result, changeTempo, fitted);
      if (id === "humSounds") $("sounds").click();
    };
  $("hum").disabled = false;
  return close;
}
