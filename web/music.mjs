export const pitches = [
  "C",
  "^C",
  "D",
  "^D",
  "E",
  "F",
  "^F",
  "G",
  "^G",
  "A",
  "^A",
  "B",
];
export function bar(notes) {
  return (
    notes
      .map((n) =>
        n === null
          ? "z"
          : pitches[n].startsWith("^")
            ? pitches[n]
            : "=" + pitches[n],
      )
      .join("")
      .replace(/z+/g, (z) => "z" + z.length) + "|"
  );
}
export function score(
  notes,
  bpm,
  seconds,
  voice = "Instrumentalny",
  text = "",
) {
  if (!notes.some((n) => n !== null)) throw Error("Zaznacz choć jedną nutę.");
  const a = bar(notes.slice(0, 16)),
    b = bar(notes.slice(16));
  const lines = [
    "X:1",
    "T:",
    "M:4/4",
    "L:1/16",
    "Q:1/4=" + bpm,
    'V: Vocal clef=treble name="Vocal Melody" snm="Vocal"',
    'V: Ins clef=treble name="Ins Melody" snm="Inst."',
    "K:C",
  ];
  // Reserve space for acoustic tokens even at the highest tempo.
  const bars = Math.min(128, Math.max(4, Math.floor((seconds * bpm) / 240)));
  const vocal = voice !== "Instrumentalny";
  const wordless = ["Wokaliza", "Chór bez słów"].includes(voice);
  // Match structure() including Python's round-to-even on half steps.
  const sung = new Set();
  let sections;
  if (!vocal || wordless) {
    const body = vocal ? "chorus" : "instrumental";
    const count =
      Math.floor(seconds / 40) +
      (seconds % 40 > 20 || seconds % 80 === 60 ? 1 : 0);
    sections = ["intro", body];
    for (let i = 0; i < count - 1; i++)
      sections.push(i % 3 === 2 ? "bridge" : "interlude", body);
    sections.push("outro");
  } else {
    const tags = [...text.matchAll(/^\s*\[([^\]\n]+)\]/gm)];
    const sequence = ["verse", "chorus", "verse", "chorus", "bridge", "chorus"];
    if (tags.length) {
      sections = tags.map((tag, i) => {
        if (text.slice(tag.index + tag[0].length, tags[i + 1]?.index).trim())
          sung.add(i);
        return tag[1].trim().toLowerCase();
      });
    } else {
      sections = [
        "intro",
        ...text
          .trim()
          .split(/\n[ \t]*\n+/)
          .map((_, i) => sequence[i % 6]),
        "outro",
      ];
    }
  }
  if (sections.length > bars)
    throw Error(
      "Zbyt wiele sekcji tekstu dla tej partytury. Skróć tekst albo zwiększ limit.",
    );
  const first =
    sections[0] === "intro" && !sung.has(0)
      ? Math.min(2, bars - sections.length + 1)
      : 0;
  const last =
    sections.at(-1) === "outro" && !sung.has(sections.length - 1) ? 1 : 0;
  const middle = sections.slice(first ? 1 : 0, sections.length - last);
  let previous = -1;
  for (let i = 0; i < bars; i++) {
    const idx =
      i < first
        ? 0
        : i >= bars - last
          ? sections.length - 1
          : middle.length
            ? Number(!!first) +
              Math.floor(((i - first) * middle.length) / (bars - first - last))
            : 0;
    const section = sections[idx];
    if (previous !== idx) lines.push("% " + section);
    previous = idx;
    const sing =
      vocal &&
      (sung.has(idx) ||
        !["intro", "outro", "instrumental", "interlude"].includes(section));
    const melody =
      section === "outro" && i === bars - 1
        ? pitches[notes.find((n) => n !== null)] + "16|"
        : i % 2
          ? b
          : a;
    lines.push(
      "V: Vocal",
      sing ? melody : "z16|",
      "V: Ins",
      sing ? "z16|" : melody,
    );
  }
  return lines.join("\n");
}
export function graph(inputs, notes) {
  const node = (class_type, inputs) => ({ class_type, inputs });
  const shared = {
    clip: ["2", 1],
    style: ["1", 0],
    lyrics: ["1", 1],
    mode: notes ? "melody" : "full",
  };
  const prompt = {
    1: node("PLKompozytorYuE2", inputs),
    2: node("CheckpointLoaderSimple", {
      ckpt_name: "yue2_3b_int8_convrot.safetensors",
    }),
    4: node("YuE2GenerateMusic", {
      ...shared,
      seed: ["1", 4],
      abc: notes
        ? score(
            notes,
            inputs.tempo_BPM,
            inputs.limit_sekund,
            inputs.wokal,
            inputs.tekst,
          )
        : ["3", 0],
      max_duration: ["1", 2],
      temperature: 1,
      top_p: 0.95,
      top_k: 100,
      repetition_penalty: 1.2,
      cfg_scale: 1,
    }),
    5: node("EmptyYuE2LatentAudio", { seconds: ["4", 1], batch_size: 1 }),
    6: node("KSampler", {
      model: ["2", 0],
      positive: ["4", 0],
      negative: ["4", 0],
      latent_image: ["5", 0],
      seed: 9385,
      steps: 32,
      cfg: 1,
      sampler_name: "dpm_2",
      scheduler: "sgm_uniform",
      denoise: 1,
    }),
    7: node("VAEDecodeAudioTiled", {
      samples: ["6", 0],
      vae: ["2", 2],
      tile_size: 1920,
      overlap: 128,
    }),
    10: node("SaveAudioAdvanced", {
      audio: ["7", 0],
      filename_prefix: "audio/YuE2-Studio/Studio",
      format: "flac",
    }),
  };
  if (!notes)
    prompt[3] = node("YuE2GenerateABC", {
      ...shared,
      seed: ["1", 3],
      max_abc_tokens: 8192,
      temperature: 0.7,
      top_p: 0.9,
      top_k: 30,
      repetition_penalty: 1.005,
      penalty_window: 100,
    });
  return prompt;
}
export function wav(buffer) {
  const size = buffer.length * 4,
    view = new DataView(new ArrayBuffer(44 + size));
  const str = (i, s) =>
    [...s].forEach((c, j) => view.setUint8(i + j, c.charCodeAt(0)));
  const u32 = (i, x) => view.setUint32(i, x, true),
    u16 = (i, x) => view.setUint16(i, x, true);
  str(0, "RIFF");
  u32(4, size + 36);
  str(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, 2);
  u32(24, buffer.sampleRate);
  u32(28, buffer.sampleRate * 4);
  u16(32, 4);
  u16(34, 16);
  str(36, "data");
  u32(40, size);
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 1;
  for (const channel of channels)
    for (let i = 0; i < channel.length; i++)
      peak = Math.max(peak, Math.abs(channel[i]));
  channels.forEach((channel, k) => {
    for (let i = 0; i < channel.length; i++)
      view.setInt16(
        44 + 4 * i + 2 * k,
        Math.round((channel[i] * 32767) / peak),
        true,
      );
  });
  return new Blob([view], { type: "audio/wav" });
}

// Both the node and Studio store the same editable description in "opis".
// Each tile contributes one comma-free phrase, so saved workflows need no
// extra inputs or metadata to restore the selection.
const groups = [
  [
    "Barwa",
    [
      ["Ciepła", "Miękkie, pełne tony", "warm rounded tones"],
      ["Mroczna", "Niskie, głębokie tony", "deep shadowy low tones"],
      ["Jasna", "Iskrząca góra", "bright shimmering highs"],
      ["Szorstka", "Ziarniste brzmienie", "gritty distorted texture"],
    ],
  ],
  [
    "Przestrzeń",
    [
      ["Tuż obok", "Blisko, bez echa", "intimate dry close-miked sound"],
      ["Kamienna sala", "Głębokie echo", "resonant stone hall reverb"],
      ["Katedra", "Długi pogłos", "long cathedral reverb"],
      ["Otwarta przestrzeń", "Szerokie stereo", "wide airy stereo field"],
    ],
  ],
  [
    "Ruch",
    [
      ["Falowanie", "Łagodnie w górę i w dół", "gentle undulating swells"],
      ["Kroki", "Miękki, równy puls", "soft steady rhythmic pulse"],
      ["Pościg", "Krótkie, szybkie dźwięki", "driving staccato patterns"],
      [
        "Zawieszenie",
        "Długie, płynne dźwięki",
        "slow sustained floating notes",
      ],
    ],
  ],
  [
    "Warstwy",
    [
      ["Pojedyncze nuty", "Dużo ciszy", "sparse notes with long pauses"],
      ["Dialog", "Melodie sobie odpowiadają", "call and response melodies"],
      [
        "Wiele głosów",
        "Przeplatające się melodie",
        "layered interweaving melodies",
      ],
      [
        "Ściana dźwięku",
        "Gęste, potężne brzmienie",
        "massive dense wall of sound",
      ],
    ],
  ],
  [
    "Akcenty",
    [
      ["Dzwony", "Daleko w tle", "distant tolling bells"],
      ["Niskie smyczki", "Napięcie pod melodią", "ominous low strings"],
      ["Gitara", "Delikatne szarpnięcia", "soft fingerpicked guitar"],
      ["Syntezator", "Migoczące pasaże", "sparkling synth arpeggios"],
    ],
  ],
];
export const soundScenes = [
  ["Mroczny korytarz", "Echo i dalekie dzwony", [1, 1, 3, 0, 0]],
  ["Walka z bossem", "Pościg i niskie smyczki", [3, 2, 2, 3, 1]],
  ["Przy ognisku", "Ciepło i bliska gitara", [0, 0, 0, 1, 2]],
  ["Nocne miasto", "Puls i syntezator", [2, 3, 1, 2, 3]],
].map(([label, hint, choices]) => ({
  label,
  hint,
  phrases: choices.map((choice, i) => groups[i][1][choice][2]),
}));

const knownSounds = new Map(
  groups.flatMap(([, tiles]) =>
    tiles.map(([label, , phrase]) => [phrase, label]),
  ),
);
export function readSounds(description) {
  const selected = new Set();
  const custom = description
    .split(",")
    .filter((part) => {
      const phrase = part.trim();
      if (!knownSounds.has(phrase)) return true;
      selected.add(phrase);
      return false;
    })
    .join(",");
  return { custom, selected };
}
export function describeSounds(custom, selected) {
  if (!selected.size) return custom;
  const separator = !custom.trim()
    ? ""
    : custom.trimEnd().endsWith(",")
      ? " "
      : ", ";
  return custom + separator + [...selected].join(", ");
}
export function matchesScene(scene, selected) {
  return scene.phrases.every((p) => selected.has(p));
}
export function toggleScene(selected, scene) {
  const remove = matchesScene(scene, selected);
  for (const p of scene.phrases) {
    if (remove) selected.delete(p);
    else selected.add(p);
  }
}
export function toggleSound(selected, phrase) {
  if (selected.has(phrase)) selected.delete(phrase);
  else if (knownSounds.has(phrase)) selected.add(phrase);
}

// Named combinations are local shortcuts. The project still carries the
// complete prompt, even on a different device without these shortcuts.
const soundPrefix = "yue2.sound.";
export function loadSets(storage) {
  const sets = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(soundPrefix)) continue;
    try {
      const data = JSON.parse(storage.getItem(key));
      if (
        Array.isArray(data) &&
        data.length &&
        data.every((p) => knownSounds.has(p))
      ) {
        sets.push({
          key,
          label: key.slice(soundPrefix.length),
          phrases: [...new Set(data)],
        });
      }
    } catch {
      /* Ignore damaged entries without blocking the picker. */
    }
  }
  return sets.sort((a, b) => a.label.localeCompare(b.label, "pl"));
}

// Isolate the picker from LiteGraph and from Studio's sidebar styles.
export function chooseSounds(value, apply) {
  const { custom, selected } = readSounds(value);
  const initial = describeSounds(custom, selected);
  const description = () => {
    const next = describeSounds(custom, selected);
    return next === initial ? value : next;
  };
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "open" });
  function add(parent, tag, text = "") {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.append(e);
    return e;
  }
  const css = add(shadow, "link");
  css.rel = "stylesheet";
  css.href = new URL("studio.css", import.meta.url).href;
  const dialog = add(shadow, "dialog");
  dialog.id = "palette";
  dialog.setAttribute("aria-labelledby", "sounds-title");
  const top = add(dialog, "div");
  top.className = "palette-title";
  add(top, "h2", "Wybierz brzmienie").id = "sounds-title";
  const close = add(top, "button", "×");
  close.setAttribute("aria-label", "Zamknij");
  close.onclick = () => dialog.close();
  const body = add(dialog, "div");
  body.className = "palette-body";
  add(
    body,
    "p",
    "Łącz sceny i kafelki z dowolnej grupy. Odznaczenie zestawu usuwa też składniki wspólne z innymi zestawami.",
  );
  const states = [];
  function row(title, tip) {
    const l = add(body, "h3", title);
    if (tip) add(l, "span", tip);
    const grid = add(body, "div");
    grid.className = "tiles";
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", title);
    return grid;
  }
  function card(grid, label, hint, active, change) {
    const b = add(grid, "button");
    add(b, "strong", label);
    add(b, "span", hint);
    states.push(() => b.setAttribute("aria-pressed", String(active())));
    b.onclick = () => {
      change();
      refresh();
    };
    return b;
  }
  const scenes = row(
    "Gotowe sceny",
    "Zmieniają tylko opis. Styl, nastrój i rytm ustawisz osobno.",
  );
  scenes.classList.add("scenes");
  for (const scene of soundScenes) {
    card(
      scenes,
      scene.label,
      scene.hint,
      () => matchesScene(scene, selected),
      () => toggleScene(selected, scene),
    );
  }
  const saved = add(body, "div");
  const savedStates = new Map();
  function renderSets() {
    savedStates.clear();
    saved.replaceChildren();
    let sets;
    try {
      sets = loadSets(localStorage);
    } catch {
      return;
    }
    if (!sets.length) return;
    add(saved, "h3", "Moje zestawy");
    const grid = add(saved, "div");
    grid.className = "saved-sets";
    for (const scene of sets) {
      const item = add(grid, "div");
      const use = add(item, "button", scene.label);
      use.title = scene.phrases.map((p) => knownSounds.get(p)).join(", ");
      const update = () =>
        use.setAttribute("aria-pressed", String(matchesScene(scene, selected)));
      savedStates.set(use, update);
      update();
      use.onclick = () => {
        toggleScene(selected, scene);
        refresh();
      };
      const remove = add(item, "button", "×");
      remove.setAttribute("aria-label", "Usuń zestaw " + scene.label);
      remove.onclick = () => {
        if (!confirm("Usunąć zapisany zestaw „" + scene.label + "”?")) return;
        try {
          const index = [...savedStates.keys()].indexOf(use);
          localStorage.removeItem(scene.key);
          renderSets();
          const buttons = [...savedStates.keys()];
          (buttons[index] ?? buttons.at(-1) ?? close).focus();
        } catch {
          notice.textContent = "Nie udało się usunąć zestawu.";
        }
      };
    }
  }
  for (const [group, tiles] of groups) {
    const grid = row(group);
    for (const [label, hint, phrase] of tiles) {
      card(
        grid,
        label,
        hint,
        () => selected.has(phrase),
        () => toggleSound(selected, phrase),
      ).title = phrase;
    }
  }
  const bottom = add(dialog, "div");
  bottom.className = "palette-footer";
  const mix = add(bottom, "div");
  mix.className = "mix-title";
  const title = add(mix, "strong");
  const hint = add(mix, "span", "↕ Przewiń");
  hint.hidden = true;
  const save = add(mix, "button", "Zapisz zestaw");
  const list = add(bottom, "div");
  list.className = "ingredients";
  const form = add(bottom, "form");
  form.hidden = true;
  const name = add(form, "input");
  name.setAttribute("aria-label", "Nazwa zestawu");
  name.placeholder = "Nazwa zestawu";
  name.maxLength = 36;
  name.required = true;
  add(form, "button", "Zapisz").className = "mint";
  const cancel = add(form, "button", "Wróć");
  cancel.type = "button";
  const notice = add(bottom, "div");
  notice.setAttribute("role", "status");
  save.onclick = () => {
    form.hidden = false;
    notice.textContent =
      "Zapiszesz wybrane kafelki w tej przeglądarce, bez własnego tekstu.";
    name.focus();
  };
  cancel.onclick = () => {
    form.hidden = true;
    notice.textContent = "";
    save.focus();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const label = name.value.trim();
    if (!label || !selected.size) {
      notice.textContent = "Wybierz kafelki i podaj nazwę.";
      return;
    }
    const key = soundPrefix + label;
    try {
      if (localStorage.getItem(key) !== null) {
        notice.textContent = "Ta nazwa jest już zajęta.";
        return;
      }
      localStorage.setItem(key, JSON.stringify([...selected]));
    } catch {
      notice.textContent = "Przeglądarka nie pozwala zapisać zestawu.";
      return;
    }
    form.hidden = true;
    name.value = "";
    notice.textContent = "Zapisano zestaw „" + label + "”.";
    renderSets();
    saved.scrollIntoView({ block: "nearest" });
    save.focus();
  };
  const summary = add(bottom, "div", "Opis dla YuE2");
  const preview = add(summary, "div");
  preview.setAttribute("aria-live", "polite");
  function showOverflow() {
    hint.hidden =
      list.scrollHeight <= list.clientHeight &&
      preview.scrollHeight <= preview.clientHeight;
  }
  const resize = new ResizeObserver(showOverflow);
  resize.observe(list);
  resize.observe(preview);
  function refresh() {
    states.forEach((update) => update());
    savedStates.forEach((update) => update());
    title.textContent = "Moja kompozycja (" + selected.size + ")";
    save.disabled = !selected.size;
    if (!selected.size) form.hidden = true;
    notice.textContent = "";
    const focused = [...list.children].indexOf(shadow.activeElement);
    list.replaceChildren();
    for (const phrase of selected) {
      const label = knownSounds.get(phrase);
      const chip = add(list, "button", label + "  ×");
      chip.setAttribute("aria-label", "Usuń składnik " + label);
      chip.onclick = () => {
        selected.delete(phrase);
        refresh();
      };
    }
    if (focused >= 0)
      (list.children[focused] ?? list.lastElementChild ?? done).focus();
    preview.textContent =
      description() || "Wybierz kafelki, a opis powstanie po angielsku.";
    showOverflow();
  }
  const actions = add(bottom, "div");
  actions.className = "palette-actions";
  add(actions, "button", "Wyczyść kafelki").onclick = () => {
    selected.clear();
    refresh();
  };
  add(actions, "button", "Anuluj").onclick = () => dialog.close();
  const done = add(actions, "button", "Zastosuj");
  done.className = "mint";
  done.onclick = () => {
    if (description() !== value) apply(description());
    dialog.close();
  };
  dialog.onclose = () => {
    resize.disconnect();
    host.remove();
  };
  for (const event of ["keydown", "keyup", "paste", "copy", "cut"])
    dialog.addEventListener(event, (e) => e.stopPropagation());
  renderSets();
  refresh();
  document.body.append(host);
  dialog.showModal();
}
