import "vanilla-jsoneditor/themes/jse-theme-dark.css";
import "./style.css";
import { createJSONEditor, expandAll } from "vanilla-jsoneditor";
import { computeDiff } from "./diff.js";
import { openJson, saveJson, saveJsonAs } from "./files.js";
import { translateMenu } from "./i18n.js";

const $ = (id) => document.getElementById(id);

let compareEnabled = false;
let diff = null;

function contentToText(content) {
  if (content.text !== undefined) return content.text;
  return JSON.stringify(content.json, null, 2);
}

function contentToJson(content) {
  if (content.json !== undefined) return content.json;
  return JSON.parse(content.text);
}

function renderMenu(side) {
  return (items) => [
    {
      type: "button",
      text: "Открыть",
      title: "Открыть файл",
      onClick: async () => {
        const file = await openJson(side);
        if (!file) return;
        editors[side].set({ text: file.content });
        refreshDiff();
      }
    },
    {
      type: "button",
      text: "Сохранить",
      title: "Сохранить файл",
      onClick: async () => {
        await saveJson(side, contentToText(editors[side].get()));
      }
    },
    {
      type: "button",
      text: "Сохранить как",
      title: "Сохранить как новый файл",
      onClick: async () => {
        await saveJsonAs(side, contentToText(editors[side].get()));
      }
    },
    { type: "separator" },
    ...translateMenu(items)
  ];
}

function renderContextMenu(items) {
  return translateMenu(items);
}

function createEditor(side, target, initialJson) {
  return createJSONEditor({
    target,
    props: {
      content: { json: initialJson },
      mode: "tree",
      onChange: () => refreshDiff(),
      onRenderMenu: renderMenu(side),
      onRenderContextMenu: renderContextMenu,
      onClassName: () => undefined
    }
  });
}

const editors = {};
editors.left = createEditor("left", $("editor-left"), {
  name: "JSON A",
  items: [1, 2, 3],
  nested: { a: 1, b: 2 }
});
editors.right = createEditor("right", $("editor-right"), {
  name: "JSON B",
  items: [1, 2, 4],
  nested: { a: 1, c: 3 }
});

function refreshDiff() {
  if (!compareEnabled) return;

  try {
    const a = contentToJson(editors.left.get());
    const b = contentToJson(editors.right.get());
    diff = computeDiff(a, b);

    const { added, removed, changed } = diff.stats;
    $("diff-status").textContent =
      added + removed + changed === 0
        ? "Различий нет"
        : `+${added} / -${removed} / ~${changed}`;

    editors.left.updateProps({ onClassName: (path) => diff.leftClass(path) });
    editors.right.updateProps({ onClassName: (path) => diff.rightClass(path) });
  } catch (error) {
    $("diff-status").textContent = "Ошибка сравнения";
  }
}

function clearDiff() {
  diff = null;
  $("diff-status").textContent = "";
  editors.left.updateProps({ onClassName: () => undefined });
  editors.right.updateProps({ onClassName: () => undefined });
}

$("compare").addEventListener("change", (event) => {
  compareEnabled = event.target.checked;

  if (!compareEnabled) {
    clearDiff();
    return;
  }

  editors.left.updateProps({ mode: "tree" });
  editors.right.updateProps({ mode: "tree" });
  refreshDiff();
  editors.left.expand([], expandAll);
  editors.right.expand([], expandAll);
});

$("copy-to-right").addEventListener("click", () => {
  editors.right.set(editors.left.get());
  refreshDiff();
});

$("copy-to-left").addEventListener("click", () => {
  editors.left.set(editors.right.get());
  refreshDiff();
});

$("transform-left").addEventListener("click", () => editors.left.transform());
$("transform-right").addEventListener("click", () => editors.right.transform());
