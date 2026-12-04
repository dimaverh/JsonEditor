import "vanilla-jsoneditor/themes/jse-theme-dark.css";
import "./style.css";
import { createJSONEditor, expandAll } from "vanilla-jsoneditor";
import { computeDiff } from "./diff.js";
import { openJson, saveJson, saveJsonAs } from "./files.js";
import { translateMenu } from "./i18n.js";
import { Store } from "@tauri-apps/plugin-store";

const $ = (id) => document.getElementById(id);

let compareEnabled = false;
let diff = null;

const editors = {};

function contentToText(content) {
  if (content.text !== undefined) return content.text;
  return JSON.stringify(content.json, null, 2);
}

function contentToJson(content) {
  if (content.json !== undefined) return content.json;
  return JSON.parse(content.text);
}

function renderMenu(side) {
  return (items) => translateMenu(items);
}

function renderContextMenu(items) {
  return translateMenu(items);
}

function createEditor(side, target, initialJson, store) {
  return createJSONEditor({
    target,
    props: {
      content:
        typeof initialJson === "string"
          ? { text: initialJson }
          : { json: initialJson },
      mode: "tree",
      onChange: (updatedContent) => {
        let savedContent;

        if (updatedContent?.json !== undefined) {
          savedContent = updatedContent.json;
        } else if (updatedContent?.text !== undefined) {
          try {
            savedContent = JSON.parse(updatedContent.text);
          } catch {
            savedContent = updatedContent.text;
          }
        } else {
          savedContent = null;
        }

        store.set(
          side === "left" ? "leftJson" : "rightJson",
          savedContent
        );

        refreshDiff();
      },
      onRenderMenu: renderMenu(side),
      onRenderContextMenu: renderContextMenu,
      onClassName: () => undefined
    }
  });
}


async function initEditors() {
  const store = await Store.load("editor-state.json", {
    autoSave: 500
  });

  const savedLeft = await store.get("leftJson");
  const savedRight = await store.get("rightJson");

  const leftJson = savedLeft ?? {
    name: "JSON A",
    items: [1, 2, 3],
    nested: { a: 1, b: 2 }
  };

  const rightJson = savedRight ?? {
    name: "JSON B",
    items: [1, 2, 4],
    nested: { a: 1, c: 3 }
  };

  editors.left = createEditor(
    "left",
    $("editor-left"),
    leftJson,
    store
  );

  editors.right = createEditor(
    "right",
    $("editor-right"),
    rightJson,
    store
  );

  refreshDiff();
}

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

    editors.left.updateProps({
      onClassName: (path) => diff.leftClass(path)
    });

    editors.right.updateProps({
      onClassName: (path) => diff.rightClass(path)
    });
  } catch (error) {
    $("diff-status").textContent = "Ошибка сравнения";
  }
}

function clearDiff() {
  diff = null;

  $("diff-status").textContent = "";

  editors.left.updateProps({
    onClassName: () => undefined
  });

  editors.right.updateProps({
    onClassName: () => undefined
  });
}

function addTopBarButtons() {
  const leftBar = $("left-actions");
  const rightBar = $("right-actions");

  if (!leftBar || !rightBar) return;

  const makeButton = (text, title, onClick) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "top-action-btn";
    button.textContent = text;
    button.title = title;
    button.addEventListener("click", onClick);
    return button;
  };

  leftBar.append(
    makeButton("Открыть", "Открыть файл", async () => {
      const file = await openJson("left");

      if (!file) return;

      editors.left.set({ text: file.content });
      refreshDiff();
    }),
    makeButton("Сохранить", "Сохранить файл", async () => {
      await saveJson("left", contentToText(editors.left.get()));
    }),
    makeButton("Как…", "Сохранить как новый файл", async () => {
      await saveJsonAs("left", contentToText(editors.left.get()));
    })
  );

  rightBar.append(
    makeButton("Открыть", "Открыть файл", async () => {
      const file = await openJson("right");

      if (!file) return;

      editors.right.set({ text: file.content });
      refreshDiff();
    }),
    makeButton("Сохранить", "Сохранить файл", async () => {
      await saveJson("right", contentToText(editors.right.get()));
    }),
    makeButton("Как…", "Сохранить как новый файл", async () => {
      await saveJsonAs("right", contentToText(editors.right.get()));
    })
  );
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

$("transform-left").addEventListener("click", () => {
  editors.left.transform();
});

$("transform-right").addEventListener("click", () => {
  editors.right.transform();
});

initEditors();
addTopBarButtons();
