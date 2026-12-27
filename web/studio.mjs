import { accompaniments } from "./accompaniment.mjs?v=6";
import { setupHumming } from "./humming.mjs?v=6";
import { clipName, trackArchive } from "./tracks.mjs?v=6";
import {
  flashGraph,
  flashNotes,
  flashPrompt,
  harmony,
  mountFlash,
} from "./flash.mjs?v=6";
const isFlash = new URLSearchParams(location.search).get("model") === "flash";
const engine = isFlash ? "Flash" : "YuE2";
let flash;
import {
  graph,
  score,
  phrase,
  wav,
  peakLevel,
  pitches,
  soundScenes,
  readSounds,
  describeSounds,
  matchesScene,
  toggleScene,
  chooseSounds,
} from "./music.mjs?v=6";
const $ = (id) => document.getElementById(id);
const make = (tag, text = "") => {
  let e = document.createElement(tag);
  e.textContent = text;
  return e;
};
const say = (text) => ($("message").textContent = text);
const guard =
  (fn) =>
  async (...args) => {
    try {
      say("");
      await fn(...args);
    } catch (e) {
      say(e.message);
    }
  };
const press = (id, on) => $(id).setAttribute("aria-pressed", String(on));
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const root = new URL("../../", import.meta.url);
function sizeHint(exporting, aligned = false) {
  if (!exporting)
    return "Skróć ścieżki albo pobierz WAV lokalnie przez Eksport miksu.";
  return aligned
    ? "Wyłącz wyrównanie, skróć klip lub wybierz WAV."
    : "Skróć nagranie lub wybierz WAV.";
}
async function request(path, options) {
  const r = await fetch(new URL(path, root), options);
  if (
    r.status === 413 &&
    (path === "upload/image" || path.startsWith("music-studio/"))
  )
    throw Error(
      "Nagranie przekracza limit serwera. " + sizeHint(path !== "upload/image"),
    );
  if (!r.ok)
    throw Error("ComfyUI " + r.status + " " + (await r.text()).slice(0, 350));
  return r;
}
const fields = {};
const labels = [
  "Styl",
  "Nastrój",
  "Instrument główny",
  "Akompaniament",
  "Rytm",
  "Rozwój",
  "Głos",
  "Tempo (BPM)",
  "Limit (sekundy)",
  "Energia (1–10)",
  "Numer melodii",
  "Numer wykonania",
  "Opis brzmienia",
  "Słowa piosenki",
];
function controls(schema) {
  Object.entries(schema).forEach(([name, [type, opt]], i) => {
    const l = make("label", labels[i]),
      f = (fields[name] = make(
        Array.isArray(type)
          ? "select"
          : type === "STRING"
            ? "textarea"
            : "input",
      ));
    if (Array.isArray(type)) type.forEach((x) => f.add(new Option(x, x)));
    else if (type === "INT")
      Object.assign(f, {
        type: "number",
        min: opt.min,
        max: opt.max,
        step: opt.step,
        required: true,
      });
    else {
      l.className = "wide";
      f.placeholder =
        name === "tekst"
          ? "Wybierz śpiew. Oddziel refren pustą linią."
          : "Wybierz kafelki lub wpisz własny opis.";
    }
    f.id = name;
    f.value = opt.default;
    f.title =
      opt.tooltip ||
      {
        tempo_BPM:
          "Liczba uderzeń na minutę. Przy 60 słyszysz jeden krok na sekundę, przy 120 dwa.",
        towarzyszy: "Instrument, który gra w tle i wspiera główną melodię.",
        energia:
          "Niższa wartość daje spokojniejszy utwór, wyższa sugeruje mocniejsze granie.",
      }[name] ||
      "";
    if (name === "opis") {
      const section = make("div");
      section.id = "sound-picker";
      const title = make("div");
      l.htmlFor = f.id;
      const more = make("button", "Kafelki");
      more.id = "sounds";
      more.setAttribute("aria-haspopup", "dialog");
      const words = make("button", "Słowa kluczowe");
      words.id = "keywords";
      words.setAttribute("aria-haspopup", "dialog");
      title.append(l, more, words);
      const presets = make("div");
      presets.className = "scenes";
      const setDescription = (value) => {
        f.value = value;
        f.dispatchEvent(new Event("input", { bubbles: true }));
      };
      more.onclick = () => chooseSounds(f.value, setDescription);
      words.onclick = () => chooseSounds(f.value, setDescription, true);
      for (const scene of soundScenes) {
        const b = make("button", scene.label);
        b.title = scene.hint;
        b.onclick = () => {
          const { selected, custom } = readSounds(f.value);
          toggleScene(selected, scene);
          setDescription(describeSounds(custom, selected));
        };
        presets.append(b);
      }
      f.oninput = () => {
        const { selected } = readSounds(f.value);
        soundScenes.forEach((s, i) =>
          presets.children[i].setAttribute(
            "aria-pressed",
            String(matchesScene(s, selected)),
          ),
        );
      };
      const listen = make(
        "button",
        "▶  Jak to brzmi?  ·  Posłuchaj przykładów",
      );
      listen.id = "listen";
      listen.setAttribute("aria-haspopup", "dialog");
      listen.onclick = () =>
        chooseSounds(f.value, setDescription, true, 0, true);
      section.append(title, listen, presets, f);
      $("controls").append(section);
    } else {
      l.append(f);
      $("controls").append(l);
    }
  });
  fields.wokal.onchange = () =>
    (fields.tekst.disabled = fields.wokal.selectedIndex < 3);
  fields.wokal.onchange();
  fields.limit_sekund.oninput = () => {
    let n = +fields.limit_sekund.value;
    fields.limit_sekund.parentNode.firstChild.data =
      "Limit " +
      Math.floor(n / 60) +
      ":" +
      String(n % 60).padStart(2, "0") +
      " (s)";
  };
  fields.limit_sekund.oninput();
}
function settings(validate = true) {
  return Object.fromEntries(
    Object.entries(fields).map(([k, f]) => {
      if (validate && !f.reportValidity())
        throw Error("Sprawdź pole " + f.parentNode.firstChild.data);
      return [k, f.type === "number" ? +f.value : f.value];
    }),
  );
}
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
$("reroll").onclick = () => {
  if (flash) {
    remember();
    held = [];
    notes = flashNotes(flash.read().chords);
    mode(true);
    return;
  }
  fields.melodia.value = random();
  mode(false);
};
$("arrange").onclick = () => (fields.wykonanie.value = random());
let notes = [
  2,
  null,
  null,
  null,
  5,
  null,
  4,
  null,
  9,
  null,
  null,
  null,
  7,
  null,
  5,
  null,
  2,
  null,
  null,
  4,
  null,
  null,
  5,
  null,
  0,
  null,
  null,
  null,
  2,
  null,
  null,
  null,
];
let held = [],
  manual = false,
  history = [],
  cells = [],
  preview = [],
  timer;
let context;
function audio() {
  context ??= new AudioContext({ sampleRate: 44100 });
  if (context.state === "suspended") context.resume();
  return context;
}
function tone(c, n, t, len, gain = 0.23) {
  const o = c.createOscillator(),
    g = c.createGain();
  o.type = "triangle";
  o.frequency.value = 261.6256 * 2 ** (n / 12);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.007);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + len);
  return o;
}
const row = (n) => (n === null ? null : ((n % 12) + 12) % 12);
const validNote = (n) =>
  n === null || (Number.isInteger(n) && n >= -12 && n < 36);
function paint(col = -1) {
  for (const [b, x, y] of cells) {
    const active = row(notes[x]) === y;
    const octave = active ? Math.floor(notes[x] / 12) : 0;
    const continuation = active && held.includes(x);
    b.classList.toggle("note", active);
    b.classList.toggle("held", continuation);
    const arrow =
      !continuation && octave
        ? (octave > 0 ? "↑" : "↓").repeat(Math.abs(octave))
        : "";
    if (b.textContent !== arrow) b.textContent = arrow;
    if (b.dataset.octave !== String(octave)) {
      b.dataset.octave = octave;
      b.title = octave
        ? "Oktawa " + (4 + octave) + (octave > 0 ? " · wyżej" : " · niżej")
        : "";
      b.setAttribute(
        "aria-label",
        pitches[y].replace(/\^(.)/, "$1♯") + (4 + octave) + " krok " + (x + 1),
      );
    }
    b.classList.toggle("cursor", x === col);
  }
}
function mode(on) {
  manual = on;
  press("manual", on);
  press("auto", !on);
  $("roll").classList.toggle("auto", !on);
  if (flash) {
    $("scoreAI").disabled = on;
    updateFitButton();
  }
  $("modeHelp").textContent = on
    ? engine + " zinterpretuje ten motyw. Odsłuch to prosty syntezator."
    : engine + " ułoży własną melodię. Kliknij nutę, by użyć siatki.";
  paint();
}
function readHeld(state) {
  if (!Array.isArray(state.held)) return [];
  return notes.flatMap((n, i) =>
    i && n !== null && n === notes[i - 1] && state.held.includes(i) ? [i] : [],
  );
}
function updateFitButton() {
  const available = manual && notes.some((n) => n !== null);
  $("fitChords").disabled = !available || $("hum").disabled;
  $("fitChords").title = available
    ? "Dobierz tonację i akordy do nut na siatce. Cofnij przywróci poprzednie ustawienia."
    : "Najpierw zanuć lub narysuj melodię na siatce.";
}
function sameHarmony(a, b) {
  return a.key === b.key && a.chords.every((ch, i) => ch === b.chords[i]);
}
function remember(extra = {}) {
  history.push({ notes: [...notes], held, manual, ...extra });
  if (history.length > 80) history.shift();
}
function edit(x, y) {
  remember();
  held = held.filter((i) => i !== x && i !== x + 1);
  const octave = Math.floor((notes[x] ?? 0) / 12);
  notes[x] = row(notes[x]) === y ? null : y + 12 * octave;
  mode(true);
  if (notes[x] !== null) {
    let c = audio();
    tone(c, notes[x], c.currentTime, 0.25);
  }
}
for (let y = 11; y >= 0; y--) {
  const name = pitches[y].replace(/\^(.)/, "$1♯") + "4",
    key = make("button", name);
  key.className = "key";
  key.onclick = () => {
    let c = audio();
    tone(c, y, c.currentTime, 0.4);
  };
  $("roll").append(key);
  for (let x = 0; x < 32; x++) {
    const b = make("button");
    b.className = "cell " + (x % 4 ? "" : "beat ") + (x % 16 ? "" : "measure");
    b.onclick = () => edit(x, y);
    cells.push([b, x, y]);
    $("roll").append(b);
  }
}
mode(false);
$("clear").onclick = () => {
  remember();
  notes.fill(null);
  held = [];
  mode(true);
};
$("undo").onclick = () => {
  if (history.length) {
    hush();
    const previous = history.pop();
    notes = previous.notes;
    held = previous.held;
    if (previous.tempo && fields.tempo_BPM.value === previous.appliedTempo)
      fields.tempo_BPM.value = previous.tempo;
    if (previous.appliedHarmony) {
      const now = flash.read();
      // Keep later manual edits, including loop, language and score settings.
      if (sameHarmony(now, previous.appliedHarmony))
        flash.restore({
          ...now,
          key: previous.harmony.key,
          chords: previous.harmony.chords,
        });
    }
    if (previous.mix && !published) selectOutput(previous.mix, false);
    mode(previous.manual);
  }
};
$("auto").onclick = () => mode(false);
$("manual").onclick = () => mode(true);
function hush() {
  clearInterval(timer);
  preview.forEach((o) => o.stop());
  preview = [];
  paint();
  $("hear").textContent = "▷ Odsłuch";
}
document.addEventListener("music-studio-palette", () => {
  stop(false);
  hush();
});
function playNotes(c, start, dt, pitches, ties, chords) {
  const melody = phrase(pitches, ties).flatMap(({ n, i, length }) =>
    n === null ? [] : [tone(c, n, start + i * dt, dt * length)],
  );
  if (!chords || !melody.length) return melody;
  return melody.concat(
    harmony(chords, dt, start, (n, t, len) => tone(c, n, t, len, 0.07)),
  );
}
function motif(c, start, dt) {
  return playNotes(c, start, dt, notes, held, flash?.read().chords);
}
$("hear").onclick = guard(() => {
  if (preview.length) return hush();
  const dt = 15 / settings().tempo_BPM,
    c = audio(),
    t = c.currentTime;
  preview = motif(c, t, dt);
  if (!preview.length) throw Error("Siatka jest pusta.");
  $("hear").textContent = "■ Motyw";
  timer = setInterval(() => {
    let i = Math.floor((c.currentTime - t) / dt);
    if (i >= 32) hush();
    else paint(i);
  }, 32);
});
$("print").onclick = guard(async () => {
  const dt = 15 / settings().tempo_BPM,
    c = new OfflineAudioContext(2, Math.round(44100 * 32 * dt), 44100);
  if (!motif(c, 0, dt).length) throw Error("Siatka jest pusta.");
  await add(
    wav(await c.startRendering()),
    "Motyw • " + fields.tempo_BPM.value + " BPM",
  );
});
let tracks = [],
  selected,
  position = 0,
  playing = false,
  loop = false,
  origin,
  frame,
  voices = [];
const length = (t) => t.end - t.begin;
const duration = () =>
  Math.max(0, ...tracks.filter(audible).map((t) => t.start + length(t)));
let span = 30;
const clock = (s) =>
  Math.floor(s / 60) +
  ":" +
  Math.floor(s % 60)
    .toString()
    .padStart(2, "0") +
  "." +
  (Math.floor(s * 10) % 10);
function head() {
  $("time").textContent = clock(position);
  $("playhead").style.left =
    $("scale").offsetLeft + (position / span) * $("scale").offsetWidth + "px";
}
window.addEventListener("resize", head);
function stop(reset = true) {
  cancelAnimationFrame(frame);
  voices.forEach((v) => v.source.stop());
  voices = [];
  playing = false;
  $("play").textContent = "▶ Graj";
  if (reset) position = 0;
  head();
}
const audible = (t) => !t.mute && (!tracks.some((x) => x.solo) || t.solo);
function schedule(c, from, start, sources = tracks.filter(audible)) {
  const list = [];
  for (const t of sources) {
    const n = length(t),
      skip = Math.max(0, from - t.start);
    if (skip >= n) continue;
    const s = c.createBufferSource(),
      g = c.createGain(),
      p = c.createStereoPanner();
    const fade = c.createGain(),
      at = start + Math.max(0, t.start - from);
    s.buffer = t.buffer;
    g.gain.value = t.volume;
    p.pan.value = t.pan;
    const a = Math.min(t.attack, n / 2),
      b = Math.min(t.release, n / 2);
    fade.gain.setValueAtTime(
      a && skip < a ? skip / a : b && skip > n - b ? (n - skip) / b : 1,
      at,
    );
    if (skip < a) fade.gain.linearRampToValueAtTime(1, at + a - skip);
    if (b) {
      if (skip < n - b) fade.gain.setValueAtTime(1, at + n - b - skip);
      fade.gain.linearRampToValueAtTime(0, at + n - skip);
    }
    s.connect(fade).connect(g).connect(p).connect(c.destination);
    s.start(at, t.begin + skip, n - skip);
    list.push({ t, source: s, g, p });
  }
  return list;
}
function play() {
  stop(false);
  if (!tracks.some(audible)) return say("Dodaj lub włącz nagranie.");
  if (position >= duration()) position = 0;
  const c = audio();
  origin = c.currentTime - position;
  voices = schedule(c, position, c.currentTime);
  playing = true;
  $("play").textContent = "Ⅱ Pauza";
  function tick() {
    position = c.currentTime - origin;
    if (position >= duration()) {
      stop();
      if (loop) play();
      return;
    }
    head();
    frame = requestAnimationFrame(tick);
  }
  tick();
}
$("play").onclick = () => (playing ? stop(false) : play());
$("stop").onclick = () => {
  stop();
  hush();
};
$("loop").onclick = () => press("loop", (loop = !loop));
$("scale").onclick = (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  position = clamp(
    ((e.clientX - rect.left) / rect.width) * span,
    0,
    duration(),
  );
  if (playing) play();
  else head();
};
const params = {
  start: "Pozycja (s)",
  begin: "Od (s)",
  end: "Do (s)",
  attack: "Narastanie (s)",
  release: "Zanik (s)",
  pan: "Panorama",
};
function inspector(t) {
  $("inspector").hidden = !t;
  if (!t) return;
  $("active").textContent = t.name;
  $("params").replaceChildren();
  for (const [k, name] of Object.entries(params)) {
    let l = make("label", name),
      f = make("input");
    const d = t.buffer.duration,
      eps = Math.min(0.01, d);
    let [min, max] =
      k === "pan"
        ? [-1, 1]
        : k === "begin"
          ? [0, t.end - eps]
          : k === "end"
            ? [t.begin + eps, d]
            : [0, k === "start" ? 3600 : d];
    Object.assign(f, {
      type: k === "pan" ? "range" : "number",
      min,
      max,
      step: k === "pan" ? 0.01 : "any",
      value: +t[k].toFixed(4),
      title:
        {
          pan: "Przesuń dźwięk do lewego lub prawego głośnika.",
          start: "Kiedy nagranie wchodzi na osi czasu.",
          attack: "Ile sekund zajmuje przejście od ciszy do pełnej głośności.",
          release: "Przez ile sekund dźwięk cichnie na końcu.",
        }[k] || name,
    });
    f.onchange = () => {
      if (f.value !== "") t[k] = clamp(+f.value, min, max);
      redraw();
    };
    if (k === "pan")
      f.oninput = () => {
        t.pan = +f.value;
        voices.filter((v) => v.t === t).forEach((v) => (v.p.pan.value = t.pan));
      };
    l.append(f);
    $("params").append(l);
  }
}
function wave(t, i, lane) {
  const el = make("canvas"),
    data = t.buffer.getChannelData(0),
    rate = t.buffer.sampleRate;
  el.width = 1400;
  el.height = 100;
  el.style.left = (t.start / span) * 100 + "%";
  el.style.width = (length(t) / span) * 100 + "%";
  const ctx = el.getContext("2d"),
    color = ["#77e4c4", "#ffad85", "#b3acff", "#8acaff"][i % 4];
  ctx.fillStyle = color + "33";
  ctx.fillRect(0, 0, 1400, 100);
  ctx.fillStyle = color;
  for (let j = 0; j < 1400; j++) {
    let peak = 0;
    for (let k = 0; k < 40; k++)
      peak = Math.max(
        peak,
        Math.abs(
          data[
            Math.floor((t.begin + (length(t) * (j + k / 40)) / 1400) * rate)
          ] || 0,
        ),
      );
    ctx.fillRect(j, 49 - peak * 47, 1, 1 + 94 * peak);
  }
  el.onpointerdown = (e) => {
    stop(false);
    selected = t;
    inspector(t);
    el.setPointerCapture(e.pointerId);
    const x = e.clientX,
      base = t.start;
    el.onpointermove = (v) => {
      t.start = clamp(
        base + ((v.clientX - x) * span) / lane.clientWidth,
        0,
        3600,
      );
      el.style.left = (t.start / span) * 100 + "%";
    };
    el.onlostpointercapture = () => {
      el.onpointermove = null;
      redraw();
    };
  };
  lane.append(el);
}
function redraw() {
  const resume = playing;
  stop(false);
  position = Math.min(position, duration());
  span = Math.max(
    10,
    Math.ceil(Math.max(0, ...tracks.map((t) => t.start + length(t))) * 1.15),
  );
  $("scale").replaceChildren(
    ...Array.from({ length: 9 }, (_, i) =>
      make("span", clock((span * i) / 8).slice(0, -2)),
    ),
  );
  $("tracks").replaceChildren();
  tracks.forEach((t, i) => {
    const row = make("div"),
      strip = make("div"),
      lane = make("div"),
      vol = make("input"),
      name = make("strong", t.name);
    row.className = "track" + (selected === t ? " focus" : "");
    strip.className = "strip";
    lane.className = "lane";
    name.onclick = () => {
      selected = t;
      redraw();
    };
    name.title = t.name;
    const heading = make("div");
    heading.className = "clip-title";
    const save = make("button", "↓");
    save.className = "save-clip";
    save.disabled = $("export").disabled;
    save.title = "Pobierz tylko tę ścieżkę w formacie wybranym u góry";
    save.setAttribute(
      "aria-label",
      "Pobierz ścieżkę " + (i + 1) + " · " + t.name,
    );
    save.onclick = guard(() => exportAudio([clipJob(t, i)]));
    heading.append(name, save);
    strip.append(heading);
    for (const k of ["mute", "solo"]) {
      let b = make("button", k === "mute" ? "M" : "S");
      b.title =
        k === "mute" ? "Wycisz" : "Solo · słuchaj tylko ścieżek z włączonym S";
      b.setAttribute("aria-pressed", String(t[k]));
      b.onclick = () => {
        t[k] = !t[k];
        redraw();
      };
      strip.append(b);
    }
    Object.assign(vol, {
      type: "range",
      min: 0,
      max: 1.5,
      step: 0.01,
      value: t.volume,
      title: "Głośność",
    });
    vol.oninput = () => {
      t.volume = +vol.value;
      voices
        .filter((v) => v.t === t)
        .forEach((v) => (v.g.gain.value = t.volume));
    };
    const remove = make("button", "×");
    remove.title = "Usuń ścieżkę";
    remove.onclick = () => {
      if (confirm("Usunąć " + t.name + "?")) {
        tracks.splice(i, 1);
        selected = tracks.at(-1);
        redraw();
      }
    };
    strip.append(vol, remove);
    wave(t, i, lane);
    row.append(strip, lane);
    $("tracks").append(row);
  });
  inspector(selected);
  head();
  if (resume) play();
}
async function decode(blob, name) {
  const bytes = await blob.arrayBuffer();
  blob = new Blob([bytes]);
  const buffer = await audio().decodeAudioData(bytes);
  return {
    blob,
    name,
    buffer,
    start: 0,
    begin: 0,
    end: buffer.duration,
    attack: 0,
    release: 0,
    volume: 0.85,
    pan: 0,
    mute: false,
    solo: false,
  };
}
async function add(blob, name) {
  const t = await decode(blob, name);
  tracks.push(t);
  selected = t;
  redraw();
}
$("import").onclick = () => $("files").click();
$("files").onchange = guard(async () => {
  let list = [...$("files").files];
  $("files").value = "";
  for (const f of list) await add(f, f.name);
});
function download(blob, ext, name = $("title").value) {
  const a = make("a");
  a.href = URL.createObjectURL(blob);
  a.download = (name || engine) + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const uploadLimit = request("api/features")
  .then((r) => r.json())
  .then((features) => features.max_upload_size)
  .catch(() => null);
async function checkSize(exporting, seconds = duration(), aligned = false) {
  const serverLimit = await uploadLimit;
  const bytes = 4 * Math.ceil(seconds * 44100) + (exporting ? 0 : 44);
  const cap = exporting ? 900 * 44100 * 4 : Infinity;
  const limit = Math.min(serverLimit > 0 ? serverLimit : Infinity, cap);
  if (bytes > limit)
    throw Error(
      `Nagranie ma ${(bytes / 1048576).toFixed(1)} MiB. Limit to ${(limit / 1048576).toFixed(1)} MiB. ${sizeHint(exporting, aligned)}`,
    );
}
async function renderBuffer(
  sources = tracks.filter(audible),
  seconds = duration(),
) {
  if (!sources.length) throw Error("Dodaj lub włącz nagranie.");
  const c = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100);
  schedule(c, 0, 0, sources);
  return c.startRendering();
}
const formatField = $("exportFormat");
function selectFormat(fmt) {
  formatField.value = fmt;
  if (!formatField.value) formatField.value = "wav";
  $("export").title =
    formatField.value === "wav"
      ? "Pobierz słyszalny miks lokalnie, bez wysyłania nagrania."
      : "Po potwierdzeniu ComfyUI zakoduje słyszalny miks i zwróci plik do pobrania.";
}
selectFormat("wav");
formatField.onchange = () => {
  selectFormat(formatField.value);
  if (embedded)
    window.frameElement?.dispatchEvent(
      new CustomEvent("studio-format", { detail: formatField.value }),
    );
};
function exportBusy(busy) {
  $("export").disabled =
    formatField.disabled =
    $("stems").disabled =
    $("publish").disabled =
      busy;
  $("open").disabled = busy || $("generate").disabled;
  for (const b of document.querySelectorAll(".save-clip")) b.disabled = busy;
}
async function convert(blob, fmt, signal) {
  if (fmt === "wav") return blob;
  // wav() produces a fixed 44-byte PCM header. Send only audio samples.
  const response = await request("music-studio/export/" + fmt, {
    method: "POST",
    signal,
    body: blob.slice(44, blob.size, "application/octet-stream"),
    redirect: "error",
  });
  if (!response.headers.get("content-type")?.startsWith("audio/"))
    throw Error(
      "Sprawdź wersję Studio na serwerze i uruchom ponownie ComfyUI.",
    );
  return response.blob();
}
function clipJob(t, index, alignedSeconds = 0) {
  return {
    name: clipName(t.name, index),
    sources: [{ ...t, start: 0 }],
    offset: alignedSeconds ? Math.round(t.start * 44100) : 0,
    clipSeconds: length(t),
    seconds: alignedSeconds || length(t),
  };
}
async function exportAudio(jobs, bundle = false) {
  if ($("export").disabled || !jobs.length) return;
  const field = bundle ? bundleFormat : formatField;
  const fmt = field.value;
  const title = $("title").value || engine;
  const label = field.selectedOptions[0].textContent;
  const what = bundle
    ? `wybrane ścieżki (${jobs.length}), także zaznaczone wyciszone nagrania`
    : jobs[0].name
      ? `ścieżkę „${jobs[0].name}”`
      : "słyszalny miks";
  if (
    fmt !== "wav" &&
    !confirm(
      `Wysłać ${what} do ComfyUI (${root.host}), żeby pobrać ${label}? Konwersja nie zapisuje nagrań w folderach input ani output. WAV działa lokalnie.`,
    )
  )
    return;
  if (bundle) {
    $("bundle").close();
    if (formatField.value !== fmt) {
      formatField.value = fmt;
      formatField.onchange();
    }
    if (
      fmt === "wav" &&
      jobs.reduce((sum, j) => sum + 44 + 4 * Math.ceil(j.seconds * 44100), 0) >=
        2 ** 31
    )
      throw Error("Paczka przekracza limit 2 GiB. Zaznacz mniej ścieżek.");
  }
  const button = bundle ? $("stems") : $("export");
  const original = button.textContent;
  const controller = new AbortController();
  const { signal } = controller;
  $("cancelZip").hidden = !bundle;
  $("cancelZip").onclick = () => controller.abort();
  const render = (job) =>
    renderBuffer(job.sources, job.clipSeconds ?? job.seconds);
  exportBusy(true);
  try {
    if (fmt !== "wav")
      await checkSize(
        true,
        Math.max(...jobs.map((j) => j.seconds)),
        bundle && $("align").checked,
      );
    const zip = bundle ? trackArchive() : null;
    // Measure one clip at a time. Shared attenuation preserves relative
    // volume without keeping every rendered clip in memory at once.
    let peak;
    if (zip && jobs.length > 1) {
      peak = 1;
      for (const [i, job] of jobs.entries()) {
        signal.throwIfAborted();
        button.textContent = `Poziom · ${i + 1}/${jobs.length}`;
        peak = Math.max(peak, peakLevel(await render(job)));
      }
    }
    for (const [i, job] of jobs.entries()) {
      button.textContent = bundle
        ? `ZIP · ${i + 1}/${jobs.length}`
        : "Eksport…";
      signal.throwIfAborted();
      const buffer = await render(job);
      signal.throwIfAborted();
      const file = await convert(
        wav(buffer, peak, job.offset, Math.ceil(job.seconds * 44100)),
        fmt,
        signal,
      );
      signal.throwIfAborted();
      if (zip) await zip.add(job.name + "." + fmt, file);
      else download(file, "." + fmt, job.name || title);
    }
    signal.throwIfAborted();
    if (zip) download(zip.finish(), ".zip", title + " - ścieżki");
  } catch (error) {
    if (!signal.aborted) throw error;
    say("Anulowano przygotowanie paczki ZIP.");
  } finally {
    $("cancelZip").hidden = true;
    $("cancelZip").onclick = null;
    exportBusy(false);
    button.textContent = original;
  }
}
$("export").onclick = guard(() => {
  const sources = tracks.filter(audible).map((t) => ({ ...t }));
  if (!sources.length) throw Error("Dodaj lub włącz nagranie.");
  return exportAudio([{ sources, seconds: duration() }]);
});
const bundleFormat = $("bundleFormat");
for (const option of formatField.options)
  bundleFormat.add(option.cloneNode(true));
$("stems").onclick = guard(() => {
  if (!tracks.length) throw Error("Najpierw dodaj nagranie na ścieżkę.");
  const clips = tracks.map((t, i) => ({ t: { ...t }, i, live: audible(t) }));
  bundleFormat.value = formatField.value;
  const picked = () => clips.filter((c) => c.box.checked);
  function update() {
    $("saveBundle").disabled = !picked().length;
    $("saveBundle").textContent = "Pobierz ZIP (" + picked().length + ")";
    $("alignHint").textContent = $("align").checked
      ? "Wszystkie pliki zaczną się w 0:00 i skończą razem. Cisza zachowa odstępy między nagraniami."
      : "Każdy plik zacznie się od przyciętego nagrania. Zachowasz głośność, panoramę, narastanie i zanik.";
  }
  $("clipList").replaceChildren(
    ...clips.map((c) => {
      const row = make("label");
      row.className = "clip-check";
      c.box = make("input");
      c.box.type = "checkbox";
      c.box.checked = true;
      c.box.onchange = update;
      row.append(
        c.box,
        make("span", clipName(c.t.name, c.i)),
        make("small", (c.live ? "" : "Poza miksem · ") + clock(length(c.t))),
      );
      return row;
    }),
  );
  function mark(all) {
    for (const c of clips) c.box.checked = all || c.live;
    update();
  }
  $("pickAll").onclick = () => mark(true);
  $("pickLive").onclick = () => mark(false);
  $("align").onchange = update;
  $("cancelBundle").onclick = () => $("bundle").close();
  $("saveBundle").onclick = guard(() => {
    const selection = picked();
    const seconds = $("align").checked
      ? Math.max(...selection.map(({ t }) => t.start + length(t)))
      : 0;
    return exportAudio(
      selection.map(({ t, i }) => clipJob(t, i, seconds)),
      true,
    );
  });
  update();
  $("bundle").showModal();
});
$("bundle").onclose = () => {
  $("clipList").replaceChildren();
  for (const id of ["pickAll", "pickLive", "cancelBundle", "saveBundle"])
    $(id).onclick = null;
  $("align").onchange = null;
};
// Length-prefixed UTF-8 header followed by original audio blobs.
$("save").onclick = guard(() => {
  const meta = {
    version: 1,
    exportFormat: formatField.value,
    flash: flash?.read(),
    title: $("title").value,
    notes,
    held,
    manual,
    settings: settings(),
    tracks: tracks.map(({ blob, buffer, ...t }) => ({ ...t, size: blob.size })),
  };
  const header = new TextEncoder().encode(JSON.stringify(meta)),
    size = new DataView(new ArrayBuffer(4));
  if (header.length > 4000000) throw Error("Opis projektu jest zbyt duży.");
  size.setUint32(0, header.length);
  download(
    new Blob([size, header, ...tracks.map((t) => t.blob)]),
    isFlash ? ".aceflash" : ".yue2",
  );
});
$("open").onclick = () => $("project").click();
$("project").onchange = guard(async () => {
  const file = $("project").files[0];
  $("project").value = "";
  if (!file) return;
  if (tracks.length && !confirm("Zastąpić bieżący projekt?")) return;
  const check = (v) => {
    if (!v) throw Error("Nieprawidłowy projekt studia.");
  };
  const n = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0);
  check(n <= 4000000);
  let offset = n + 4;
  const m = JSON.parse(await file.slice(4, offset).text()),
    restored = [];
  check(
    m.version === 1 &&
      !!m.flash === isFlash &&
      Array.isArray(m.notes) &&
      m.notes.length === 32 &&
      m.notes.every(validNote),
  );
  for (const [k, f] of Object.entries(fields)) {
    const copy = f.cloneNode(true);
    copy.value = m.settings[k];
    check(
      copy.value === String(m.settings[k]) &&
        copy.checkValidity() &&
        (copy.tagName !== "SELECT" || copy.selectedIndex >= 0),
    );
  }
  for (const v of m.tracks) {
    check(
      Number.isSafeInteger(v.size) &&
        v.size > 0 &&
        offset + v.size <= file.size,
    );
    const t = await decode(file.slice(offset, offset + v.size), String(v.name));
    offset += v.size;
    for (const k of [...Object.keys(params), "volume"]) {
      check(Number.isFinite(v[k]));
      t[k] = v[k];
    }
    if (t.end > t.buffer.duration && t.end - t.buffer.duration <= 0.1)
      t.end = t.buffer.duration;
    check(
      t.start >= 0 &&
        t.start <= 3600 &&
        t.begin >= 0 &&
        t.end <= t.buffer.duration &&
        length(t) > 0 &&
        Math.abs(t.pan) <= 1 &&
        t.volume >= 0 &&
        t.volume <= 1.5 &&
        t.attack >= 0 &&
        t.release >= 0,
    );
    t.mute = !!v.mute;
    t.solo = !!v.solo;
    restored.push(t);
  }
  check(offset === file.size);
  stop();
  hush();
  closeHumming();
  notes = m.notes;
  held = readHeld(m);
  history = [];
  mode(!!m.manual);
  $("title").value = m.title;
  Object.entries(fields).forEach(([k, f]) => (f.value = m.settings[k]));
  fields.wokal.onchange();
  fields.limit_sekund.oninput();
  fields.opis.oninput();
  flash?.restore(m.flash);
  selectFormat(m.exportFormat);
  tracks = restored;
  selected = tracks.at(-1);
  redraw();
  if (embedded) selectOutput("");
});
$("generate").onclick = guard(async () => {
  const inputs = settings();
  if (!fields.tekst.disabled && !inputs.tekst.trim())
    throw Error("Wpisz tekst piosenki.");
  const prompt = flash
    ? flashGraph(composition(inputs))
    : graph(inputs, manual ? notes : null, held);
  const name = inputs.styl + " • " + inputs.prowadzi + " #" + inputs.wykonanie;
  $("generate").disabled = $("open").disabled = true;
  const info = (s) => ($("progress").textContent = s);
  try {
    info("Wysyłam do ComfyUI…");
    const { prompt_id: id } = await (
      await request("prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      })
    ).json();
    const controller = new AbortController();
    $("detach").hidden = false;
    $("detach").onclick = () => controller.abort();
    let failures = 0;
    for (let i = 0; i < 3600; i++) {
      info(
        "W kolejce lub w trakcie generowania • " +
          clock(i * 3) +
          " · " +
          id.slice(0, 8),
      );
      await new Promise((resolve) => setTimeout(resolve, 3000));
      let result;
      try {
        result = (
          await (
            await request("history/" + id, { signal: controller.signal })
          ).json()
        )[id];
        failures = 0;
      } catch (error) {
        if (controller.signal.aborted)
          throw Error("Zakończono oczekiwanie. Zadanie pozostaje na serwerze.");
        if (++failures >= 5) throw error;
        continue;
      }
      if (!result) continue;
      $("detach").hidden = true;
      const file = result.outputs?.["10"]?.audio?.[0];
      if (!file)
        throw Error(
          result.status?.messages?.find(([k]) => k === "execution_error")?.[1]
            .exception_message || "Brak audio w historii ComfyUI.",
        );
      let blob;
      for (let attempt = 1; attempt <= 5; attempt++) {
        try {
          blob = await (
            await request("view?" + new URLSearchParams(file))
          ).blob();
          break;
        } catch (error) {
          if (attempt === 5) throw error;
          info("Ponawiam pobieranie nagrania…");
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
      await add(blob, name);
      info("Gotowe • " + file.filename);
      return;
    }
    throw Error("Sprawdź historię ComfyUI.");
  } catch (err) {
    info(
      "Sprawdź historię ComfyUI oraz folder audio/" +
        (flash ? "ACE-Flash" : "YuE2-Studio") +
        ".",
    );
    throw err;
  } finally {
    $("detach").hidden = true;
    $("generate").disabled = false;
    $("open").disabled = $("publish").disabled;
  }
});
const embedded =
  window.frameElement &&
  new URLSearchParams(location.search).get("node") === "1";
let published = "";
let scoreError = "";
function selectOutput(filename, notify = true) {
  published = filename;
  $("synth").hidden = !published;
  $("route").textContent = published
    ? "Run → zapisany miks · po zmianach wyślij ponownie"
    : "Run → nowe wykonanie " + engine;
  $("route").title = filename;
  if (notify) sendComposition();
}
function graphComposition() {
  if (scoreError && $("message").textContent === scoreError) say("");
  scoreError = "";
  const data = settings(false);
  let state;
  try {
    state = composition(data);
  } catch (error) {
    state = composition(data, false);
    if (!published) {
      scoreError = error.message;
      say(scoreError);
    }
  }
  return state;
}
function sendComposition() {
  const state = graphComposition();
  window.frameElement?.dispatchEvent(
    new CustomEvent("studio-edit", { detail: JSON.stringify(state) }),
  );
}
function composition(data, includeScore = true) {
  const state = {
    settings: data,
    title: $("title").value,
    manual,
    notes,
    ...(held.length && { held }),
    exportFormat: formatField.value,
    mix: published,
    flash: flash?.read(),
  };
  if (
    includeScore &&
    manual &&
    data.limit_sekund > 0 &&
    data.limit_sekund <= +fields.limit_sekund.max
  ) {
    state.abc = score(
      notes,
      data.tempo_BPM,
      data.limit_sekund,
      data.wokal,
      data.tekst,
      state.flash,
      held,
    );
  }
  return state;
}
function connectNode() {
  document.body.classList.add("embedded");
  if (flash)
    window.flashPrompt = () =>
      published
        ? flashPrompt({ mix: published })
        : flashPrompt(graphComposition());
  $("generate").textContent = "✦ Generuj na ścieżkę";
  $("progress").textContent = "Dodaje nagranie. Run uruchamia graf.";
  $("routing").hidden = false;
  $("saveHint").hidden = false;
  window.takeTimeline = () => ({
    tracks,
    selected: tracks.indexOf(selected),
    position,
    loop,
  });
  window.restoreTimeline = (snapshot) => {
    tracks = snapshot.tracks.map((t) => ({ ...t }));
    selected = tracks[snapshot.selected];
    position = snapshot.position;
    press("loop", (loop = snapshot.loop));
    redraw();
  };
  $("synth").onclick = () => selectOutput("");
  $("publish").onclick = guard(async () => {
    if (!tracks.some(audible)) throw Error("Dodaj lub włącz nagranie.");
    if (
      !confirm(
        "Wysłać aktualny miks WAV do folderu input w ComfyUI? Run użyje tej kopii zamiast generować muzykę.",
      )
    )
      return;
    exportBusy(true);
    $("hum").disabled = $("synth").disabled = true;
    if (flash) updateFitButton();
    try {
      await checkSize(false);
      const data = new FormData();
      const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const file = "YuE2-mix-" + key + ".wav";
      data.append("image", wav(await renderBuffer()), file);
      const result = await (
        await request("upload/image", { method: "POST", body: data })
      ).json();
      if (result.name !== file || result.type !== "input")
        throw Error("Sprawdź zapis miksu w ComfyUI.");
      selectOutput(file);
    } finally {
      exportBusy(false);
      $("hum").disabled = $("synth").disabled = false;
      if (flash) updateFitButton();
    }
  });
  const defaults = {
    settings: settings(),
    notes: [...notes],
    title: $("title").value,
  };
  window.loadComposition = guard((value) => {
    const state = JSON.parse(value);
    const melody = state.notes ?? defaults.notes;
    if (
      !Array.isArray(melody) ||
      melody.length !== 32 ||
      !melody.every(validNote)
    )
      throw Error("Nieprawidłowy motyw w grafie.");
    closeHumming();
    notes = [...melody];
    held = readHeld(state);
    history = [];
    mode(!!state.manual);
    $("title").value = state.title ?? defaults.title;
    for (const [key, f] of Object.entries(fields))
      f.value = state.settings?.[key] ?? defaults.settings[key];
    fields.wokal.onchange();
    fields.limit_sekund.oninput();
    fields.opis.oninput();
    flash?.restore(state.flash);
    selectFormat(state.exportFormat);
    selectOutput(state.mix || "", false);
  });
  document.addEventListener("focusout", () => {
    window.frameElement?.dispatchEvent(new Event("studio-blur"));
  });
  $("controls").addEventListener("input", sendComposition);
  $("title").addEventListener("input", sendComposition);
  for (const id of [
    "roll",
    "auto",
    "manual",
    "undo",
    "clear",
    "reroll",
    "arrange",
  ])
    $(id).addEventListener("click", sendComposition);
  window.frameElement.dispatchEvent(new Event("studio-ready"));
}
let closeHumming;
redraw();
try {
  const schema = (await (await request("object_info/PLKompozytorYuE2")).json())
    .PLKompozytorYuE2;
  controls(schema.input.required);
  if (isFlash) flash = mountFlash(fields, sendComposition);
  const key = location.hash.slice(1);
  if (/^yue2-\d+-\d+$/.test(key)) {
    const preset = JSON.parse(localStorage.getItem(key) || "{}");
    localStorage.removeItem(key);
    for (const [k, f] of Object.entries(fields))
      if (Object.hasOwn(preset, k)) f.value = preset[k];
    fields.wokal.onchange();
    fields.limit_sekund.oninput();
  }
  fields.opis.oninput();
  $("open").disabled = $("save").disabled = $("generate").disabled = false;
  $("status").textContent = "● ComfyUI";
  function insertMelody(result, changeTempo, fitted) {
    const current = flash?.read();
    remember({
      mix: published,
      tempo: fields.tempo_BPM.value,
      appliedTempo: changeTempo ? String(result.bpm) : null,
      harmony: current,
      appliedHarmony: fitted,
    });
    notes = result.notes;
    held = result.held;
    if (changeTempo) fields.tempo_BPM.value = result.bpm;
    if (fitted) flash.restore({ ...current, ...fitted });
    mode(true);
    if (embedded) selectOutput("");
  }
  closeHumming = setupHumming({
    audio,
    playNotes,
    flash,
    pause: () => {
      stop(false);
      hush();
    },
    clip: () => selected,
    apply: insertMelody,
  });
  if (flash) {
    updateFitButton();
    $("fitChords").onclick = guard(() => {
      const state = flash.read();
      const fitted = accompaniments(notes, held, state)?.auto;
      if (!fitted) return;
      if (sameHarmony(state, fitted))
        return say("Akordy są już dopasowane do tych nut.");
      hush();
      insertMelody({ notes, held }, false, fitted);
      $("modeHelp").textContent =
        "Dopasowano akordy. Posłuchaj lub kliknij Cofnij, żeby przywrócić poprzednie.";
    });
  }
  if (embedded) connectNode();
  else if (new URLSearchParams(location.search).has("hum")) $("hum").click();
} catch (e) {
  $("status").textContent = "Brak węzła";
  say("Sprawdź instalację Kompozytora. " + e.message);
}
