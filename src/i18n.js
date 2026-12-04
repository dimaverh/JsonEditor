const PHRASES = [
  ["switch to text mode", "Перейти в текстовый режим"],
  ["switch to tree mode", "Перейти в режим дерева"],
  ["switch to table mode", "Перейти в режим таблицы"],
  ["format json", "Форматировать JSON"],
  ["compact json", "Сжать JSON"],
  ["repair json", "Исправить JSON"],
  ["undo", "Отменить"],
  ["redo", "Повторить"],
  ["sort", "Сортировать"],
  ["transform", "Преобразовать"],
  ["filter", "Фильтр"],
  ["search", "Поиск"],
  ["copy", "Копировать"],
  ["cut", "Вырезать"],
  ["paste", "Вставить"],
  ["duplicate", "Дублировать"],
  ["remove", "Удалить"],
  ["insert structure", "Вставить структуру"],
  ["expand all", "Развернуть всё"],
  ["collapse all", "Свернуть всё"],
  ["open", "Открыть"],
  ["save as", "Сохранить как"],
  ["save", "Сохранить"],
  ["extract", "Извлечь"],
  ["convert", "Преобразовать тип"]
];

const MODE_TEXT = { text: "Текст", tree: "Дерево", table: "Таблица" };

function tr(value, isModeLabel = false) {
  if (typeof value !== "string") return value;

  const key = value.trim().toLowerCase();
  if (isModeLabel && MODE_TEXT[key]) return MODE_TEXT[key];

  for (const [en, ru] of PHRASES) {
    if (key === en) return ru;
    if (key.startsWith(en)) return ru + value.slice(en.length);
  }

  return value;
}

function translateItem(item) {
  if (!item || typeof item !== "object") return item;

  const next = { ...item };

  if (next.type === "button" || next.type === "label") {
    next.text = tr(next.text, true);
    next.title = tr(next.title);
  }

  if (next.main) next.main = translateItem(next.main);
  if (Array.isArray(next.items)) next.items = next.items.map(translateItem);

  return next;
}

export function translateMenu(items) {
  return items.map(translateItem);
}
