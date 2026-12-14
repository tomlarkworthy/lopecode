// Round-trip check, no browser: for each notebook, B1 = bundle(unbundle(nb)) and B2 = bundle(unbundle(B1)).
// Passes when B2 === B1; every block of nb, bar the page scripts exporter-3 regenerates, keeps its id, role,
// data-mime and bytes (a text file block may come back base64, as a browser save writes it); B1 adds no
// block; and the bootconf keys, <title> and <meta> tags are the same.
//   node cli/roundtrip.mjs [nb.html …]           (default: every notebook in notebooks/)
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { blocks } from "./blocks.js";

const lope = (...a) => {
  const r = spawnSync(process.execPath, [new URL("./adapters/node.mjs", import.meta.url).pathname, ...a], { encoding: "utf8" });
  if (r.status) throw new Error(r.stderr.trim().split("\n").pop());
};
const FRAME = new Set(["main", "networking_script", "streaming_sentinel", "lope-prerender-cleanup", "bootconf.json"]);
// exporter-3's lopemodule writes a d/<hash>@<version> module under d/<hash>, as a browser save does
const norm = (id) => id.replace(/^(d\/[a-f0-9]{16})@\d+$/, "$1");
const attr = (b, n) => new RegExp(`${n}="([^"]*)"`).exec(b.attrs)?.[1];
// Role, mime and content of every block. The role rule is written here, not taken from the CLI, so a
// block the CLI misfiles shows up: a block under a module's id (a JS text block) is that module's file.
const roles = (bs) => {
  const mods = bs.filter((b) => attr(b, "data-mime") === "application/javascript" && !attr(b, "data-encoding") && !FRAME.has(b.id)).map((b) => b.id);
  const owned = (id) => mods.some((m) => id.startsWith(m + "/"));
  return (b) => {
    const enc = attr(b, "data-encoding"), mime = attr(b, "data-mime");
    return owned(b.id) ? "file" : enc === "base64+gzip" ? "system" : enc === "base64" ? "file" : mime === "text/css" ? "style" : mime === "application/javascript" ? "module" : "file";
  };
};
// A file's content is its exact bytes, which contentSync serves (a text block's whole textContent); a
// module, style or system block is compared by its trimmed text, since exporter-3 frames it.
const value = (b, role) => {
  const enc = attr(b, "data-encoding");
  const content = enc === "base64" ? Buffer.from(b.raw, "base64").toString("latin1") : role === "file" ? Buffer.from(b.raw, "utf8").toString("latin1") : b.content.trim();
  return `${role}\n${attr(b, "data-mime")}\n${content}`;
};
const bodies = (html) => {
  const bs = blocks(html).filter((b) => !FRAME.has(b.id)), role = roles(bs), m = new Map(), dup = [];
  for (const b of bs) { const id = norm(b.id); if (m.has(id)) dup.push(id); else m.set(id, value(b, role(b))); }
  return Object.assign(m, { dup });
};
// What lopecode.json carries: the bootconf keys exporter-3 writes, the <title>, the <meta> tags and the
// rest of the head, bar what lopebook() writes itself (charset, viewport, og:type, the default favicon;
// og:title, from the title, where older exporters used a module id).
const frame = (html) => {
  const conf = JSON.parse(blocks(html).find((b) => b.id === "bootconf.json").content);
  const head = html.slice(html.indexOf("<head>") + 6, html.indexOf("</head>"));
  const metas = [...head.matchAll(/<meta [^>]*>/g)].map((m) => m[0]);
  // lopebook() writes og:description with the description; a page may have had the description alone
  const repeats = (m) => m.startsWith('<meta property="og:description"') && metas.includes(m.replace('property="og:description"', 'name="description"'));
  let rest = head.replace(/<meta [^>]*>/g, "").replace(/<title>[\s\S]*?<\/title>/, "").replace(/<link rel="icon" href="data:image\/svg\+xml;base64,[^"]*">/, "");
  return JSON.stringify({
    ...Object.fromEntries(["mains", "hash", "headless", "tick", "tickDelayMs", "prerender"].map((k) => [k, conf[k]])),
    title: /<title>([\s\S]*?)<\/title>/.exec(head)?.[1],
    metas: metas.filter((m) => !/name="viewport"|property="og:(title|type)"|charset/i.test(m) && !repeats(m)).sort(),
    rest: rest.replace(/\s+/g, " ").trim(),
  });
};
const nbs = process.argv.slice(2);
if (!nbs.length) for (const f of readdirSync(new URL("../notebooks", import.meta.url))) if (f.endsWith(".html")) nbs.push(new URL(`../notebooks/${f}`, import.meta.url).pathname);
let failed = 0;
for (const nb of nbs) {
  const t = mkdtempSync(join(tmpdir(), "lope-test-"));
  try {
    lope("unbundle", nb, `${t}/1`); lope("bundle", `${t}/1`, "-o", `${t}/1.html`);
    lope("unbundle", `${t}/1.html`, `${t}/2`); lope("bundle", `${t}/2`, "-o", `${t}/2.html`);
    const src = readFileSync(nb, "utf8"), b1 = readFileSync(`${t}/1.html`, "utf8"), a = bodies(src), b = bodies(b1);
    const changed = [...a].filter(([id, v]) => b.get(id) !== v).map(([id]) => id);
    const added = [...[...b.keys()].filter((id) => !a.has(id)), ...b.dup.map((id) => `${id} (twice)`)];
    const frameOk = frame(src) === frame(b1);
    const unowned = JSON.parse(readFileSync(`${t}/1/lopecode.json`, "utf8")).unowned;
    const ok = b1 === readFileSync(`${t}/2.html`, "utf8") && changed.length === unowned.length && changed.every((id) => unowned.includes(id)) && !added.length && frameOk;
    if (!ok) failed++;
    console.log(`${ok ? "ok  " : "FAIL"} ${nb}  blocks ${a.size}  changed or lost ${changed.length}  added ${added.length}  unowned files ${unowned.length}${frameOk ? "" : "  BOOTCONF OR HEAD DIFFERS"}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${nb}  ${e.message}`);
  } finally {
    rmSync(t, { recursive: true, force: true });
  }
}
process.exit(failed ? 1 : 0);
