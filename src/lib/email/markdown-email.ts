import { esc } from "./templates";

/**
 * A deliberately small Markdown subset for newsletters: paragraphs, # headings, **bold**, *italic*, - lists and [text](https://link).
 * Everything is escaped first, so staff can never inject HTML or scripts; only https links are turned into links.
 */
export function markdownToEmailHtml(md: string): string {
  const inline = (raw: string) =>
    esc(raw)
      .replace(/\[([^\]]{1,200})\]\((https:\/\/[^\s)]{1,500})\)/g, (_m, t: string, u: string) => `<a href="${u}" style="color:#F57C00">${t}</a>`)
      .replace(/\*\*([^*]{1,300})\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]{1,300})\*/g, "$1<em>$2</em>");
  const blocks = md.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return blocks
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const h = /^(#{1,3})\s+(.+)$/.exec(b);
      if (h && !b.includes("\n")) return `<h2 style="font-size:18px;margin:18px 0 8px">${inline(h[2]!)}</h2>`;
      const lines = b.split("\n");
      if (lines.every((l) => /^[-*]\s+/.test(l))) return `<ul style="padding-left:20px">${lines.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ""))}</li>`).join("")}</ul>`;
      return `<p style="font-size:15px;line-height:1.5">${lines.map(inline).join("<br>")}</p>`;
    })
    .join("\n");
}

/** Plain-text version: the Markdown with link targets shown. */
export function markdownToText(md: string): string {
  return md.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, "$1 ($2)").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/^#{1,3}\s+/gm, "");
}
