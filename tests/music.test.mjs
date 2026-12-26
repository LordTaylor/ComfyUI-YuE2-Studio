import test from "node:test";
import assert from "node:assert/strict";
import { graph, wav, score, bar } from "../web/music.mjs";
test("Routing for both modes", () => {
  const inputs = { tempo_BPM: 90, limit_sekund: 300 };
  const auto = graph(inputs);
  assert.equal(auto[3].class_type, "YuE2GenerateABC");
  assert.deepEqual(auto[4].inputs.abc, ["3", 0]);
  const notes = Array(32).fill(null);
  assert.throws(() => score(notes, 90, 120));
  notes[0] = 1;
  notes[1] = 0;
  const hand = graph(inputs, notes);
  assert.equal(hand[3], undefined);
  assert.equal(bar(notes.slice(0, 16)), "^C=Cz14|");
  assert.match(
    hand[4].inputs.abc,
    /% intro[\s\S]*% instrumental[\s\S]*% outro/,
  );
  assert.equal(hand[4].inputs.abc.match(/V: Ins\n/g).length, 112);
  assert.deepEqual(hand[4].inputs.max_duration, ["1", 2]);
});
test("Stereo WAV and peak protection", async () => {
  const file = wav({
    sampleRate: 44100,
    length: 2,
    getChannelData: (i) => (i ? [1, 0] : [-2, 2]),
  });
  const v = new DataView(await file.arrayBuffer());
  assert.equal(v.byteLength, 52);
  assert.equal(v.getUint32(24, true), 44100);
  assert.equal(v.getInt16(44, true), -32767);
  assert.equal(v.getInt16(46, true), 16384);
});
test("Manual vocal and long score", () => {
  const p = graph(
    {
      tempo_BPM: 210,
      limit_sekund: 900,
      wokal: "Duet",
      tekst: "Hej\n\nŚpiewaj",
    },
    Array(32).fill(1),
  )[4].inputs;
  assert.equal(p.mode, "melody");
  assert.equal(p.abc.match(/V: Ins\n/g).length, 128);
  assert.match(p.abc, /% verse\nV: Vocal\n\^C[\s\S]*% chorus\nV: Vocal\n\^C/);
});
test("Sung intro, outro and matching instrumental sections", () => {
  const n = Array(32).fill(2);
  const vocal = score(n, 100, 60, "Rap", "[intro]\na\n[verse]\nb\n[outro]\nc");
  for (const part of ["intro", "outro"])
    assert.ok(vocal.includes("% " + part + "\nV: Vocal\n=D"));
  assert.equal(score(n, 100, 300).match(/% instrumental/g).length, 8);
  assert.equal(score(n, 100, 180).match(/% instrumental/g).length, 4);
});
