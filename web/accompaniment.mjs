// Use the same chord names in the editor, ABC score and local synthesizer.
export const roots = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];
const pc = (n) => ((n % 12) + 12) % 12;

export function triad(chord) {
  const base = roots.indexOf(chord.replace(/m$/, ""));
  return [base, base + (chord.endsWith("m") ? 3 : 4), base + 7];
}

function chordAt(root, dark) {
  const label = roots[root] + (dark ? "m" : "");
  return { label, root, dark, tones: triad(label).map(pc) };
}

// Major and natural minor. Only use triads that the Flash editor can display.
const keys = roots.flatMap((name, tonic) =>
  [false, true].map((minor) => {
    const scale = (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(
      (n) => pc(n + tonic),
    );
    const chords = scale.flatMap((root, i) => {
      if (pc(scale[(i + 4) % 7] - root) !== 7) return [];
      const dark = pc(scale[(i + 2) % 7] - root) === 3;
      return [chordAt(root, dark)];
    });
    return {
      key: name + (minor ? " minor" : " major"),
      tonic,
      minor,
      scale,
      chords,
    };
  }),
);

// Each occupied cell contributes its duration. Give new attacks and strong
// beats extra weight, without re-attacking notes held across a chord change.
function support(group, chord) {
  return group.reduce((sum, { pitch, weight }) => {
    const interval = pc(pitch - chord.root);
    if (chord.tones.includes(pitch))
      return sum + weight * (interval === 0 ? 1.12 : 1);
    // Allow passing tones, but avoid sustained minor seconds against a triad.
    const clash = chord.tones.some((n) => [1, 11].includes(pc(pitch - n)));
    return sum - weight * (clash ? 0.75 : 0.15);
  }, 0);
}

function transition(a, b) {
  const step = pc(b.root - a.root);
  if (!step) return -1.6;
  if (step === 5) return 1.25;
  if (step === 7) return 0.9;
  return step === 6 ? -1 : 0.4;
}

export function accompaniments(notes, held, current) {
  const melody = notes.flatMap((n, i) =>
    n === null
      ? []
      : [
          {
            pitch: pc(n),
            slot: Math.floor(i / 8),
            weight:
              1 +
              (held.includes(i) ? 0 : 0.6) +
              (i % 8 === 0 ? 1 : i % 4 === 0 ? 0.5 : 0),
          },
        ],
  );
  if (!melody.length) return null;
  const first = melody[0].pitch,
    last = melody.at(-1).pitch;
  const groups = Array.from({ length: 4 }, (_, i) =>
    melody.filter((n) => n.slot === i),
  );
  const candidates = [];
  for (const { key, tonic, minor, scale, chords: diatonic } of keys) {
    // In minor a raised seventh can support a major dominant, e.g.
    // G-sharp over E major resolving to A minor. Keep the minor V too.
    const leading = pc(tonic - 1);
    const raised = minor && melody.some((n) => n.pitch === leading);
    const chords = raised
      ? [...diatonic, chordAt(pc(tonic + 7), false)]
      : diatonic;
    // Let an existing key break close ties, especially for sparse melodies.
    const tonal =
      (key === current.key ? 0.6 : 0) +
      (first === tonic ? 2 : 0) +
      (last === tonic ? 3 : 0) -
      melody.reduce(
        (penalty, n) =>
          penalty +
          (scale.includes(n.pitch)
            ? 0
            : (raised && n.pitch === leading ? 0.25 : 1.2) * n.weight),
        0,
      );
    const fits = groups.map((group) => chords.map((c) => support(group, c)));
    // Score complete progressions, including the
    // return to the first chord, since the two-bar motif repeats in Flash.
    const path = [];
    function extend(score) {
      const i = path.length;
      if (i === 4) {
        const [a, b, c, d] = path;
        score += transition(d, a) * (current.loop ? 1 : 0.45);
        if (a.root === tonic) score += 2;
        if (d.root === tonic && !current.loop) score += 1.2;
        if (a === c && b === d) score -= 1;
        const shade =
          (minor ? 1 : -1) + path.reduce((v, ch) => v + (ch.dark ? 1 : -1), 0);
        candidates.push({ key, score, shade, path: [...path] });
        return;
      }
      for (const [j, chord] of chords.entries()) {
        // Flash returns to the first chord under the opening note in its outro.
        if (!i && !current.loop && !chord.tones.includes(first)) continue;
        if (i && !groups[i].length && chord !== path[i - 1]) continue;
        const movement =
          i && groups[i].length ? transition(path[i - 1], chord) : 0;
        path.push(chord);
        extend(score + fits[i][j] + movement);
        path.pop();
      }
    }
    extend(tonal);
  }
  // Prefer brighter/darker alternatives with different chords. Never
  // transpose the melody to force a particular mood.
  // With very few notes the mood preference should not drown out the melody.
  const biasLimit = Math.min(1.6, melody.length * 0.12);
  const choices = {};
  for (const [name, bias] of [
    ["auto", 0],
    ["bright", -biasLimit],
    ["dark", biasLimit],
  ]) {
    const previous = Object.values(choices);
    let best = -Infinity;
    for (const c of candidates) {
      if (
        previous.some((x) => c.path.every((ch, i) => ch.label === x.chords[i]))
      )
        continue;
      const score = c.score + bias * c.shade;
      if (score > best) {
        best = score;
        choices[name] = { key: c.key, chords: c.path.map((ch) => ch.label) };
      }
    }
  }
  return choices;
}
