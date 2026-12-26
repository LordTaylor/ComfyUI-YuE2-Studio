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
