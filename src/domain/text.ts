// --------------------------------------------------------
// Grapheme-safe text truncation for Discord length limits.
// --------------------------------------------------------

// =====================
// 1. テキストの切り詰め
// =====================

// ------------------------------------------------------------
// 🔤 テキストを書記素クラスタに分割する（切り詰めで文字を壊さないため）
// 📝 素の string.slice() は UTF-16 コード単位で数えるため、
// サロゲートペア（多くの絵文字）を分割して壊れた文字を作ることがある。
// Intl.Segmenter は Node 22 以降で使える。無い環境ではコードポイントに分ける。
// ------------------------------------------------------------
const graphemeSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

// -----------------------------------------
// 🔤 テキストを書記素クラスタの配列に分ける
// -----------------------------------------
export function graphemes(text: string): string[] {
  if (graphemeSegmenter) return [...graphemeSegmenter.segment(text)].map((s) => s.segment);
  return Array.from(text);
}

// ------------------------------------------------------------
// ✂️ 書記素を壊さずに指定長へ切り詰める（末尾に ... を付ける）
// 📝 `max` は UTF-16 コード単位の上限。どの数え方でも Discord の
// 長さ制限に収まるよう、クラスタ単位で予算まで保持してから "..." を足す。
// ------------------------------------------------------------
export function truncate(text: string, max = 1000): string {
  if (text.length <= max) return text;
  const suffix = max > 3 ? "..." : "";
  const budget = max - suffix.length;
  let used = 0;
  let out = "";
  for (const part of graphemes(text)) {
    if (used + part.length > budget) break;
    out += part;
    used += part.length;
  }
  return `${out}${suffix}`;
}
