import { invoke } from "@tauri-apps/api/core";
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
function setEditorMode(editor, mode) {
  if (!editor) return;

  try {
    editor.updateProps({
      mode
    });
  } catch (error) {
    console.warn("Не удалось изменить режим редактора:", error);
  }
}
function getEditorContainer(side) {
  return document.getElementById(`editor-${side}`);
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

function getActiveEditor() {
  return editors.left ?? editors.right;
}

function applyToActiveEditor(transform, options = {}) {
  const side = getActiveEditorSide();
  const editor = getActiveEditor();

  if (!editor || !side) return;

  const outputMode = options.outputMode || "tree";

  try {
    const content = editor.get();
    const text = contentToText(content);
    const currentMode = editor.props?.mode || "tree";

    pushTransformHistory(side, {
      text,
      mode: currentMode
    });

    const result = transform(text);

    recreateEditor(side, result, outputMode);
    refreshDiff();
  } catch (error) {
    console.error(error);
    alert(
      "Ошибка преобразования:\n" +
      (error.message || "Неизвестная ошибка")
    );
  }
}


function getActiveEditorSide() {
  return "left";
}




function urlEncode(text) {
  return encodeURIComponent(text);
}

function urlDecode(text) {
  return decodeURIComponent(text);
}

function base64Encode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
}

function base64Decode(base64) {
  const binary = atob(base64.trim());
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

  return new TextDecoder().decode(bytes);
}

function jsonToQueryString(text) {
  const data = JSON.parse(text);

  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    throw new Error("Нужен JSON-объект, например {\"page\": 1}");
  }

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(data)) {
    let stringValue;

    if (value === null) {
      stringValue = "";
    } else if (typeof value === "object") {
      stringValue = JSON.stringify(value);
    } else {
      stringValue = String(value);
    }

    params.append(key, stringValue);
  }

  return params.toString();
}


function tryParseJsonValue(value) {
  const trimmed = value.trim();

  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }

  return value;
}

function queryStringToJson(text) {
  const query = text.trim().replace(/^\?/, "");
  const params = new URLSearchParams(query);
  const result = {};

  for (const [key, value] of params.entries()) {
    result[key] = tryParseJsonValue(value);
  }

  return JSON.stringify(result, null, 2);
}

function phpSerializeValue(value) {
  if (value === null) {
    return "N;";
  }

  if (typeof value === "boolean") {
    return value ? "b:1;" : "b:0;";
  }

  if (typeof value === "number") {
    return Number.isInteger(value)
      ? `i:${value};`
      : `d:${value};`;
  }

  if (typeof value === "string") {
    const bytes = new TextEncoder().encode(value).length;
    return `s:${bytes}:"${value}";`;
  }

  if (Array.isArray(value)) {
    let result = `a:${value.length}:{`;

    value.forEach((item, index) => {
      result += phpSerializeValue(index);
      result += phpSerializeValue(item);
    });

    return result + "}";
  }

  if (typeof value === "object") {
    const entries = Object.entries(value);
    let result = `O:8:"stdClass":${entries.length}:{`;

    entries.forEach(([key, item]) => {
      result += phpSerializeValue(String(key));
      result += phpSerializeValue(item);
    });

    return result + "}";
  }

  throw new Error("Неподдерживаемый тип значения");
}

function jsonToPhpSerialized(text) {
  const data = JSON.parse(text);
  return phpSerializeValue(data);
}

function createPhpParser(input) {
  const bytes = new TextEncoder().encode(input);
  let position = 0;
  const decoder = new TextDecoder("utf-8");

  function read(length) {
    if (position + length > bytes.length) {
      throw new Error("Некорректный PHP serialized формат");
    }

    const value = bytes.slice(position, position + length);
    position += length;
    return value;
  }

  function readUntil(separator) {
    const start = position;
    let end = -1;

    for (let index = position; index < bytes.length; index += 1) {
      if (bytes[index] === separator) {
        end = index;
        break;
      }
    }

    if (end === -1) {
      throw new Error("Некорректный PHP serialized формат");
    }

    const value = bytes.slice(start, end);
    position = end + 1;
    return value;
  }

  function expect(byte) {
    if (position >= bytes.length || bytes[position] !== byte) {
      throw new Error("Некорректный PHP serialized формат");
    }

    position += 1;
  }

  function readNumber() {
    const value = readUntil(58); // ":"
    return Number(decoder.decode(value));
  }

  function parseValue() {
    const type = decoder.decode(read(1));

    if (type === "N") {
      expect(59); // ";"
      return null;
    }

    if (type === "b") {
      expect(58); // ":"
      const value = decoder.decode(readUntil(59)); // ";"
      return value === "1";
    }

    if (type === "i") {
      expect(58); // ":"
      const value = decoder.decode(readUntil(59)); // ";"
      return Number(value);
    }

    if (type === "d") {
      expect(58); // ":"
      const value = decoder.decode(readUntil(59)); // ";"
      return Number(value);
    }

    if (type === "s") {
      expect(58); // ":"
      const length = readNumber();
      expect(34); // "\""
      const value = read(length);
      expect(34); // "\""
      expect(59); // ";"
      return decoder.decode(value);
    }

    if (type === "a") {
      expect(58); // ":"
      const count = readNumber();
      expect(123); // "{"

      const result = [];

      for (let index = 0; index < count; index += 1) {
        const key = parseValue();
        const item = parseValue();
        result[key] = item;
      }

      expect(125); // "}"
      return result;
    }

    if (type === "O") {
      expect(58); // ":"
      const classNameLength = readNumber();
      expect(34); // "\""
      read(classNameLength);
      expect(34); // "\""
      expect(58); // ":"
      const count = readNumber();
      expect(123); // "{"

      const result = {};

      for (let index = 0; index < count; index += 1) {
        const key = parseValue();
        const item = parseValue();
        result[key] = item;
      }

      expect(125); // "}"
      return result;
    }

    throw new Error(`Неподдерживаемый PHP тип: ${type}`);
  }

  return {
    parse() {
      const value = parseValue();

      if (position !== bytes.length) {
        throw new Error("Некорректный PHP serialized формат");
      }

      return value;
    }
  };
}

function phpSerializedToJson(text) {
  const parser = createPhpParser(text.trim());
  const result = parser.parse();

  return JSON.stringify(result, null, 2);
}

function escapeShellSingleQuotes(value) {
  return String(value).replace(/'/g, "'\\''");
}

function jsonToCurl(text) {
  const request = JSON.parse(text);

  const method = request.method || "GET";
  const url = request.url;

  if (!url) {
    throw new Error("В JSON должно быть поле url");
  }

  const headers = request.headers || {};
  const query = request.query || {};
  const body = request.body;

  const urlObject = new URL(url);

  Object.entries(query).forEach(([key, value]) => {
    urlObject.searchParams.set(key, String(value));
  });

  const parts = [];
  parts.push(`curl -X ${method.toUpperCase()}`);
  parts.push(`'${escapeShellSingleQuotes(urlObject.toString())}'`);

  Object.entries(headers).forEach(([key, value]) => {
    parts.push(`-H '${escapeShellSingleQuotes(`${key}: ${value}`)}'`);
  });

  if (body !== undefined && body !== null) {
    const bodyText =
      typeof body === "string"
        ? body
        : JSON.stringify(body);

    parts.push(`--data-raw '${escapeShellSingleQuotes(bodyText)}'`);
  }

  return parts.join(" \\\n  ");
}
function createPostmanHeader(key, value) {
  return {
    key,
    value
  };
}

function jsonToPostman(text) {
  const request = JSON.parse(text);

  if (!request.url) {
    throw new Error("В JSON должно быть поле url");
  }

  const method = (request.method || "GET").toUpperCase();
  const urlObject = new URL(request.url);

  const query = Object.entries(request.query || {}).map(([key, value]) => ({
    key,
    value: String(value)
  }));

  const headers = Object.entries(request.headers || {}).map(([key, value]) =>
    createPostmanHeader(key, String(value))
  );

  const url = {
    raw: urlObject.toString(),
    protocol: urlObject.protocol.replace(":", ""),
    host: urlObject.hostname.split("."),
    path: urlObject.pathname
      .split("/")
      .filter(Boolean),
    query
  };

  const body = {};

  if (request.body !== undefined && request.body !== null) {
    body.mode = "raw";
    body.raw =
      typeof request.body === "string"
        ? request.body
        : JSON.stringify(request.body, null, 2);

    body.options = {
      raw: {
        language: "json"
      }
    };
  }

  const postmanRequest = {
    method,
    header: headers,
    url
  };

  if (Object.keys(body).length > 0) {
    postmanRequest.body = body;
  }

  const collection = {
    info: {
      name: request.name || "JSON Editor Request",
      _postman_id: crypto.randomUUID(),
      description: "Создано в JSON Editor",
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
    },
    item: [
      {
        name: request.name || "Request",
        request: postmanRequest
      }
    ]
  };

  return JSON.stringify(collection, null, 2);
}
function jsonToPostmanForm(text) {
  const request = JSON.parse(text);

  if (!request.url) {
    throw new Error("В JSON должно быть поле url");
  }

  if (!Array.isArray(request.formData)) {
    throw new Error("В JSON должно быть поле formData как массив");
  }

  const method = (request.method || "POST").toUpperCase();
  const urlObject = new URL(request.url);

  const headers = Object.entries(request.headers || {}).map(
    ([key, value]) => ({
      key,
      value: String(value)
    })
  );

  const formData = request.formData.map((field) => {
    const item = {
      key: field.key,
      type: field.type || "text"
    };

    if (item.type === "file") {
      item.src = field.src || [];
    } else {
      item.value = String(field.value ?? "");
    }

    return item;
  });

  const collection = {
    info: {
      name: request.name || "JSON Editor Form Request",
      _postman_id: "json-editor-" + Date.now(),
      description: "Создано в JSON Editor",
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
    },
    item: [
      {
        name: request.name || "Form Request",
        request: {
          method,
          header: headers,
          url: {
            raw: urlObject.toString(),
            protocol: urlObject.protocol.replace(":", ""),
            host: urlObject.hostname.split("."),
            path: urlObject.pathname.split("/").filter(Boolean)
          },
          body: {
            mode: "formdata",
            formdata: formData
          }
        }
      }
    ]
  };

  return JSON.stringify(collection, null, 2);
}
function toPascalCase(value) {
  return String(value)
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .split(/\s+/)
        .map((part) =>
          part.charAt(0).toUpperCase() + part.slice(1)
        )
        .join("")
    )
    .join("");
}

function getGoType(value, typeName) {
  if (value === null) {
    return "any";
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "[]any";
    }

    return `[]${getGoType(value[0], typeName)}`;
  }

  if (typeof value === "object") {
    return typeName;
  }

  if (typeof value === "boolean") {
    return "bool";
  }

  if (typeof value === "number") {
    return Number.isInteger(value) ? "int" : "float64";
  }

  return "string";
}

function generateGoStructs(value, rootName = "Root") {
  const structs = new Map();

  function registerStruct(name, fields) {
    if (!structs.has(name)) {
      structs.set(name, fields);
      return;
    }

    const existing = structs.get(name);
    const merged = new Map(existing.map((field) => [field.jsonKey, field]));

    fields.forEach((field) => {
      if (!merged.has(field.jsonKey)) {
        merged.set(field.jsonKey, field);
      }
    });

    structs.set(name, Array.from(merged.values()));
  }

  function createStructName(parentName, key) {
    const fieldName = toPascalCase(key) || "Value";
    return `${parentName}${fieldName}`;
  }

  function generate(data, name) {
    const fields = [];

    Object.entries(data).forEach(([key, item]) => {
      const fieldName = toPascalCase(key) || "Field";
      let itemType;

      if (item === null) {
        itemType = "any";
      } else if (Array.isArray(item)) {
        const itemTypeName = `${name}${fieldName}Item`;

        if (item.length === 0) {
          itemType = "[]any";
        } else {
          const first = item[0];

          if (typeof first === "object" && first !== null && !Array.isArray(first)) {
            generate(first, itemTypeName);

            item.forEach((arrayItem) => {
              if (
                typeof arrayItem === "object" &&
                arrayItem !== null &&
                !Array.isArray(arrayItem)
              ) {
                generate(arrayItem, itemTypeName);
              }
            });

            itemType = `[]${itemTypeName}`;
          } else {
            itemType = `[]${getGoType(first, itemTypeName)}`;
          }
        }
      } else if (typeof item === "object") {
        const nestedName = createStructName(name, key);
        generate(item, nestedName);
        itemType = nestedName;
      } else {
        itemType = getGoType(item, `${name}${fieldName}`);
      }

      fields.push({
        name: fieldName,
        type: itemType,
        jsonKey: key
      });
    });

    registerStruct(name, fields);
  }

  if (Array.isArray(value)) {
    const itemTypeName = `${rootName}Item`;

    if (value.length === 0) {
      return `type ${rootName} []any`;
    }

    value.forEach((item) => {
      if (typeof item === "object" && item !== null && !Array.isArray(item)) {
        generate(item, itemTypeName);
      }
    });

    const result = [`type ${rootName} []${itemTypeName}`];

    structs.forEach((fields, name) => {
      const lines = fields.map(
        (field) =>
          `\t${field.name} ${field.type} \`json:"${field.jsonKey}"\``
      );

      result.push(`type ${name} struct {\n${lines.join("\n")}\n}`);
    });

    return result.join("\n\n");
  }

  if (typeof value !== "object" || value === null) {
    return `type ${rootName} any`;
  }

  generate(value, rootName);

  const result = [];

  structs.forEach((fields, name) => {
    const lines = fields.map(
      (field) =>
        `\t${field.name} ${field.type} \`json:"${field.jsonKey}"\``
    );

    result.push(`type ${name} struct {\n${lines.join("\n")}\n}`);
  });

  return result.join("\n\n");
}

function jsonToGo(text) {
  const data = JSON.parse(text);
  return generateGoStructs(data, "Root");
}

function recreateEditor(side, text, mode = "text") {
  const container = getEditorContainer(side);

  if (!container) {
    throw new Error(
      `Не найден контейнер редактора для стороны: ${side}`
    );
  }

  if (editors[side]) {
    try {
      editors[side].destroy();
    } catch (error) {
      console.warn("Не удалось уничтожить редактор:", error);
    }
  }

  editors[side] = createJSONEditor({
    target: container,
    props: {
      mode,
      content: {
        text
      },
      onChange: (updatedContent) => {
        if (editors[side]) {
          editors[side].content = updatedContent;
        }

        refreshDiff();
      }
    }
  });
}
const transformHistory = {};
const maxHistoryItems = 20;

function pushTransformHistory(side, state) {
  if (!transformHistory[side]) {
    transformHistory[side] = [];
  }

  transformHistory[side].push(state);

  if (transformHistory[side].length > maxHistoryItems) {
    transformHistory[side].shift();
  }
}

function canUndoTransform(side) {
  return Boolean(
    transformHistory[side] &&
    transformHistory[side].length > 0
  );
}

function undoTransform() {
  const side = getActiveEditorSide();
  const history = transformHistory[side];

  if (!history || history.length === 0) {
    alert("Нет преобразований для отмены");
    return;
  }

  const previousState = history.pop();

  recreateEditor(side, previousState.text, previousState.mode);
  refreshDiff();
}

let lastRegexMatches = [];

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getRegexFlags() {
  const flags = Array.from(document.querySelectorAll(".regex-flag"))
    .filter((input) => input.checked)
    .map((input) => input.value)
    .join("");

  return "g" + flags;
}

function runRegexTest() {
  const pattern = $("regex-pattern").value;
  const text = $("regex-text").value;
  const replacement = $("regex-replace").value;
  const status = $("regex-status");

  const highlight = $("regex-highlight");
  const matchesBox = $("regex-matches");
  const replacedBox = $("regex-replaced");

  lastRegexMatches = [];
  highlight.innerHTML = "";
  matchesBox.textContent = "";
  replacedBox.textContent = "";
  status.className = "regex-status";

  if (!pattern) {
    status.textContent = "";
    return;
  }

  let regex;

  try {
    regex = new RegExp(pattern, getRegexFlags());
  } catch (error) {
    status.textContent = error.message;
    status.classList.add("error");
    return;
  }

  const maxMatches = 1000;
  const matches = [];

  for (const match of text.matchAll(regex)) {
    matches.push(match);

    if (matches.length >= maxMatches) break;
  }

  status.textContent = matches.length >= maxMatches
    ? `Найдено ${maxMatches}+ совпадений (показаны первые ${maxMatches})`
    : `Совпадений: ${matches.length}`;
  status.classList.add("ok");

  let html = "";
  let cursor = 0;

  matches.forEach((match) => {
    const start = match.index;
    const end = start + match[0].length;

    html += escapeHtml(text.slice(cursor, start));
    html += `<mark>${escapeHtml(text.slice(start, end))}</mark>`;
    cursor = end;
  });

  html += escapeHtml(text.slice(cursor));
  highlight.innerHTML = html;

  lastRegexMatches = matches.map((match) => ({
    match: match[0],
    index: match.index,
    groups: match.slice(1),
    namedGroups: match.groups ? { ...match.groups } : {}
  }));

  matchesBox.textContent = lastRegexMatches
    .map((item, number) => {
      const groups = item.groups.length
        ? "\n    группы: " + JSON.stringify(item.groups)
        : "";
      const named = Object.keys(item.namedGroups).length
        ? "\n    именованные: " + JSON.stringify(item.namedGroups)
        : "";

      return `#${number + 1} [${item.index}] ${JSON.stringify(item.match)}${groups}${named}`;
    })
    .join("\n");

  if (replacement) {
    try {
      replacedBox.textContent = text.replace(regex, replacement);
    } catch (error) {
      replacedBox.textContent = error.message;
    }
  }
}

function openRegexTester() {
  $("regex-modal").classList.remove("hidden");
  $("regex-pattern").focus();
}

function closeRegexTester() {
  $("regex-modal").classList.add("hidden");
}

$("open-regex").addEventListener("click", openRegexTester);
$("regex-close").addEventListener("click", closeRegexTester);

$("regex-modal").addEventListener("click", (event) => {
  if (event.target === $("regex-modal")) {
    closeRegexTester();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeRegexTester();
  }
});

["regex-pattern", "regex-text", "regex-replace"].forEach((id) => {
  $(id).addEventListener("input", runRegexTest);
});

document.querySelectorAll(".regex-flag").forEach((input) => {
  input.addEventListener("change", runRegexTest);
});

$("regex-load").addEventListener("click", () => {
  const editor = getActiveEditor();

  if (!editor) return;

  $("regex-text").value = contentToText(editor.get());
  runRegexTest();
});

$("regex-to-json").addEventListener("click", () => {
  if (lastRegexMatches.length === 0) {
    alert("Нет совпадений");
    return;
  }

  const side = getActiveEditorSide();
  const editor = getActiveEditor();

  if (editor) {
    pushTransformHistory(side, {
      text: contentToText(editor.get()),
      mode: editor.props?.mode || "tree"
    });
  }

  recreateEditor(side, JSON.stringify(lastRegexMatches, null, 2), "tree");
  refreshDiff();
  closeRegexTester();
});
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (list) => list[rnd(list.length)];
const randInt = (min, max) => min + rnd(max - min + 1);

const MALE_FIRST = ["Алексей", "Иван", "Дмитрий", "Сергей", "Андрей", "Михаил", "Николай", "Павел", "Артём", "Максим"];
const FEMALE_FIRST = ["Мария", "Анна", "Елена", "Ольга", "Наталья", "Татьяна", "Екатерина", "Ирина", "Софья", "Виктория"];
const SURNAMES = ["Смирнов", "Иванов", "Кузнецов", "Попов", "Соколов", "Лебедев", "Козлов", "Новиков", "Морозов", "Петров", "Волков", "Соловьёв", "Васильев", "Зайцев", "Мельников", "Белоусов"];
const CITIES = ["Екатеринбург", "Москва", "Казань", "Новосибирск", "Пермь", "Тюмень", "Самара", "Омск"];
const STREETS = ["ул. Ленина", "пр. Мира", "ул. Малышева", "ул. Гагарина", "ул. Советская", "пр. Победы"];
const WORDS = ["новый", "срочно", "проверено", "акция", "оптом", "подарок", "хит", "резерв"];

const TRANSLIT = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
};

function translit(value) {
  return value
    .toLowerCase()
    .split("")
    .map((char) => TRANSLIT[char] ?? char)
    .join("");
}

function randomPerson() {
  const female = Math.random() < 0.5;
  const first = pick(female ? FEMALE_FIRST : MALE_FIRST);
  let last = pick(SURNAMES);

  if (female) {
    last = last.endsWith("ский") ? last.slice(0, -2) + "ая" : last + "а";
  }

  return { first, last };
}

function randomEmail() {
  const person = randomPerson();
  return `${translit(person.first)}.${translit(person.last)}${randInt(1, 99)}@example.ru`;
}

function randomPhone(sample) {
  const digits = Array.from({ length: 9 }, () => rnd(10)).join("");

  if (/\(/.test(sample)) {
    return `+7 (9${digits.slice(0, 2)}) ${digits.slice(2, 5)}-${digits.slice(5, 7)}-${digits.slice(7, 9)}`;
  }

  return `+79${digits}`;
}

function heuristicString(key, sample) {
  const k = key.toLowerCase().replace(/[^a-zа-я0-9]/g, "");

  if (k.includes("email") || k === "mail") return randomEmail();
  if (/phone|tel|mobile/.test(k)) return randomPhone(sample);

  if (k === "fullname" || k === "fio" || k.endsWith("fullname") || k === "customername") {
    const person = randomPerson();
    return `${person.first} ${person.last}`;
  }

  if (/^(first|given)name$/.test(k)) return randomPerson().first;
  if (/^(last|sur|family)name$/.test(k)) return randomPerson().last;
  if (k === "city") return pick(CITIES);
  if (k === "country") return "Россия";
  if (/^(postal|post|zip)(code)?$/.test(k)) return String(randInt(100000, 999999));
  if (k === "street" || k === "address") return `${pick(STREETS)}, ${randInt(1, 120)}`;

  return undefined;
}

function mimicDate(sample) {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/.exec(sample);

  if (!match) return null;

  const shifted = new Date(Date.now() + (Math.random() * 2 - 1) * 180 * 86400000);
  const iso = shifted.toISOString();
  const datePart = iso.slice(0, 10);

  if (!match[4]) return datePart;

  return `${datePart}T${iso.slice(11, 19)}${match[7] || ""}${match[8] || ""}`;
}

function mimicCode(sample) {
  return sample.replace(/\d+/g, (run) =>
    /^(19|20)\d{2}$/.test(run)
      ? run
      : run.replace(/\d/g, () => String(rnd(10)))
  );
}

function genString(sample, key, path, pools) {
  const fromKey = heuristicString(key, sample);
  if (fromKey !== undefined) return fromKey;

  const date = mimicDate(sample);
  if (date) return date;

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(sample)) return crypto.randomUUID();

  if (/^\d{2}:\d{2}$/.test(sample)) {
    return `${String(rnd(24)).padStart(2, "0")}:${String(rnd(60)).padStart(2, "0")}`;
  }

  if (sample === "") return pick(WORDS);

  if (/\d/.test(sample) && !/\s/.test(sample) && sample.length <= 40) {
    return mimicCode(sample);
  }

  const pool = pools[path];

  if (pool && pool.size >= 2 && pool.size <= 12) {
    return pick([...pool]);
  }

  return sample;
}

function genNumber(sample, key) {
  const k = key.toLowerCase();

  if (/quantity|qty|count/.test(k)) return randInt(1, 5);
  if (/percent/.test(k)) return randInt(0, 30);
  if (sample === 0) return 0;

  const size = Math.abs(sample);
  const value = size * 0.5 + Math.random() * size;
  const result = Number.isInteger(sample)
    ? Math.round(value)
    : Math.round(value * 100) / 100;

  return sample < 0 ? -result : result;
}

function collectPools(value, path, pools) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectPools(item, `${path}[]`, pools));
  } else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) =>
      collectPools(item, `${path}.${key}`, pools)
    );
  } else if (typeof value === "string") {
    (pools[path] ??= new Set()).add(value);
  }
}

function genValue(sample, key, path, pools) {
  if (sample === null) return null;

  if (Array.isArray(sample)) {
    if (sample.length === 0) return [];

    const length = randInt(1, Math.max(2, sample.length));

    return Array.from({ length }, () =>
      genValue(pick(sample), key, `${path}[]`, pools)
    );
  }

  if (typeof sample === "object") {
    const result = {};

    Object.entries(sample).forEach(([name, item]) => {
      result[name] = genValue(item, name, `${path}.${name}`, pools);
    });

    return result;
  }

  if (typeof sample === "boolean") return Math.random() < 0.5;
  if (typeof sample === "number") return genNumber(sample, key);

  return genString(String(sample), key, path, pools);
}

function goTypeSample(type, structs, depth = 0) {
  if (depth > 8) return null;

  const t = type.replace(/^\*+/, "");

  if (t.startsWith("[]")) return [goTypeSample(t.slice(2), structs, depth + 1)];

  if (t.startsWith("map[")) {
    return { key: goTypeSample(t.slice(t.indexOf("]") + 1), structs, depth + 1) };
  }

  if (/^u?int\d*$/.test(t)) return 100;
  if (/^float(32|64)$/.test(t)) return 1500.5;
  if (t === "bool") return true;
  if (t === "string") return "";
  if (t === "time.Time") return "2026-01-01T12:00:00+05:00";

  if (structs[t]) {
    return Object.fromEntries(
      structs[t].map((field) => [
        field.name,
        goTypeSample(field.type, structs, depth + 1)
      ])
    );
  }

  return "";
}

function goStructsToSample(text) {
  const source = text
    .replace(/\/\/.*$/gm, "")
    .replace(/interface\{\}/g, "any");

  const structs = {};
  const order = [];

  for (const match of source.matchAll(/type\s+(\w+)\s+struct\s*\{([^}]*)\}/g)) {
    const fields = [];

    match[2].split("\n").forEach((line) => {
      const field = /^\s*(\w+)\s+([^\s`]+)\s*(?:`([^`]*)`)?/.exec(line);

      if (!field) return;

      let name = field[1];
      const tag = /json:"([^"]*)"/.exec(field[3] || "");

      if (tag) {
        const tagName = tag[1].split(",")[0];

        if (tagName === "-") return;
        if (tagName) name = tagName;
      }

      fields.push({ name, type: field[2] });
    });

    structs[match[1]] = fields;
    order.push(match[1]);
  }

  if (order.length === 0) {
    throw new Error("Не удалось разобрать Go struct");
  }

  const used = new Set();

  Object.values(structs).forEach((fields) =>
    fields.forEach((field) =>
      (field.type.match(/\w+/g) || []).forEach((word) => used.add(word))
    )
  );

  const root = order.find((name) => !used.has(name)) || order[0];

  return goTypeSample(root, structs);
}

function generateTestData(text, count) {
  const source = text.trim();
  const isGo = /\btype\s+\w+\s+struct\s*\{/.test(source);
  const sample = isGo ? goStructsToSample(source) : JSON.parse(source);

  if (Array.isArray(sample) && sample.length === 0) {
    throw new Error("Образец — пустой массив");
  }

  const pools = {};
  collectPools(sample, "", pools);

  const items = Array.from({ length: count }, () =>
    Array.isArray(sample)
      ? genValue(pick(sample), "", "[]", pools)
      : genValue(sample, "", "", pools)
  );

  return JSON.stringify(items, null, 2);
}
async function startMockServer() {
  const path = document.getElementById("mock-path").value.trim();
  const port = Number(document.getElementById("mock-port").value);
  const status = document.getElementById("mock-status");

  try {
    const json = contentToText(getActiveEditor().get());

    const url = await invoke("start_mock_server", {
      port,
      path,
      json
    });

    status.textContent = `Running: ${url}`;
  } catch (error) {
    status.textContent = String(error);
  }
}


async function stopMockServer() {
  const status = document.getElementById("mock-status");

  try {
    await invoke("stop_mock_server");
    status.textContent = "Stopped";
  } catch (error) {
    status.textContent = String(error);
  }
}

document.getElementById("mock-start").addEventListener("click", startMockServer);
document.getElementById("mock-stop").addEventListener("click", stopMockServer);

function detectCsvDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || "";
  const counts = [
    [",", (firstLine.match(/,/g) || []).length],
    [";", (firstLine.match(/;/g) || []).length],
    ["\t", (firstLine.match(/\t/g) || []).length]
  ];

  counts.sort((a, b) => b[1] - a[1]);

  return counts[0][1] > 0 ? counts[0][0] : ",";
}

function parseCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }

      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char === "\r") {
      continue;
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((item) => item.some((cell) => cell.trim() !== ""));
}

function csvValueToJs(value) {
  const trimmed = value.trim();

  if (trimmed === "") return "";

  if (/^(true|false)$/i.test(trimmed)) {
    return trimmed.toLowerCase() === "true";
  }

  if (/^-?\d+$/.test(trimmed)) {
    return Number(trimmed);
  }

  if (/^-?\d+\.\d+$/.test(trimmed)) {
    return Number(trimmed);
  }

  return value;
}

function csvToJson(text) {
  const delimiter = detectCsvDelimiter(text);
  const rows = parseCsv(text, delimiter);

  if (rows.length < 2) {
    throw new Error("CSV должен содержать заголовок и хотя бы одну строку данных");
  }

  const headers = rows[0].map((header, index) => {
    const name = header.trim() || `column_${index + 1}`;
    return name;
  });

  const used = new Set();

  const uniqueHeaders = headers.map((name) => {
    let result = name;
    let counter = 2;

    while (used.has(result)) {
      result = `${name}_${counter}`;
      counter += 1;
    }

    used.add(result);
    return result;
  });

  return rows.slice(1).map((cells) => {
    const item = {};

    uniqueHeaders.forEach((header, index) => {
      item[header] = csvValueToJs(cells[index] ?? "");
    });

    return item;
  });
}
function flattenJsonObject(value, prefix = "", result = {}) {
  if (value === null || value === undefined) {
    result[prefix] = "";
    return result;
  }

  if (Array.isArray(value)) {
    result[prefix] = JSON.stringify(value);
    return result;
  }

  if (typeof value === "object") {
    const keys = Object.keys(value);

    if (keys.length === 0) {
      result[prefix] = "";
      return result;
    }

    keys.forEach((key) => {
      const path = prefix ? `${prefix}.${key}` : key;
      flattenJsonObject(value[key], path, result);
    });

    return result;
  }

  result[prefix] = value;
  return result;
}

function csvEscape(value) {
  const text = String(value ?? "");

  if (/[",\n\r;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function jsonToCsv(json) {
  if (json === null || typeof json !== "object" || Array.isArray(json) === false) {
    if (json !== null && typeof json === "object") {
      json = [json];
    } else {
      throw new Error("Для JSON → CSV нужен объект или массив объектов");
    }
  }

  if (json.length === 0) {
    return "";
  }

  const rows = json.map((item) => flattenJsonObject(item));
  const headers = [];

  rows.forEach((row) => {
    Object.keys(row).forEach((key) => {
      if (!headers.includes(key)) {
        headers.push(key);
      }
    });
  });

  const lines = [headers.map(csvEscape).join(",")];

  rows.forEach((row) => {
    lines.push(
      headers
        .map((header) => csvEscape(row[header] ?? ""))
        .join(",")
    );
  });

  return lines.join("\n");
}














$("url-encode").addEventListener("click", () => {
  applyToActiveEditor(urlEncode);
});

$("url-decode").addEventListener("click", () => {
  applyToActiveEditor(urlDecode);
});

$("base64-encode").addEventListener("click", () => {
  applyToActiveEditor(base64Encode);
});

$("base64-decode").addEventListener("click", () => {
  applyToActiveEditor(base64Decode);
});

$("json-to-query").addEventListener("click", () => {
  applyToActiveEditor(jsonToQueryString,{
    outputMode:"text"
  });
});

$("query-to-json").addEventListener("click", () => {
  applyToActiveEditor(queryStringToJson,{
    outputMode:"tree"
  });
});
$("json-to-php").addEventListener("click", () => {
  applyToActiveEditor(jsonToPhpSerialized, {
    outputMode: "text"
  });
});

$("php-to-json").addEventListener("click", () => {
  applyToActiveEditor(phpSerializedToJson, {
    outputMode: "tree"
  });
});
$("json-to-curl").addEventListener("click", () => {
  applyToActiveEditor(jsonToCurl, {
    outputMode: "text"
  });
});
$("json-to-postman").addEventListener("click", () => {
  applyToActiveEditor(jsonToPostman, {
    outputMode: "tree"
  });
});
$("json-to-postman-form").addEventListener("click", () => {
  applyToActiveEditor(jsonToPostmanForm, {
    outputMode: "tree"
  });
});
$("json-to-go").addEventListener("click", () => {
  applyToActiveEditor(jsonToGo, {
    outputMode: "text"
  });
});
[10, 100, 1000].forEach((count) => {
  $(`gen-${count}`).addEventListener("click", () => {
    applyToActiveEditor((text) => generateTestData(text, count), {
      outputMode: count >= 1000 ? "text" : "tree"
    });
  });
});

$("extra-tools-toggle").addEventListener("click", () => {
  const block = $("extra-tools");
  const content = $("extra-tools-content");

  block.classList.toggle("open");
  content.classList.toggle("hidden");
});
$("undo-transform").addEventListener("click", () => {
  undoTransform();
});
$("csv-to-json").addEventListener("click", () => {
  try {
    const text = contentToText(getActiveEditor().get());
    const result = csvToJson(text);

    getActiveEditor().set({ json: result });
  } catch (error) {
    alert(error.message);
  }
});
$("json-to-csv").addEventListener("click", () => {
  try {
    const content = getActiveEditor().get();
    let value;

    if (content && content.json !== undefined) {
      value = content.json;
    } else if (content && typeof content.text === "string") {
      value = JSON.parse(content.text);
    }

    if (value === undefined) {
      throw new Error("Не удалось получить JSON из редактора");
    }

    const csv = jsonToCsv(value);

    getActiveEditor().set({ text: csv });
  } catch (error) {
    console.error("JSON → CSV error:", error);
    alert(error.message);
  }
});








initEditors();
addTopBarButtons();
