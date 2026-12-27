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
  if (flash)
    widget.serializeValue = () => frame.contentWindow?.flashPrompt?.() ?? value;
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
  frame.addEventListener("studio-edit", ({ detail }) => {
    if (value === detail) return;
    value = detail;
    clearTimeout(timer);
    if (frame.contentDocument?.activeElement?.matches("textarea, input"))
      timer = setTimeout(recordEdit, 450);
    else recordEdit();
  });
  frame.src = new URL(
    flash ? "./studio.html?node=1&model=flash" : "./studio.html?node=1",
    import.meta.url,
  ).href;
  box.append(frame);
  return { widget };
}

app.registerExtension({
  name: "pl.yue2.studio.embedded",
  nodeCreated(node) {
    if (node.comfyClass === "PLStudioACEFlash") node.setSize([1260, 1030]);
    if (node.comfyClass === "PLStudioYuE2") node.setSize([1210, 930]);
  },
  getCustomWidgets() {
    return { YUE2_PROJECT: studioWidget, ACE_FLASH_PROJECT: studioWidget };
  },
});
