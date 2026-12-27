import { lessons, lessonPlayer } from "./listen.mjs?v=3";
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
// A held cell extends the preceding note. Old projects have no held cells,
// so consecutive clicks on the same row still produce separate attacks.
export function phrase(notes, held = [], start = 0, end = notes.length) {
  const events = [];
  for (let i = start; i < end; i++) {
    const n = notes[i];
    if (i > start && n === notes[i - 1] && (n === null || held.includes(i)))
      events.at(-1).length++;
    else events.push({ n, i, length: 1 });
  }
  return events;
}
function abcPitch(n) {
  const pitch = pitches[((n % 12) + 12) % 12];
  const octave = Math.floor(n / 12);
  return octave > 0
    ? pitch.toLowerCase() + "'".repeat(octave - 1)
    : pitch + ",".repeat(-octave);
}
export function bar(notes, held, start, end) {
  return (
    phrase(notes, held, start, end)
      .map(({ n, length }) => {
        if (n === null) return "z" + length;
        const pitch = abcPitch(n);
        return (
          (pitch.startsWith("^") ? pitch : "=" + pitch) +
          (length > 1 ? length : "")
        );
      })
      .join("") + "|"
  );
}
export function score(
  notes,
  bpm,
  seconds,
  voice = "Instrumentalny",
  text = "",
  flash = null,
  held = [],
) {
  if (!notes.some((n) => n !== null)) throw Error("Zaznacz choć jedną nutę.");
  function measure(start) {
    if (!flash) return bar(notes, held, start, start + 16);
    const half = (pos) =>
      '"' +
      flash.chords[pos / 8] +
      '"' +
      bar(notes, held, pos, pos + 8).slice(0, -1);
    return (
      half(start) +
      (held.includes(start + 8) ? "-" : "") +
      half(start + 8) +
      "|"
    );
  }
  const a = measure(0),
    b = measure(16);
  const lines = [
    "X:1",
    "T:",
    "M:4/4",
    "L:1/16",
    "Q:1/4=" + bpm,
    'V: Vocal clef=treble name="Vocal Melody" snm="Vocal"',
    'V: Ins clef=treble name="Ins Melody" snm="Inst."',
    flash
      ? "K:" + flash.key.replace(" minor", "m").replace(" major", "")
      : "K:C",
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
  if (flash?.loop && (!vocal || wordless || !/^\s*\[/m.test(text))) {
    sections = sections.filter((t) => !["intro", "outro"].includes(t));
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
  let previous = -1,
    previousVoice,
    previousLine;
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
    const ending = !flash?.loop && section === "outro" && i === bars - 1;
    // Tie a sustained note across a bar only if the same voice continues.
    if (i % 2 && held.includes(16) && !ending && previousVoice === sing)
      lines[previousLine] = lines[previousLine].slice(0, -1) + "-|";
    previousVoice = sing;
    previousLine = lines.length + (sing ? 1 : 3);
    const melody = ending
      ? (flash
          ? '"' +
            flash.chords[0] +
            '"' +
            bar([notes.find((n) => n !== null)]).slice(0, -1)
          : abcPitch(notes.find((n) => n !== null))) + "16|"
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
export function graph(inputs, notes, held) {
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
            null,
            held,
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
export function peakLevel(buffer) {
  let peak = 1;
  for (const k of [0, 1]) {
    const channel = buffer.getChannelData(k);
    for (let i = 0; i < channel.length; i++)
      peak = Math.max(peak, Math.abs(channel[i]));
  }
  return peak;
}

// Silence is added in chunks after rendering, so a late start does not
// require an equally long floating-point audio buffer.
function silence(frames) {
  if (!frames) return [];
  const chunk = new Uint8Array(4 * Math.min(frames, 262144));
  const parts = [];
  for (let bytes = frames * 4; bytes > 0; bytes -= chunk.length)
    parts.push(bytes >= chunk.length ? chunk : chunk.subarray(0, bytes));
  return parts;
}
export function wav(
  buffer,
  peak = peakLevel(buffer),
  offset = 0,
  frames = buffer.length,
) {
  const count = Math.min(buffer.length, frames - offset);
  const size = frames * 4,
    view = new DataView(new ArrayBuffer(44 + count * 4));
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
  channels.forEach((channel, k) => {
    for (let i = 0; i < count; i++)
      view.setInt16(
        44 + 4 * i + 2 * k,
        Math.round((channel[i] * 32767) / peak),
        true,
      );
  });
  const pcm = new Uint8Array(view.buffer);
  return new Blob(
    [
      pcm.subarray(0, 44),
      ...silence(offset),
      pcm.subarray(44),
      ...silence(frames - offset - count),
    ],
    { type: "audio/wav" },
  );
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

// YuE2 receives a single Tags string. These natural-language phrases steer
// the arrangement without injecting section markers into the sung lyrics.
const parts = [
  ["Cały utwór", ""],
  ["Wstęp", "intro with "],
  ["Rozwinięcie", "main section with "],
  ["Finał", "outro with "],
];
const library = [
  [
    "Melodia",
    [
      [
        "Motyw z trzech nut",
        "Rozpoznawalny krótki temat",
        "recurring three-note motif",
      ],
      [
        "Melodia w górę",
        "Każda fraza wspina się wyżej",
        "ascending melodic phrases",
      ],
      [
        "Opadający motyw",
        "Melodia schodzi coraz niżej",
        "descending melodic motif",
      ],
      [
        "Powrót tematu",
        "Znana melodia w nowej wersji",
        "varied reprise of the main theme",
      ],
      ["Duże skoki", "Odległe od siebie dźwięki", "wide melodic leaps"],
      ["Małe kroki", "Sąsiednie dźwięki po kolei", "stepwise melody"],
      [
        "Melodia w tle",
        "Druga linia oplata główny temat",
        "flowing countermelody",
      ],
      [
        "Uparty motyw",
        "Krótka fraza stale powraca",
        "insistent melodic ostinato",
      ],
    ],
  ],
  [
    "Harmonia",
    [
      ["Tonacja molowa", "Ciemniejszy odcień melodii", "minor key harmony"],
      ["Tonacja durowa", "Jasne, otwarte akordy", "major key harmony"],
      ["Puste kwinty", "Surowe średniowieczne brzmienie", "open fifths"],
      [
        "Stały bas",
        "Jeden dźwięk pod zmianami akordów",
        "sustained bass pedal point",
      ],
      [
        "Akordy w zawieszeniu",
        "Oczekiwanie na rozwiązanie",
        "unresolved suspended chords",
      ],
      [
        "Tarcie dźwięków",
        "Bliskie nuty budują niepokój",
        "dissonant minor seconds",
      ],
      ["Dorycka", "Molowy charakter z jaśniejszą nutą", "Dorian mode"],
      ["Frygijska", "Napięcie już na początku skali", "Phrygian mode"],
    ],
  ],
  [
    "Rytm i puls",
    [
      ["Synkopy", "Akcenty między uderzeniami", "syncopated groove"],
      ["Puls serca", "Podwójne, głębokie uderzenia", "double heartbeat pulse"],
      ["Równy galop", "Długi krok i dwa krótkie", "galloping rhythm"],
      [
        "Potrójny podział",
        "Trzy dźwięki na uderzenie",
        "flowing triplet pulse",
      ],
      ["Pół tempa", "Ciężar i więcej miejsca", "half-time feel"],
      ["Podwójne tempo", "Gęstszy puls bez zmiany BPM", "double-time feel"],
      ["Marsz", "Równe kroki i werbel", "measured snare drum march"],
      [
        "Rytm 3 + 3 + 2",
        "Nierówne grupy w równym takcie",
        "3-3-2 rhythmic accents",
      ],
    ],
  ],
  [
    "Instrumenty",
    [
      [
        "Wiolonczela solo",
        "Niski głos na pierwszym planie",
        "solo bowed cello",
      ],
      ["Skrzypce", "Wysoko nad orkiestrą", "soaring violins"],
      ["Fortepian filcowy", "Miękki, przytłumiony atak", "soft felt piano"],
      ["Harfa", "Pojedyncze struny i kaskady", "cascading harp arpeggios"],
      ["Rogi", "Szerokie, bohaterskie wejście", "bold French horn calls"],
      ["Flet drewniany", "Powietrze między nutami", "breathy wooden flute"],
      ["Lira korbowa", "Chropowaty folkowy burdon", "raspy hurdy-gurdy drone"],
      [
        "Bębny taiko",
        "Głębokie uderzenia dużych bębnów",
        "thunderous taiko drums",
      ],
    ],
  ],
  [
    "Sposób gry",
    [
      ["Pizzicato", "Smyczki szarpane palcami", "plucked pizzicato strings"],
      ["Tremolo", "Szybkie drżenie smyczków", "tremolo strings"],
      ["Legato", "Nutę płynnie łączysz z następną", "smooth legato phrasing"],
      ["Staccato", "Krótkie, oddzielone nuty", "short detached staccato notes"],
      ["Glissando", "Płynny ślizg między nutami", "sliding glissando"],
      ["Flagolet", "Szklisty, lekki ton struny", "glassy string harmonics"],
      ["Arpeggio", "Akord grany nuta po nucie", "rolling broken chords"],
      [
        "Werbel szczotkami",
        "Szelest zamiast mocnego ataku",
        "brushed snare drum",
      ],
    ],
  ],
  [
    "Dynamika",
    [
      [
        "Z ciszy",
        "Pierwsze dźwięki ledwo słyszalne",
        "gradual fade in from silence",
      ],
      ["Narastanie", "Coraz głośniej i szerzej", "slow orchestral crescendo"],
      [
        "Nagłe uderzenie",
        "Krótki wybuch energii",
        "sudden explosive musical hit",
      ],
      [
        "Cisza przed ciosem",
        "Pauza podkreśla mocne wejście",
        "dramatic pause before impact",
      ],
      ["Stopniowo ciszej", "Energia powoli opada", "gradual diminuendo"],
      [
        "Fale napięcia",
        "Kolejne przypływy energii",
        "waves of tension and release",
      ],
      [
        "Szept i huk",
        "Duży kontrast głośności",
        "extreme quiet to loud contrasts",
      ],
      [
        "Stały żar",
        "Napięcie bez dużych skoków",
        "steady restrained intensity",
      ],
    ],
  ],
  [
    "Elektronika",
    [
      ["Subbas", "Niski, niemal fizyczny puls", "deep pulsing sub bass"],
      [
        "Analogowa mgła",
        "Miękkie tło z syntezatora",
        "warm analogue synth pads",
      ],
      ["Metaliczne echa", "Zimne, dźwięczne odbicia", "metallic echoes"],
      [
        "Ziarnisty obłok",
        "Drobne fragmenty unoszą się w tle",
        "granular ambient textures",
      ],
      ["Przesterowany bas", "Ostry, brudny dół", "overdriven synth bass"],
      ["Szum taśmy", "Delikatne analogowe tło", "subtle tape hiss"],
      ["Połamany beat", "Urwane impulsy i powtórki", "glitchy chopped beats"],
      [
        "Pulsujący filtr",
        "Barwa otwiera się i zamyka",
        "rhythmic filter sweeps",
      ],
    ],
  ],
  [
    "Głos",
    [
      ["Chór bez słów", "Długie samogłoski", "wordless sustained choir"],
      ["Szept", "Głos bardzo blisko mikrofonu", "close whispered vocals"],
      ["Głęboki bas", "Niski, rezonujący śpiew", "deep resonant bass vocals"],
      ["Jasny sopran", "Wysoka, czysta linia", "clear soaring soprano"],
      ["Śpiew unisono", "Kilka głosów, jedna melodia", "unison group singing"],
      [
        "Odpowiedź chóru",
        "Chór powtarza frazę solisty",
        "choir answering the soloist",
      ],
      [
        "Głos z oddali",
        "Wokal cofnięty w głąb sceny",
        "distant reverberant vocals",
      ],
      ["Harmonie wokalne", "Głosy tworzą akordy", "stacked vocal harmonies"],
    ],
  ],
  [
    "Przejścia",
    [
      ["Wchodzą bębny", "Do melodii dołącza rytm", "gradual drum entrance"],
      [
        "Zostaje solista",
        "Reszta zespołu milknie",
        "stripped back solo passage",
      ],
      ["Zmiana tonacji", "Temat przenosi się wyżej", "upward key change"],
      [
        "Most perkusyjny",
        "Krótka fraza łączy części",
        "transitional drum fill",
      ],
      [
        "Rozwiązanie",
        "Napięcie ustępuje na ostatnim akordzie",
        "resolving tonic cadence",
      ],
      [
        "Urwane zakończenie",
        "Wszystko zatrzymuje się naraz",
        "abrupt full stop",
      ],
      [
        "Ostatnia nuta",
        "Długi dźwięk powoli gaśnie",
        "single long fading note",
      ],
      [
        "Powrót do początku",
        "Nawiązanie do pierwszych taktów",
        "return to the opening motif",
      ],
    ],
  ],
  ["Z kafelków", groups.flatMap(([, tiles]) => tiles)],
];

const knownSounds = new Map();
const phaseBySound = new Map();
for (const [, tiles] of library) {
  for (const [label, , phrase] of tiles) {
    parts.forEach(([part, prefix], index) => {
      const name = lessons.get(label)?.[0] ?? label;
      knownSounds.set(prefix + phrase, index ? part + " · " + name : name);
      phaseBySound.set(prefix + phrase, index);
    });
  }
}
function inOrder(selection) {
  return [...selection].sort(
    (a, b) => phaseBySound.get(a) - phaseBySound.get(b),
  );
}
function searchable(text) {
  return text
    .toLowerCase()
    .replaceAll("ł", "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}
// Prefer an exact Polish name or English phrase over word prefixes.
// A list can be added in one step only when every item is unambiguous.
const searchIndex = library.flatMap(([group, tiles]) =>
  tiles.map((tile) => {
    const [label, detail, phrase] = tile;
    const lesson = lessons.get(label);
    const words = searchable(
      [group, label, detail, phrase, ...(lesson || [])].join(" "),
    ).split(/[\s,]+/);
    // Index common Polish inflections without matching inside unrelated words.
    if (words.some((w) => w.startsWith("smyczk")))
      words.push("smyczki", "smyczkow", "smyczkami");
    if (words.some((w) => w.startsWith("bebn")))
      words.push("bebny", "bebnow", "bebnami");
    return {
      tile,
      names: [
        searchable(label),
        searchable(phrase),
        ...(lesson ? [searchable(lesson[0])] : []),
      ],
      words,
    };
  }),
);
function findWords(query) {
  const queries = [
    ...new Set(
      searchable(query)
        .split(/[,;]+/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
  const matches = new Set(),
    unclear = [];
  for (const q of queries) {
    const words = q.split(/\s+/);
    const exact = searchIndex.filter((x) => x.names.includes(q));
    const hits = exact.length
      ? exact
      : searchIndex.filter((x) =>
          words.every((w) => x.words.some((token) => token.startsWith(w))),
        );
    if (hits.length !== 1) unclear.push(q);
    for (const entry of hits) matches.add(entry.tile);
  }
  return { entries: [...matches], unclear, filtered: !!queries.length };
}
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
  return custom + separator + inOrder(selected).join(", ");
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

// The quick picker and keyword browser edit one selection. Only the target
// part changes when navigating, never the active prompt or its custom text.
function keywordBrowser(
  container,
  add,
  selected,
  refresh,
  phase,
  player,
  listen,
) {
  const audibleTiles = new Map(searchIndex.map(({ tile }) => [tile[0], tile]));
  const categories = [
    [
      "▶ Jak to brzmi?",
      [...lessons.keys()].map((label) => audibleTiles.get(label)),
    ],
    ...library,
  ];
  let category = listen ? 0 : 1;
  const intro = add(container, "div");
  intro.className = "word-intro";
  add(
    intro,
    "p",
    "▶ gra przykład na syntezatorze. Kliknij opis, by dodać brzmienie. Model dobiera moment zmiany w wybranej części.",
  );
  const example = add(intro, "button", "Przykład · Mroczna wyprawa");
  const demo = {
    phrases: [
      "intro with solo bowed cello",
      "main section with tremolo strings",
      "main section with thunderous taiko drums",
      "outro with return to the opening motif",
      "outro with single long fading note",
    ],
  };
  example.title =
    "Wiolonczela we wstępie, smyczki i taiko w rozwinięciu, powrót motywu i wybrzmienie w finale.";
  example.onclick = () => {
    toggleScene(selected, demo);
    refresh();
  };
  const timeline = add(container, "div");
  timeline.className = "part-choice";
  timeline.setAttribute("role", "group");
  timeline.setAttribute("aria-label", "Część utworu");
  const stages = parts.map(([part], i) => {
    const button = add(timeline, "button");
    const caption = add(button, "strong", part);
    const count = add(caption, "span");
    const detail = add(button, "span");
    button.onclick = () => {
      phase = i;
      refresh();
    };
    return { button, count, detail };
  });
  const tools = add(container, "div");
  tools.className = "word-tools";
  const search = add(tools, "input");
  search.type = "search";
  search.placeholder = "Szukaj, np. krótko, płynnie, harfa";
  search.setAttribute("aria-label", "Szukaj słów kluczowych");
  search.maxLength = 512;
  const insert = add(tools, "button");
  insert.className = "mint";
  insert.onclick = () => {
    if (!insert.hidden) {
      for (const { phrase } of choices) selected.add(parts[phase][1] + phrase);
      search.value = "";
      draw();
      refresh();
      search.focus();
    }
  };
  const reset = add(tools, "button");
  reset.onclick = () => {
    for (const p of selected)
      if (phaseBySound.get(p) === phase) selected.delete(p);
    stages[phase].button.focus({ preventScroll: true });
    refresh();
  };
  const browse = add(container, "div");
  browse.className = "word-browser";
  const nav = add(browse, "div");
  nav.className = "word-groups";
  const dropdown = add(browse, "select");
  dropdown.setAttribute("aria-label", "Grupa słów kluczowych");
  const results = add(browse, "div");
  const heading = add(results, "h3");
  const grid = add(results, "div");
  grid.className = "tiles word-grid";
  function select(index) {
    category = index;
    search.value = "";
    draw();
  }
  const placeholder = new Option("Wszystkie grupy");
  placeholder.disabled = true;
  dropdown.add(placeholder);
  categories.forEach(([group], i) => {
    dropdown.add(new Option(group, String(i)));
    add(nav, "button", group).onclick = () => select(i);
  });
  dropdown.onchange = () => select(dropdown.selectedIndex - 1);
  let choices = [];
  function draw() {
    player.stop();
    const found = findWords(search.value);
    const { filtered, unclear } = found;
    const entries = filtered ? found.entries : categories[category][1];
    insert.hidden = !filtered || unclear.length > 0;
    insert.textContent = "Dodaj (" + entries.length + ")";
    dropdown.selectedIndex = filtered ? 0 : category + 1;
    Array.from(nav.children).forEach((b, i) =>
      b.setAttribute("aria-pressed", String(!filtered && i === category)),
    );
    heading.textContent = filtered
      ? "Wyniki (" + entries.length + ")"
      : categories[category][0];
    if (unclear.length && /[,;]/.test(search.value))
      add(
        heading,
        "span",
        "Doprecyzuj lub wybierz osobno – " + unclear.join(", "),
      );
    if (!filtered && categories[category][0] === "Głos")
      add(heading, "span", "Dopasuj też pole „Głos” w Kompozytorze.");
    grid.replaceChildren();
    if (!entries.length)
      add(
        grid,
        "p",
        "Brak pasujących słów. Spróbuj krótszej frazy albo dopisz własny tekst w polu opisu.",
      );
    choices = entries.map(([label, detail, phrase]) => {
      const lesson = lessons.get(label);
      const parent = lesson ? add(grid, "div") : grid;
      const b = add(parent, "button");
      if (lesson) {
        parent.className = "lesson";
        const play = add(parent, "button", "▶");
        play.className = "listen";
        play.title = "Odsłuchaj lub zatrzymaj przykład";
        play.setAttribute("aria-label", "Posłuchaj · " + label);
        play.onclick = () => player.toggle(label, play);
        add(b, "strong", lesson[0]);
        add(b, "span", lesson[1]);
        add(b, "small", label);
        b.title = phrase;
      } else {
        add(b, "strong", label);
        add(b, "span", detail);
        add(b, "small", phrase);
      }
      b.onclick = () => {
        toggleSound(selected, parts[phase][1] + phrase);
        refresh();
      };
      return { b, phrase };
    });
    grid.scrollTop = 0;
    update();
  }
  function update() {
    example.setAttribute("aria-pressed", String(matchesScene(demo, selected)));
    stages.forEach(({ button, count, detail }, i) => {
      const labels = [...selected]
        .filter((p) => phaseBySound.get(p) === i)
        .map((p) => knownSounds.get(p).split(" · ").at(-1));
      count.textContent = labels.length;
      detail.textContent = labels.join(" · ") || "Dodaj słowa";
      button.title = detail.textContent;
      button.setAttribute("aria-pressed", String(phase === i));
      if (phase === i) reset.disabled = !labels.length;
    });
    reset.textContent =
      phase === 0 ? "Usuń ogólne" : "Wyczyść · " + parts[phase][0];
    reset.title =
      phase === 0
        ? "Usuń tylko hasła dla całego utworu. Zachowaj wstęp, rozwinięcie i finał."
        : "Usuń tylko hasła tej części.";
    choices.forEach(({ b, phrase }) => {
      b.setAttribute(
        "aria-pressed",
        String(selected.has(parts[phase][1] + phrase)),
      );
    });
  }
  search.oninput = draw;
  search.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing && !insert.hidden) {
      e.preventDefault();
      insert.click();
    }
    if (e.key === "Escape" && search.value) {
      e.preventDefault();
      search.value = "";
      draw();
    }
  };
  draw();
  return update;
}

// Isolate the picker from LiteGraph and from Studio's sidebar styles.
export function sectionSounds(value) {
  const { selected } = readSounds(value);
  return parts.map(([label], i) => ({
    label,
    sounds: [...selected]
      .filter((p) => phaseBySound.get(p) === i)
      .map((p) => knownSounds.get(p).split(" · ").at(-1)),
  }));
}
export function chooseSounds(
  value,
  apply,
  startWithWords = false,
  phase = 0,
  listen = false,
) {
  const player = lessonPlayer();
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
  css.href = new URL("studio.css?v=3", import.meta.url).href;
  const dialog = add(shadow, "dialog");
  dialog.id = "palette";
  if (document.body.classList.contains("flash")) dialog.classList.add("flash");
  dialog.setAttribute("aria-labelledby", "sounds-title");
  const top = add(dialog, "div");
  top.className = "palette-title";
  add(top, "h2", "Wybierz brzmienie").id = "sounds-title";
  const close = add(top, "button", "×");
  close.setAttribute("aria-label", "Zamknij");
  close.onclick = () => dialog.close();
  const tabs = add(top, "div");
  close.before(tabs);
  tabs.className = "seg sound-modes";
  const fast = add(tabs, "button", "Szybki");
  const words = add(tabs, "button", "Słowa kluczowe");
  const scroller = add(dialog, "div");
  scroller.className = "palette-body";
  const body = add(scroller, "div");
  const advanced = add(scroller, "div");
  advanced.className = "word-pane";
  function mode(showWords) {
    player.stop();
    body.hidden = showWords;
    advanced.hidden = !showWords;
    fast.setAttribute("aria-pressed", String(!showWords));
    words.setAttribute("aria-pressed", String(showWords));
    scroller.scrollTop = 0;
  }
  fast.onclick = () => mode(false);
  words.onclick = () => mode(true);
  mode(startWithWords);
  const updateWords = keywordBrowser(
    advanced,
    add,
    selected,
    refresh,
    phase,
    player,
    listen,
  );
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
          notice.classList.remove("success");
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
    notice.classList.remove("success");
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
    notice.classList.add("success");
    notice.textContent =
      "Zapisano zestaw „" +
      label +
      "”." +
      (body.hidden ? " Znajdziesz go w trybie Szybki." : "");
    renderSets();
    saved.scrollIntoView({ block: "nearest" });
    save.focus();
  };
  const summary = add(bottom, "div", "Opis brzmienia dla modelu");
  const preview = add(summary, "div");
  title.setAttribute("aria-live", "polite");
  preview.className = "description-preview";
  function showOverflow() {
    hint.hidden =
      list.scrollHeight <= list.clientHeight &&
      preview.scrollHeight <= preview.clientHeight;
  }
  const resize = new ResizeObserver(showOverflow);
  resize.observe(list);
  resize.observe(preview);
  function refresh() {
    updateWords();
    states.forEach((update) => update());
    savedStates.forEach((update) => update());
    title.textContent = "Moja kompozycja (" + selected.size + ")";
    save.disabled = !selected.size;
    if (!selected.size) form.hidden = true;
    notice.textContent = "";
    const focused = [...list.children].indexOf(shadow.activeElement);
    list.replaceChildren();
    for (const phrase of inOrder(selected)) {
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
  add(actions, "button", "Wyczyść cały wybór").onclick = () => {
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
  dialog.oncancel = (event) => {
    if (!form.hidden) {
      event.preventDefault();
      cancel.click();
    }
  };
  dialog.onclose = () => {
    player.close();
    resize.disconnect();
    host.remove();
  };
  for (const event of ["keydown", "keyup", "paste", "copy", "cut"])
    dialog.addEventListener(event, (e) => e.stopPropagation());
  renderSets();
  refresh();
  document.body.append(host);
  document.dispatchEvent(new Event("music-studio-palette"));
  dialog.showModal();
}
