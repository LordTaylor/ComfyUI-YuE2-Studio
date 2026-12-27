import { api } from "../../scripts/api.js";
import { app } from "../../scripts/app.js";

// Undo/redo in ComfyUI recreates the iframe. Hand off the local timeline
// only to the same node in the same live graph, never to another workflow.
const pending = new WeakMap();
function reconnectTimeline(node, child) {
  const graph = node.graph;
  if (!graph) return;
  const id = node.id;
  const workflow = app.extensionManager?.workflow?.activeWorkflow;
  if (!pending.has(graph)) pending.set(graph, new Map());
  const slots = pending.get(graph);
  const last = slots.get(id);
  if (last && last.workflow === workflow) {
    slots.delete(id);
    clearTimeout(last.timeout);
    child.restoreTimeline(last.timeline);
  }
  child.addEventListener(
    "pagehide",
    () => {
      const timeline = child.takeTimeline();
      if (!timeline.tracks.length) return;
      const slot = { timeline, workflow };
      slots.set(id, slot);
      // If the user removed the node there will be no replacement.
      slot.timeout = setTimeout(() => {
        if (slots.get(id) === slot) slots.delete(id);
      }, 15000);
    },
    { once: true },
  );
}

// Store a small JSON string in the workflow. The audio files and timeline
// stay in a separate project file, never in the prompt metadata.
function studioWidget(node, name) {
  const flash = node.comfyClass === "PLStudioACEFlash";
  const box = document.createElement("div");
  box.style.cssText =
    "width:100%;height:100%;overflow:hidden;border-radius:10px;background:#101318";
  const frame = document.createElement("iframe");
  frame.title = flash ? "ACE Music Studio" : "YuE2 Studio";
  frame.style.cssText = "display:block;width:100%;height:100%;border:0";
  let value = "{}";
  const widget = node.addDOMWidget(
    name,
    flash ? "ACE_FLASH_PROJECT" : "YUE2_PROJECT",
    box,
    {
      hideOnZoom: false,
      getValue: () => value,
      setValue(next) {
        if (typeof next !== "string" || next === value) return;
        value = next;
        frame.contentWindow?.loadComposition?.(value);
      },
    },
  );
  // File type belongs to the output node, never to the synthesis cache key.
  widget.serializeValue = () => {
    if (flash && frame.contentWindow?.flashPrompt)
      return frame.contentWindow.flashPrompt();
    const state = JSON.parse(value);
    delete state.exportFormat;
    return JSON.stringify(state);
  };
  node.studioFormat = () => {
    const format = JSON.parse(value).exportFormat;
    return ["wav", "flac", "mp3", "ogg", "opus"].includes(format)
      ? format
      : "wav";
  };
  widget.computeSize = () => [1100, flash ? 974 : 870];
  frame.addEventListener("studio-ready", () => {
    frame.contentWindow.loadComposition(value);
    reconnectTimeline(node, frame.contentWindow);
  });
  // Keep the prompt current on every keystroke. Record one ComfyUI undo
  // step per burst of typing, since undo rebuilds the entire iframe.
  let timer;
  function recordEdit() {
    clearTimeout(timer);
    timer = undefined;
    if (!node.graph || node.graph !== app.canvas?.graph) return;
    app.canvas.emitBeforeChange?.();
    app.canvas.emitAfterChange?.();
    node.graph.change();
  }
  frame.addEventListener("studio-blur", () => {
    if (timer !== undefined) recordEdit();
  });
  // Keep the original, possibly sparse, synthesis settings exactly as loaded.
  frame.addEventListener("studio-format", ({ detail }) => {
    value = JSON.stringify({ ...JSON.parse(value), exportFormat: detail });
    recordEdit();
  });
  frame.addEventListener("studio-edit", ({ detail }) => {
    if (value === detail) return;
    value = detail;
    clearTimeout(timer);
    if (frame.contentDocument?.activeElement?.matches("textarea, input"))
      timer = setTimeout(recordEdit, 450);
    else recordEdit();
  });
  // ComfyUI invalidates .js files, but browsers can retain old HTML and .mjs.
  const url = new URL("./studio.html?v=3&node=1", import.meta.url);
  if (flash) url.searchParams.set("model", "flash");
  frame.src = url.href;
  box.append(frame);
  return { widget };
}

// ComfyUI's built-in audio player only attaches to its own save nodes.
function audioPreview(node) {
  const box = document.createElement("div");
  box.style.cssText =
    "display:grid;align-content:center;gap:12px;padding:12px;color:#c5c6cf;min-width:0";
  const label = document.createElement("div");
  label.textContent = "Po Run odsłuchasz tu zapisane nagranie.";
  label.style.cssText = "font:13px system-ui;overflow-wrap:anywhere";
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", "Odsłuch zapisanego pliku");
  picker.style.cssText =
    "width:100%;min-width:0;background:#24242b;color:inherit;padding:5px";
  picker.hidden = true;
  const player = document.createElement("audio");
  player.style.width = "100%";
  player.controls = true;
  player.preload = "metadata";
  player.hidden = true;
  box.append(label, picker, player);
  const preview = node.addDOMWidget("preview", "STUDIO_AUDIO", box, {
    serialize: false,
  });
  preview.computeSize = () => [275, 125];
  const executed = node.onExecuted;
  node.onExecuted = function (result) {
    executed?.call(this, result);
    const files = result?.audio;
    if (!files?.length) return;
    label.hidden = files.length > 1;
    label.textContent = files[0].filename;
    picker.hidden = files.length === 1;
    picker.replaceChildren(...files.map((f) => new Option(f.filename)));
    picker.onchange = () => {
      const file = files[picker.selectedIndex];
      player.src = api.apiURL("/view?" + new URLSearchParams(file));
    };
    player.hidden = false;
    picker.onchange();
  };
}

app.registerExtension({
  name: "pl.yue2.studio.embedded",
  nodeCreated(node) {
    if (node.comfyClass === "PLZapisStudio") {
      audioPreview(node);
      const field = node.widgets.find((w) => w.name === "format");
      field.serializeValue = () => {
        if (field.value !== "Studio") return field.value;
        let source = node.getInputNode(0);
        const seen = new Set();
        while (source?.comfyClass === "PLMikserYuE2" && !seen.has(source)) {
          seen.add(source);
          source = source.getInputNode(0);
        }
        return source?.studioFormat?.() || "flac";
      };
    }
    if (node.comfyClass === "PLStudioACEFlash") node.setSize([1260, 1030]);
    if (node.comfyClass === "PLStudioYuE2") node.setSize([1210, 930]);
  },
  getCustomWidgets() {
    return { YUE2_PROJECT: studioWidget, ACE_FLASH_PROJECT: studioWidget };
  },
});
