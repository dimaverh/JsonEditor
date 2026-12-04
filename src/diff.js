export function computeDiff(left, right) {
  const leftMap = new Map();
  const rightMap = new Map();
  const stats = { added: 0, removed: 0, changed: 0 };

  const key = (path) => JSON.stringify(path);

  const markParents = (path) => {
    for (let i = 0; i < path.length; i++) {
      const k = key(path.slice(0, i));
      if (!leftMap.has(k)) leftMap.set(k, "diff-parent");
      if (!rightMap.has(k)) rightMap.set(k, "diff-parent");
    }
  };

  const isContainer = (v) => v !== null && typeof v === "object";

  const walk = (a, b, path) => {
    if (JSON.stringify(a) === JSON.stringify(b)) return;

    if (isContainer(a) && isContainer(b) && Array.isArray(a) === Array.isArray(b)) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);

      for (const k of keys) {
        const child = [...path, k];

        if (!(k in a)) {
          markParents(child);
          rightMap.set(key(child), "diff-added");
          stats.added++;
        } else if (!(k in b)) {
          markParents(child);
          leftMap.set(key(child), "diff-removed");
          stats.removed++;
        } else {
          walk(a[k], b[k], child);
        }
      }

      return;
    }

    markParents(path);
    leftMap.set(key(path), "diff-changed");
    rightMap.set(key(path), "diff-changed");
    stats.changed++;
  };

  walk(left, right, []);

  return {
    stats,
    leftClass: (path) => leftMap.get(key(path)),
    rightClass: (path) => rightMap.get(key(path))
  };
}
