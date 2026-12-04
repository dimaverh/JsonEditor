import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

const paths = { left: null, right: null };

export async function openJson(side) {
  const path = await open({
    multiple: false,
    filters: [{ name: "JSON", extensions: ["json", "jsonc"] }]
  });

  if (!path) return null;

  paths[side] = path;
  return { name: fileName(path), content: await readTextFile(path) };
}

export async function saveJson(side, text) {
  if (!paths[side]) return saveJsonAs(side, text);
  await writeTextFile(paths[side], text);
  return true;
}

export async function saveJsonAs(side, text) {
  const path = await save({
    defaultPath: side === "left" ? "json-a.json" : "json-b.json",
    filters: [{ name: "JSON", extensions: ["json"] }]
  });

  if (!path) return false;

  await writeTextFile(path, text);
  paths[side] = path;
  return true;
}

function fileName(path) {
  return path.split(/[\\/]/).pop();
}
