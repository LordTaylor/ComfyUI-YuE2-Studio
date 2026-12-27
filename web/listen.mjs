// Explanations stay in the UI. Only the original English phrase goes to the model.
export const lessons = new Map([
  [
    "Staccato",
    [
      "Krótko, z przerwami",
      "Jak krople stukające w szybę. Dobre do pościgu.",
      "stackato stakato stacato urywane krótkie przerywane",
    ],
  ],
  [
    "Legato",
    [
      "Płynnie, bez przerw",
      "Jeden dźwięk przechodzi w drugi, jak przy nuceniu.",
      "gładko płynne połączone długo",
    ],
  ],
  [
    "Pizzicato",
    [
      "Szarpanie strun",
      "Palec puszcza strunę. Słychać krótkie, sprężyste „plum”.",
      "szarpane skubane",
    ],
  ],
  [
    "Tremolo",
    [
      "Szybkie drżenie",
      "Ta sama nuta wraca błyskawicznie. Buduje niepokój.",
      "drżące drżąco drganie",
    ],
  ],
  [
    "Glissando",
    [
      "Ślizg w górę i w dół",
      "Wysokość zmienia się jak dźwięk syreny.",
      "ślizganie płynna zmiana wysokości",
    ],
  ],
  [
    "Arpeggio",
    [
      "Akord po jednej nucie",
      "Kolejne dźwięki nakładają się, jak przy grze na harfie.",
      "arpeż rozłożony akord",
    ],
  ],
  [
    "Flagolet",
    [
      "Lekki, szklisty ton",
      "Delikatne dotknięcie struny wydobywa wysoki, czysty dźwięk.",
      "flażolet",
    ],
  ],
  [
    "Werbel szczotkami",
    [
      "Cichy szelest",
      "Szczotki przesuwają się po bębnie w rytm muzyki.",
      "szuranie",
    ],
  ],
  [
    "Tonacja molowa",
    [
      "Ciemniejszy akord",
      "Porównaj z durowym. Środkowa nuta brzmi trochę niżej.",
      "moll smutno smutne",
    ],
  ],
  [
    "Tonacja durowa",
    [
      "Jaśniejszy akord",
      "Porównaj z molowym. Środkowa nuta brzmi trochę wyżej.",
      "dur wesoło wesołe",
    ],
  ],
  [
    "Puste kwinty",
    [
      "Surowe współbrzmienie",
      "Dwie nuty razem, bez tej, która nadaje akordowi jasny lub ciemny kolor.",
      "średniowieczne",
    ],
  ],
  [
    "Tarcie dźwięków",
    [
      "Dwie bardzo bliskie nuty",
      "Razem brzmią niespokojnie, jak rozstrojony instrument.",
      "dysonans",
    ],
  ],
  [
    "Dorycka",
    [
      "Mrok z przebłyskiem światła",
      "W ciemnej melodii jedna wyższa nuta rozjaśnia końcówkę.",
      "dorycki",
    ],
  ],
  [
    "Frygijska",
    [
      "Niepokój od drugiej nuty",
      "Bardzo mały pierwszy krok w górę od razu tworzy napięcie.",
      "frygijski",
    ],
  ],
  [
    "Synkopy",
    [
      "Akcent między uderzeniami",
      "Cichy stuk wybija tempo. Melodia podkreśla miejsca pomiędzy.",
      "synkopa poza rytmem",
    ],
  ],
  [
    "Potrójny podział",
    [
      "Trzy nuty na krok",
      "Na każde uderzenie przypadają trzy równe dźwięki.",
      "triole",
    ],
  ],
  [
    "Równy galop",
    ["Rytm końskich kopyt", "Jeden dłuższy krok i dwa krótkie.", "galop"],
  ],
  [
    "Rytm 3 + 3 + 2",
    [
      "Dwa długie kroki i krótki",
      "Posłuchaj, gdzie padają mocniejsze uderzenia.",
      "332",
    ],
  ],
  [
    "Narastanie",
    [
      "Stopniowo głośniej",
      "Melodia wyłania się z tła i nabiera siły.",
      "crescendo głośno",
    ],
  ],
  [
    "Stopniowo ciszej",
    [
      "Stopniowo ciszej",
      "Każda następna nuta jest cichsza.",
      "diminuendo decrescendo wyciszenie",
    ],
  ],
  [
    "Uparty motyw",
    [
      "Melodia w kółko",
      "Ten sam krótki fragment powtarza się bez zmian.",
      "ostinato powtarzanie",
    ],
  ],
  [
    "Małe kroki",
    [
      "Nuty blisko siebie",
      "Wysokość zmienia się po trochu, jak po schodach.",
      "sąsiednie",
    ],
  ],
  [
    "Duże skoki",
    [
      "Nuty daleko od siebie",
      "Niskie i wysokie dźwięki odpowiadają sobie.",
      "skokowo",
    ],
  ],
]);

// Same phrase for contrasting articulations. Deliberately short, quiet,
// local sketches, independent of the project, playback and server queue.
function sketch(ctx, label) {
  const hz = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(2.85 * hz), hz);
  const out = buffer.getChannelData(0);
  const tau = Math.PI * 2;
  function note(key, at, duration, level = 0.16, kind = "", target = key) {
    const start = Math.round(at * hz);
    let angle = 0;
    for (let i = 0; i < duration * hz && i + start < out.length; i++) {
      const s = i / hz;
      const pitch = key + ((target - key) * s) / duration;
      angle += (tau * 261.626 * 2 ** (pitch / 12)) / hz;
      const env = Math.max(0, Math.min(1, s / 0.009, (duration - s) / 0.03));
      let sample =
        Math.sin(angle) +
        0.23 * Math.sin(2 * angle) +
        0.11 * Math.sin(3 * angle);
      if (kind === "pluck")
        sample = (sample + 0.38 * Math.sin(5 * angle)) * Math.exp(-12 * s);
      if (kind === "air") sample = Math.sin(angle) * Math.min(1, s * 20);
      if (kind === "brush")
        sample = (Math.random() - 0.5) * Math.sin((Math.PI * s) / duration);
      out[start + i] += sample * level * env;
    }
  }
  const phrase = [0, 3, 7, 5, 3, 0];
  const seq = (keys, step, duration, kind = "", level = 0.16) =>
    keys.forEach((key, i) => note(key, i * step, duration, level, kind));
  switch (label) {
    case "Staccato":
      seq(phrase, 0.4, 0.115);
      break;
    case "Legato":
      seq(phrase, 0.4, 0.445);
      break;
    case "Pizzicato":
      seq(phrase, 0.4, 0.4, "pluck", 0.23);
      break;
    case "Tremolo":
      seq(
        phrase.flatMap((k) => Array(5).fill(k)),
        0.08,
        0.078,
      );
      break;
    case "Glissando":
      [0, 7, 12, 5].forEach((k, i) =>
        note(k, 0.6 * i, 0.63, 0.14, "", [7, 12, 5, 0][i]),
      );
      break;
    case "Flagolet":
      seq(
        phrase.map((k) => k + 19),
        0.4,
        0.46,
        "air",
        0.09,
      );
      break;
    case "Arpeggio":
      seq([0, 4, 7, 12, 7, 4, 0], 0.28, 0.97, "", 0.085);
      break;
    case "Werbel szczotkami":
      seq([0, 0, 0, 0], 0.6, 0.48, "brush", 0.12);
      break;
    case "Tonacja molowa":
    case "Tonacja durowa":
    case "Puste kwinty":
    case "Tarcie dźwięków": {
      const keys =
        label === "Puste kwinty"
          ? [0, 7]
          : label === "Tarcie dźwięków"
            ? [0, 1]
            : [0, label === "Tonacja molowa" ? 3 : 4, 7];
      seq(keys, 0.3, 0.28);
      for (const k of keys) note(k, 1.05, 1.42, 0.09);
      break;
    }
    case "Dorycka":
      seq([0, 2, 3, 5, 7, 9, 10, 12], 0.31, 0.32);
      break;
    case "Frygijska":
      seq([0, 1, 3, 5, 7, 8, 10, 12], 0.31, 0.32);
      break;
    case "Synkopy":
    case "Potrójny podział":
    case "Równy galop":
    case "Rytm 3 + 3 + 2":
      for (let i = 0; i < 4; i++) {
        const t = i * 0.6;
        note(-19, t, 0.11, 0.21, "pluck");
        if (label === "Synkopy") note(3, t + 0.3, 0.23);
        if (label === "Potrójny podział")
          [0, 3, 7].forEach((k, n) => note(k, t + n * 0.2, 0.14, 0.12));
        if (label === "Równy galop")
          [0, 0.3, 0.45].forEach((d) => note(0, t + d, d ? 0.09 : 0.21, 0.13));
        if (label === "Rytm 3 + 3 + 2")
          for (let j = 0; j < 2; j++) {
            const strong = [0, 3, 6].includes(i * 2 + j);
            note(strong ? 7 : 0, t + j * 0.3, 0.16, strong ? 0.2 : 0.06);
          }
      }
      break;
    case "Narastanie":
    case "Stopniowo ciszej":
      phrase.forEach((k, i) =>
        note(
          k,
          i * 0.4,
          0.39,
          0.025 + 0.04 * (label === "Narastanie" ? i : 5 - i),
        ),
      );
      break;
    case "Uparty motyw":
      seq([0, 3, 7, 0, 3, 7, 0, 3, 7], 0.28, 0.21);
      break;
    case "Małe kroki":
      seq([0, 2, 3, 5, 3, 2], 0.4, 0.32);
      break;
    case "Duże skoki":
      seq([0, 12, 3, 10, 0, 7], 0.4, 0.32);
      break;
  }
  return buffer;
}

export function lessonPlayer() {
  let context, current;
  function stop() {
    if (!current) return;
    const { button, source } = current;
    current = null;
    source.stop();
    button.textContent = "▶";
    button.removeAttribute("data-playing");
  }
  function toggle(label, button) {
    const same = current?.button === button;
    stop();
    if (same) return;
    context ??= new AudioContext();
    if (context.state === "suspended") context.resume();
    const source = context.createBufferSource();
    source.buffer = sketch(context, label);
    source.connect(context.destination);
    source.onended = () => {
      if (current?.source === source) stop();
    };
    current = { source, button };
    button.textContent = "■";
    button.dataset.playing = "true";
    source.start();
  }
  return {
    toggle,
    stop,
    close() {
      stop();
      context?.close();
    },
  };
}
