/** Özetin Markdown'ından liste kartına uygun düz metin: başlık, görsel ve işaretler atılır. */
export function summaryPreview(markdown: string | null | undefined, max = 220): string | null {
  if (!markdown) return null;
  const text = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !/^!\[/.test(line) && !/^-{3,}$/.test(line))
    .filter((line) => !/^\*\*[^*]+:\*\*/.test(line)) // "**Yazar:** …" gibi künye satırları
    .map((line) => line.replace(/^([-*+]|\d+\.)\s+/, ""))
    .join(" ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
