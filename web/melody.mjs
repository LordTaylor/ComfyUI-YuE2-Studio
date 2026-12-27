// Look for a repeating waveform in one short, mono frame using the
// cumulative mean normalized difference (YIN). Reject unvoiced frames.
const rate = 8000;
const hop = 160; // 20 ms
const width = 256;
const longest = 112; // down to about 72 Hz
function pitch(samples, offset, difference) {
  let total = 0;
  for (let lag = 1; lag <= longest; lag++) {
    let sum = 0;
    for (let i = offset; i < offset + width; i++) {
      const delta = samples[i] - samples[i + lag];
      sum += delta * delta;
    }
    total += sum;
    difference[lag] = total ? (sum * lag) / total : 1;
    // The first strong minimum is usually the fundamental, including
    // when the second harmonic is louder than the sung pitch.
    const mid = difference[lag - 1];
    if (lag < 10 || mid >= 0.18 || mid > difference[lag]) continue;
    const left = difference[lag - 2];
    if (mid >= left) continue;
    const fine =
      (left - difference[lag]) / (2 * (left + difference[lag] - 2 * mid));
    return 69 + 12 * Math.log2(rate / (lag - 1 + fine) / 440);
  }
  return null;
}

function segments(samples) {
  const rms = [];
  let peak = 0;
  for (let i = 0; i + width + longest <= samples.length; i += hop) {
    let power = 0;
    for (let j = i; j < i + width; j++) power += samples[j] ** 2;
    const level = Math.sqrt(power / width);
    peak = Math.max(peak, level);
    rms.push(level);
  }
  const threshold = Math.max(0.001, peak * 0.045);
  const difference = new Float32Array(longest + 1);
  const contour = rms.map((v, i) =>
    v < threshold ? null : pitch(samples, i * hop, difference),
  );
  // A voiced consonant can keep the pitch steady between two syllables.
  // Split on a deep trough surrounded by louder vowels on both sides.
  const attacks = new Set();
  for (let i = 3; i < rms.length - 3; i++) {
    if (rms[i] > rms[i - 1] || rms[i] >= rms[i + 1]) continue;
    const before = Math.max(...rms.slice(Math.max(0, i - 5), i));
    const after = Math.max(...rms.slice(i + 1, i + 6));
    if (rms[i] < Math.min(before, after) * 0.43) attacks.add(i);
  }
  const events = [];
  for (let i = 0; i < contour.length; i++) {
    // Smooth vibrato and slides without bridging a breath.
    const window = contour
      .slice(Math.max(0, i - 2), i + 3)
      .filter((n) => n !== null)
      .sort((a, b) => a - b);
    if (window.length < 3) continue;
    const n = window[Math.floor(window.length / 2)];
    const last = events.at(-1);
    if (
      last &&
      !attacks.has(i) &&
      i - last.end <= 1 &&
      Math.abs(last.mean - n) < 0.78
    ) {
      last.mean += (n - last.mean) / ++last.count;
      last.end = i + 1;
    } else events.push({ start: i, end: i + 1, mean: n, count: 1 });
  }
  return events.filter((e) => e.count >= 4);
}

export async function transcribe(buffer, begin, seconds) {
  // Resample only the requested excerpt, even for long timeline clips.
  const length = Math.max(1, Math.floor(seconds * rate));
  // Filter sibilants and other high harmonics at 48 kHz before taking
  // every sixth sample, so they cannot fold back into the pitch range.
  const stride = 6;
  const offline = new OfflineAudioContext(1, length * stride, rate * stride);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  let output = source;
  for (const q of [0.5412, 1.3066]) {
    const filter = offline.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 20 * Math.log10(q);
    output = output.connect(filter);
  }
  output.connect(offline.destination);
  source.start(0, begin, seconds);
  const mono = (await offline.startRendering()).getChannelData(0);
  const sampled = new Float32Array(length);
  for (let i = 0; i < length; i++) sampled[i] = mono[i * stride];
  const events = segments(sampled);
  if (!events.length)
    throw Error(
      "Nie słyszę wyraźnej melodii. Spróbuj bliżej mikrofonu, bez podkładu.",
    );
  const start = events[0].start;
  const span = events.at(-1).end - start;
  const duration = (span * hop) / rate;
  if (duration < 0.5)
    throw Error("Za krótko. Zanuć kilka dźwięków przez co najmniej sekundę.");

  // Estimate the shared tuning offset as a circular mean of cents. A
  // phrase near the half-semitone boundary should shift as a whole.
  let sine = 0,
    cosine = 0,
    weight = 0;
  for (const { mean, count } of events) {
    const angle = mean * 2 * Math.PI;
    sine += Math.sin(angle) * count;
    cosine += Math.cos(angle) * count;
    weight += count;
  }
  const tuning =
    Math.hypot(sine, cosine) > 0.35 * weight
      ? Math.atan2(sine, cosine) / (2 * Math.PI)
      : 0;
  const pitches = events.map((e) => Math.round(e.mean - tuning));
  // Transpose the whole phrase by octaves only. The one-octave grid
  // folds the display, never the sound or intervals sent to the model.
  const low = Math.floor(Math.min(...pitches) / 12);
  const high = Math.floor(Math.max(...pitches) / 12);
  const offset = Math.floor((low + high) / 2) * 12;
  const moved = high !== low;
  const notes = Array(32).fill(null),
    held = [];
  let count = 0;
  const step = (frame) => Math.round((32 * (frame - start)) / span);
  for (const [i, event] of events.entries()) {
    const x = step(event.start);
    const end = step(event.end);
    if (end <= x) continue;
    const note = pitches[i] - offset;
    for (let j = x; j < end; j++) {
      notes[j] = note;
      if (j > x) held.push(j);
    }
    count++;
  }
  if (!count) throw Error("Spróbuj zanucić mniej dźwięków, nieco wolniej.");
  return {
    notes,
    held,
    count,
    moved,
    bpm: Math.max(40, Math.min(210, Math.round(480 / duration))),
  };
}
