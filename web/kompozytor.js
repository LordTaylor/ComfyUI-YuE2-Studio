import { chooseSounds } from "./music.mjs?v=2";
import { app } from "../../scripts/app.js";

app.registerExtension({
  name: "pl.yue2.studio",
  nodeCreated(node) {
    if (node.comfyClass !== "PLKompozytorYuE2") return;
    const action = (name, callback) =>
      node.addWidget("button", name, null, callback, { serialize: false });
    action("▦   Wybierz brzmienie", () => {
      const field = node.widgets.find((w) => w.name === "opis");
      chooseSounds(field.value, (value) => {
        field.value = value;
        field.callback?.(value);
        node.graph?.change();
        node.setDirtyCanvas(true);
      });
    });
    action("♫   Nowa melodia", () => {
      const field = node.widgets.find((w) => w.name === "melodia");
      field.value = crypto.getRandomValues(new Uint32Array(1))[0] % 2147483648;
      field.callback?.(field.value);
      node.setDirtyCanvas(true);
    });
    action("Otwórz studio ↗", () => {
      const url = new URL("studio.html?v=2", import.meta.url);
      const key =
        "yue2-" + crypto.getRandomValues(new Uint32Array(2)).join("-");
      const preset = Object.fromEntries(
        node.widgets
          .filter((w) => w.type !== "button")
          .map((w) => [w.name, w.value]),
      );
      try {
        localStorage.setItem(key, JSON.stringify(preset));
        url.hash = key;
      } catch {}
      window.open(url, "_blank", "noopener");
    });
  },
});
