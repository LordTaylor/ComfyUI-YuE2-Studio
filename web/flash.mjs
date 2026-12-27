import { chooseSounds, sectionSounds } from "./music.mjs?v=4";
// Four chords, two bars of 4/4. The preview and the score use the same grid.
const roots = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const presets = [
  ["Mrok", "D minor", "Dm", "Bb", "F", "C"],
  ["Pościg", "E minor", "Em", "C", "Am", "B"],
  ["Cisza", "A minor", "Am", "F", "C", "G"],
  ["Świt", "G major", "G", "D", "Em", "C"],
];
const names = roots.flatMap((n) => [n, n + "m"]);
const keys = roots.flatMap((n) => [n + " minor", n + " major"]);
const $ = (id) => document.getElementById(id);
function triad(chord) {
  const base = roots.indexOf(chord.replace(/m$/, ""));
  return [base, base + (chord.endsWith("m") ? 3 : 4), base + 7];
}
export function flashNotes(chords) {
  const result = Array(32).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  chords.forEach((c, i) => {
    const pitches = triad(c).map((n) => n % 12);
    result[8 * i] = pitches[0];
    result[8 * i + pick([2, 3, 4])] = pick(pitches.slice(1));
    if (i !== 3) result[8 * i + 6] = pick(pitches);
  });
  return result;
}
export function harmony(chords, dt, start, play) {
  return chords.flatMap((c, i) =>
    triad(c).map((n) => play(n - 24, start + i * 8 * dt, dt * 7.9)),
  );
}
// Keep the full project in the workflow, and only synthesis inputs in the
// execution cache. Renaming a song must not render it a second time.
export function flashPrompt(state) {
  if (state.mix) return JSON.stringify({ mix: state.mix });
  const { settings, flash, manual, abc } = state;
  return JSON.stringify({ settings, flash, manual, abc });
}
export function flashGraph(state) {
  return {
    1: {
      class_type: "PLStudioACEFlash",
      inputs: { projekt: flashPrompt({ ...state, mix: "" }) },
    },
    10: {
      class_type: "SaveAudioAdvanced",
      inputs: {
        audio: ["1", 0],
        filename_prefix: "audio/ACE-Flash/Studio",
        format: "flac",
      },
    },
  };
}
export function mountFlash(fields, changed) {
  document.body.classList.add("flash");
  document.title = "ACE Music Studio • V1 Flash";
  const brand = document.querySelector(".brand");
  const logo = brand.querySelector("svg");
  brand.innerHTML =
    '<a href="https://acemusic.ai" target="_blank" rel="noopener noreferrer">ACE Music</a> <span>Studio</span> <b>V1 FLASH</b>';
  brand.prepend(logo);
  $("title").value = "Przed świtem";
  fields.limit_sekund.max = 600;
  fields.limit_sekund.step = 1;
  fields.limit_sekund.title =
    "Docelowy czas, 20–600 sekund. Flash może skończyć wcześniej.";
  fields.melodia.parentNode.hidden = true;
  fields.wykonanie.parentNode.firstChild.data = "Numer wersji";
  const lang = document.createElement("label");
  lang.innerHTML =
    'Język wokalu<select id="language"><option value="">Automatyczny</option><option value="pl">Polski</option><option value="en">Angielski</option><option value="de">Niemiecki</option><option value="fr">Francuski</option><option value="it">Włoski</option><option value="es">Hiszpański</option><option value="ja">Japoński</option></select>';
  fields.melodia.parentNode.after(lang);
  $("reroll").textContent = "♫ Ułóż motyw";
  $("arrange").textContent = "↻ Nowa wersja";
  $("auto").textContent = "Flash";
  $("generate").textContent = "✦ Generuj na ścieżkę";
  $("synth").textContent = "Wróć do Flash";
  $("saveHint").querySelector("div").textContent =
    "Zapisz projekt .aceflash przed zmianą grafu. Workflow przechowuje motyw, ustawienia i akordy. Plik .aceflash zachowuje też ścieżki.";
  $("project").accept = ".aceflash";
  const plan = document.createElement("section");
  plan.id = "flash";
  plan.innerHTML = `
 <div class="flash-row"><h2>Aranżacja</h2><strong id="length"></strong>
 <div id="times"></div>
 <button id="cyclic" aria-pressed="false" title="Sugeruj powtarzalną frazę bez finału. Do połączenia końców użyj Pętli w Mikserze.">↻ Pod pętlę</button></div>
 <div id="form" title="Propozycja przebiegu dla modelu"></div>
 <div class="flash-row"><h2>Akordy</h2><select id="key" aria-label="Tonacja"></select><div id="presets"></div>
 <label class="abc"><input type="checkbox" id="scoreAI"> Partytura AI</label></div>
 <div id="chords"></div>`;
  document.querySelector("article").prepend(plan);
  const chords = Array.from({ length: 4 }, (_, i) => {
    const f = document.createElement("select");
    f.setAttribute("aria-label", "Akord " + (i + 1));
    names.forEach((n) => f.add(new Option(n, n)));
    $("chords").append(f);
    return f;
  });
  keys.forEach((n) =>
    $("key").add(
      new Option(n.replace(" minor", " moll").replace(" major", " dur"), n),
    ),
  );
  function read() {
    return {
      key: $("key").value,
      chords: chords.map((f) => f.value),
      score: $("scoreAI").checked,
      loop: $("cyclic").getAttribute("aria-pressed") === "true",
      language: $("language").value,
    };
  }
  function update() {
    const state = read();
    const time = Number(fields.limit_sekund.value);
    $("length").textContent = fields.limit_sekund.checkValidity()
      ? Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0")
      : "20–600 s";
    for (const b of $("times").children)
      b.setAttribute("aria-pressed", Number(b.value) === time);
    fields.przebieg.disabled = state.loop;
    fields.przebieg.title = state.loop
      ? "W pętli Flash utrzymuje stały puls. Po wyłączeniu pętli wróci wybrany rozwój."
      : "";
    $("form").replaceChildren();
    sectionSounds(fields.opis.value).forEach(({ label, sounds }, i) => {
      if (state.loop ? ![0, 2].includes(i) : i === 0) return;
      const title =
        state.loop && i === 0 ? "↻ Motyw pętli · stały puls" : label;
      const b = button(
        "form",
        title + (sounds.length ? " · " + sounds.length : " ＋"),
        () => {
          chooseSounds(
            fields.opis.value,
            (value) => {
              fields.opis.value = value;
              fields.opis.dispatchEvent(new Event("input", { bubbles: true }));
            },
            true,
            i,
          );
        },
      );
      b.title = sounds.join(" · ") || "Wybierz brzmienie tej części";
    });
    Array.from($("presets").children).forEach((b, i) => {
      const [, key, ...seq] = presets[i];
      b.setAttribute(
        "aria-pressed",
        key === state.key && seq.join() === state.chords.join(),
      );
    });
  }
  function restore(state = {}) {
    $("key").value = keys.includes(state.key) ? state.key : presets[0][1];
    chords.forEach(
      (f, i) =>
        (f.value = names.includes(state.chords?.[i])
          ? state.chords[i]
          : presets[0][2 + i]),
    );
    $("language").value = state.language || "";
    $("scoreAI").checked = !!state.score;
    $("cyclic").setAttribute("aria-pressed", !!state.loop);
    update();
  }
  function button(place, title, fn) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = fn;
    $(place).append(b);
    return b;
  }
  for (const [label, key, ...seq] of presets)
    button("presets", label, () => {
      restore({ ...read(), key, chords: seq });
      changed();
    });
  for (const time of [30, 90, 180, 300, 600])
    button(
      "times",
      Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0"),
      () => {
        fields.limit_sekund.value = time;
        fields.limit_sekund.dispatchEvent(
          new Event("input", { bubbles: true }),
        );
      },
    ).value = time;
  $("cyclic").onclick = () => {
    restore({ ...read(), loop: !read().loop });
    changed();
  };
  $("scoreAI").title =
    "Automatyczny tryb Flash najpierw wygeneruje partyturę. Własny motyw ma zawsze pierwszeństwo.";
  plan.oninput = () => {
    update();
    changed();
  };
  fields.opis.addEventListener("input", update);
  const updateTime = fields.limit_sekund.oninput;
  fields.limit_sekund.oninput = () => {
    updateTime();
    fields.limit_sekund.parentNode.firstChild.data = "Długość (s)";
    update();
  };
  const voice = fields.wokal.onchange;
  fields.wokal.onchange = () => {
    voice();
    $("language").disabled = fields.tekst.disabled;
  };
  restore();
  fields.wokal.onchange();
  fields.limit_sekund.oninput();
  return { read, restore };
}
