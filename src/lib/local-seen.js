// مشاهدة المحتوى على الجهاز نفسه: كل عنصر يُسجَّل في المتصفح، فلا يتكرر
// لنفس الجهاز غير لما المحتوى كله يدور دورة كاملة.
const storeKey = (scope) => `party-seen:${scope}`;

function read(scope) {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(storeKey(scope)) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(scope, keys) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storeKey(scope), JSON.stringify(keys.slice(-600)));
  } catch {
    // التخزين مقفول: نكمل اللعب عادي بدون تسجيل.
  }
}

/** يختار عناصر لم يشاهدها هذا الجهاز بعد، ويعلّمها مشاهَدة. */
export function takeFresh(scope, pool, count, keyOf, mapItem = (item) => item) {
  if (!pool.length) return [];
  const seen = new Set(read(scope));
  let unseen = pool.filter((item) => !seen.has(keyOf(item)));
  // المحتوى كله اتشاف على الجهاز: نبدأ دورة جديدة.
  if (!unseen.length) {
    write(scope, []);
    unseen = pool;
  }
  const picked = [...unseen].sort(() => Math.random() - 0.5).slice(0, count);
  write(scope, [...new Set([...read(scope), ...picked.map(keyOf)])]);
  return picked.map(mapItem);
}