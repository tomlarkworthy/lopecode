// Top-level <script id=…> blocks of a notebook. The first closing script tag after an opener ends the
// block: a block that emits script tags (exporter-3) has to escape its own closer, so phantom openers
// inside it are skipped. Same scan as lopecode-dev's tools/lib/notebook-blocks.ts.
const CLOSE = "</scr" + "ipt>";

export function blocks(html) {
  const out = [];
  let i = 0;
  for (;;) {
    const at = html.indexOf("<script", i);
    if (at === -1) return out;
    const gt = html.indexOf(">", at);
    if (gt === -1) return out;
    const close = html.indexOf(CLOSE, gt);
    const end = close === -1 ? html.length : close + CLOSE.length;
    const opener = html.slice(at, gt + 1);
    const m = /^<script\s+id="([^"]+)"([^>]*)>/.exec(opener);
    if (m) {
      const body = html.slice(gt + 1, close === -1 ? html.length : close);
      out.push({ id: m[1], attrs: m[2], start: at, end, raw: body, content: body.replace(/^\n/, "").replace(/\n$/, "") });
    }
    i = end;
  }
}

export function findSpan(html, id) {
  return blocks(html).find((b) => b.id === id) ?? null;
}
