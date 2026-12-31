const _scanBlocks = function _scanBlocks(){return(
// Top-level <script id=…> blocks with their raw body. The first closing script tag after an opener ends the
// block: a block that emits script tags must escape its own closer, so phantoms inside it are skipped.
html => {
  const out = [];
  let i = 0;
  for (;;) {
    const at = html.indexOf("<script", i);
    if (at === -1) return out;
    const gt = html.indexOf(">", at);
    if (gt === -1) return out;
    const close = html.indexOf("</scr\ipt>", gt);
    const end = close === -1 ? html.length : close + "</scr\ipt>".length;
    const opener = html.slice(at, gt + 1);
    const m = /^<script\s+id="([^"]+)"/.exec(opener);
    if (m) {
      const attr = n => new RegExp(`${n}="([^"]*)"`).exec(opener)?.[1];
      // data-encoding "text" is the default, as none: a page served for download writes it on every text block
      const encoding = attr("data-encoding");
      out.push({ id: m[1], mime: attr("data-mime"), encoding: encoding === "text" ? undefined : encoding, body: html.slice(gt + 1, close), start: at, end });
    }
    i = end;
  }
}
)};
const _unattr = function _unattr(){return(
s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
)};
const _unbundle = function _unbundle(scanBlocks,blockKinds,unattr,diskDataUrl,lopeHost){return(
// A notebook written by exporter-3, as the files of an unbundled directory: [[path, string|bytes]].
// Module files hold the raw block text: exporter-3's escapeScriptTags cannot be inverted (its own
// source holds literal </scr\ipt>), and re-escaping raw text changes nothing.
html => {
  const blocks = scanBlocks(html);
  const byId = new Map(blocks.map(b => [b.id, b]));
  if (!byId.has("bootconf.json")) throw new Error("not a lopecode notebook: it has no bootconf.json block");
  const conf = JSON.parse(byId.get("bootconf.json").body);
  const kinds = blockKinds(blocks);
  const mains = conf.mains;
  const main = byId.get("main")?.body ?? "";
  const bootloader = JSON.parse(/const \{default: define\} = await importShim\(("[^"]*")\)/.exec(main)?.[1] ?? '"@tomlarkworthy/bootloader"');
  const style = [], system = [], modules = [], files = [], unowned = [];
  let bootloaderSource;
  for (const b of blocks) {
    const kind = kinds.get(b.id);
    if (kind === "page" || kind === "bootconf") continue;
    if (kind === "style") style.push(b);
    else if (kind === "system") system.push(b);
    else if (b.id === bootloader && !mains.includes(bootloader)) bootloaderSource = b.body;
    else if (kind === "module") modules.push(b);
    else files.push(b);
  }
  const out = [];
  const json = {
    title: undefined, description: undefined, image: undefined, metas: [], head: undefined,
    bootloader, mains, hash: conf.hash, headless: conf.headless,
    tick: conf.tick, tickDelayMs: conf.tickDelayMs, prerender: conf.prerender,
    style: style.map(b => b.id), system: system.map(b => b.id), files: {}, unowned
  };
  for (const b of modules) out.push([`modules/${b.id}.js`, b.body]);
  // a file is base64 when exporter-3 wrote it; a block put in as text (sync-wiki's .md) is kept as its
  // whole textContent, which contentSync serves, and bundle writes those bytes base64, as a browser save does
  for (const b of files) {
    const owner = kinds.ownerOf(b.id);
    if (!owner) { unowned.push(b.id); continue; }
    const name = decodeURIComponent(b.id.slice(owner.length + 1));
    json.files[`${owner}/${name}`] = b.mime;
    out.push([`files/${owner}/${name}`, b.encoding === "base64" ? lopeHost.base64Decode(b.body.trim()) : b.body]);
  }
  style.forEach((b, i) => out.push([`style/${i}.css`, b.body]));
  for (const b of system) out.push([`system/${b.id}.b64`, b.body.replace(/^\n/, "").replace(/\n$/, "")]);
  if (bootloaderSource != null) out.push(["bootloader.js", bootloaderSource]);
  // lopebook writes the charset, viewport, <title> and meta tags from fields; whatever else the head
  // holds, wherever it sits, is kept in order as head (the default favicon is lopebook's own)
  const head = html.slice(html.indexOf("<head>") + "<head>".length, html.indexOf("</head>"));
  json.title = /<title>([\s\S]*?)<\/title>/.exec(head)?.[1];
  const MANAGED = new Set(["og:title", "og:type", "viewport"]);
  for (const m of head.matchAll(/<meta (name|property)="([^"]*)" content="([^"]*)">/g)) {
    const [, kind, key, content] = m;
    if (MANAGED.has(key)) continue;
    if (key === "description" || key === "og:description") json.description = unattr(content);
    else if (key === "og:image") json.image = unattr(content);
    else json.metas.push({ key: unattr(key), content: unattr(content), isProperty: kind === "property" });
  }
  const rest = head
    .replace(/\s*<meta (name|property)="[^"]*" content="[^"]*">/g, "")
    .replace(/\s*<meta [^>]*charset[^>]*>/gi, "")
    .replace(/\s*<title>[\s\S]*?<\/title>/, "")
    .trim();
  if (rest !== `<link rel="icon" href="${ diskDataUrl }">`) json.head = rest;
  // the prerender snapshot follows the theme <style> that opens the div and ends before the cleanup
  // script (exporter-3's book); the theme CSS is regenerated from style/, so it is not kept
  const div = html.indexOf('<div id="lope-prerender"><style>\n');
  if (conf.prerender && div !== -1) {
    const from = html.indexOf("\n</style>", div) + "\n</style>".length;
    const to = html.indexOf('</div>\n<script id="lope-prerender-cleanup">', from);
    out.push(["prerender.html", html.slice(from, to)]);
  }
  out.push(["lopecode.json", JSON.stringify(json, null, 2) + "\n"]);
  return out;
}
)};
const _bundleDir = function _bundleDir(bundle,lopeHost){return(
// The notebook for an unbundled directory, through exporter-3's bundle(): no booted notebook, no fetch.
// With {prerender: true} it boots the built page headlessly (happy-dom, no browser) and bakes a fresh snapshot.
async (dir, opts = {}) => {
  const fs = lopeHost.fs;
  const json = JSON.parse(fs.readText(`${ dir }/lopecode.json`));
  const paths = fs.list(dir);
  const specs = new Map();
  for (const p of paths.filter(p => p.startsWith("modules/") && p.endsWith(".js"))) {
    const id = p.slice("modules/".length, -".js".length);
    specs.set(id, { url: id, source: fs.readText(`${ dir }/${ p }`), fileAttachments: new Map() });
  }
  // every file under files/ goes in; its mime is lopecode.json's, or guessed from the extension for a new one
  const MIME = { md: "text/markdown", txt: "text/plain", json: "application/json", csv: "text/csv", js: "text/javascript", css: "text/css", html: "text/html", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", gz: "application/gzip", wasm: "application/wasm", zip: "application/zip" };
  for (const m of json.mains) if (!specs.has(m)) throw new Error(`lopecode.json mains has ${ m }, but there is no modules/${ m }.js; remove it from mains`);
  const ownerOf = path => [...specs.keys()].filter(id => path.startsWith(id + "/")).sort((a, b) => b.length - a.length)[0];
  const onDisk = new Set(paths.filter(p => p.startsWith("files/")));
  // a listed file whose module was deleted is dropped with it; a listed file of a module that is still there must exist
  const listed = Object.keys(json.files).filter(f => onDisk.has(`files/${ f }`) || ownerOf(f)).map(f => `files/${ f }`);
  for (const p of listed) if (!onDisk.has(p)) throw new Error(`lopecode.json lists ${ p }, which is missing`);
  for (const p of [...listed, ...[...onDisk].filter(p => !listed.includes(p)).sort()]) {
    const path = p.slice("files/".length);
    const owner = ownerOf(path);
    if (!owner) throw new Error(`no module owns files/${ path }; put it under files/<module id>/, or delete it with its module`);
    const mime = json.files[path] ?? MIME[path.split(".").pop().toLowerCase()] ?? "application/octet-stream";
    specs.get(owner).fileAttachments.set(path.slice(owner.length + 1), { bytes: fs.readBytes(`${ dir }/${ p }`), mime });
  }
  const style = json.style.map((url, i) => [url, fs.readText(`${ dir }/style/${ i }.css`)]);
  const system = json.system.map(id => [id, fs.readText(`${ dir }/system/${ id }.b64`)]);
  const read = p => paths.includes(p) ? fs.readText(`${ dir }/${ p }`) : undefined;
  const make = (prerenderHTML, prerender) => bundle({
    mains: new Map(json.mains.map(m => [m, true])),
    specs,
    system,
    bootloaderSource: read("bootloader.js"),
    options: {
      style, hash: json.hash, headless: json.headless, tick: json.tick, tickDelayMs: json.tickDelayMs,
      prerender, prerenderHTML, bootloader: json.bootloader,
      title: json.title, description: json.description, image: json.image, metas: json.metas, head: json.head
    }
  });
  if (!opts.prerender) return make(read("prerender.html"), json.prerender);
  const html = await make(undefined, json.prerender);
  if (!lopeHost.prerender) throw new Error("this host cannot prerender; use Bun or Node with vm modules, not the compiled binary");
  const r = await lopeHost.prerender(html);
  if (r.error) throw new Error(r.error);
  return make(r.prerenderHTML, true);
}
)};
const _VERSION = function _VERSION(){return(
"0.5.0"
)};
const _parseAddress = function _parseAddress(){return(
// nb.html | nb.html:@user/mod | nb.html:@user/mod#cell | nb.html:@user/mod/file.csv | nb.html:d/… | nb.html:'any id'
// The notebook part ends at the last ":@" or ":'", so the ":" of a URL scheme is not a separator.
addr => {
  let at = Math.max(addr.lastIndexOf(":@"), addr.lastIndexOf(":'"));
  if (at === -1) {
    // nb.html:bootconf.json and nb.html:d/… need no quotes when the notebook path ends in .html
    const m = /^(.*?\.html?):([^@'].*)$/.exec(addr);
    if (!m) return { notebook: addr };
    const hash = m[2].indexOf("#");
    return hash === -1 ? { notebook: m[1], id: m[2] } : { notebook: m[1], id: m[2].slice(0, hash), cell: m[2].slice(hash + 1) };
  }
  const notebook = addr.slice(0, at);
  let rest = addr.slice(at + 1);
  if (rest.startsWith("'")) {
    const close = rest.indexOf("'", 1);
    if (close === -1) throw new Error(`unclosed quote in ${ addr }`);
    const id = rest.slice(1, close);
    const after = rest.slice(close + 1);
    if (after && !after.startsWith("#")) throw new Error(`unexpected ${ after } in ${ addr }`);
    return { notebook, id, cell: after ? after.slice(1) : undefined };
  }
  const hash = rest.indexOf("#");
  return hash === -1 ? { notebook, id: rest } : { notebook, id: rest.slice(0, hash), cell: rest.slice(hash + 1) };
}
)};
const _blockKinds = function _blockKinds(){return(
// What each block of a notebook is: page, bootconf, system, style, module or file. A block whose id
// is under a module's id is that module's file, whatever its mime: a .css or .js file put in as text
// stays a file. ls, cat and unbundle all use this.
blocks => {
  const PAGE = ["main", "networking_script", "streaming_sentinel", "lope-prerender-cleanup"];
  const isModule = b => b.mime === "application/javascript" && !b.encoding && !PAGE.includes(b.id) && b.id !== "bootconf.json";
  const ids = blocks.filter(isModule).map(b => b.id);
  const ownerOf = id => ids.filter(m => id.startsWith(m + "/")).sort((x, y) => y.length - x.length)[0];
  const kinds = new Map();
  for (const b of blocks) kinds.set(b.id,
    PAGE.includes(b.id) ? "page"
    : b.id === "bootconf.json" ? "bootconf"
    : ownerOf(b.id) ? "file"
    : b.encoding === "base64+gzip" ? "system"
    : b.encoding === "base64" ? "file"
    : b.mime === "text/css" ? "style"
    : isModule(b) ? "module"
    : "file");
  return Object.assign(kinds, { ownerOf });
}
)};
const _notebookInfo = function _notebookInfo(scanBlocks,blockKinds){return(
// The contents of a notebook, read without running it.
html => {
  const blocks = scanBlocks(html);
  const conf = JSON.parse(blocks.find(b => b.id === "bootconf.json")?.body ?? "{}");
  const mains = conf.mains ?? [];
  const title = /<title>([\s\S]*?)<\/title>/.exec(html)?.[1];
  const modules = [], files = [], style = [], system = [];
  const kinds = blockKinds(blocks);
  for (const b of blocks) {
    const kind = kinds.get(b.id);
    const entry = { id: b.id, bytes: b.body.length };
    if (kind === "module") modules.push({ ...entry, boots: mains.includes(b.id), files: [] });
    else if (kind === "file") files.push({ ...entry, bytes: b.encoding === "base64" ? Math.floor(b.body.replace(/\s+/g, "").length * 3 / 4) : b.body.length, mime: b.mime });
    else if (kind === "style") style.push(entry);
    else if (kind === "system") system.push(entry);
  }
  for (const f of files) {
    const owner = modules.filter(m => f.id.startsWith(m.id + "/")).sort((a, b) => b.id.length - a.id.length)[0];
    if (owner) owner.files.push({ name: decodeURIComponent(f.id.slice(owner.id.length + 1)), id: f.id, mime: f.mime, bytes: f.bytes });
  }
  const unowned = files.filter(f => !modules.some(m => f.id.startsWith(m.id + "/"))).map(f => f.id);
  return { title, mains, hash: conf.hash, headless: conf.headless, modules, style: style.map(s => s.id), system: system.map(s => s.id), unowned, blocks: blocks.length };
}
)};
const _moduleCells = function _moduleCells(lopeHost){return(
// A module's cells, from running its define() against a recorder: names, inputs and functions,
// with the imports it bridges. Nothing in the module computes.
async (notebook, id, html) => {
  const define = await lopeHost.importFrom(notebook, id, html);
  const cells = [], imports = [];
  const record = (name, inputs, fn) => {
    const cell = { name: name ?? null, inputs: inputs ?? [], fn, pid: undefined };
    const bridge = (inputs ?? []).find(i => typeof i === "string" && i.startsWith("module "));
    if (typeof name === "string" && name.startsWith("module ")) imports.push({ module: name.slice(7), names: [] });
    else if (bridge && (inputs ?? []).includes("@variable")) imports.find(m => m.module === bridge.slice(7))?.names.push(name) ?? imports.push({ module: bridge.slice(7), names: [name] });
    else cells.push(cell);
    return cell;
  };
  const variable = () => ({
    define(...a) {
      const [name, inputs, fn] = a.length >= 3 ? a : a.length === 2 ? (typeof a[0] === "string" ? [a[0], [], a[1]] : [null, ...a]) : [null, [], a[0]];
      const cell = record(name, inputs, fn);
      return { set pid(p) { cell.pid = p; }, get pid() { return cell.pid; } };
    },
    import() { return {}; }
  });
  const mod = { variable, define: (...a) => variable().define(...a), builtin() {}, import() { return {}; } };
  define({ module: () => mod, fileAttachments: () => () => null }, () => null);
  return { cells, imports };
}
)};
const _spec = function _spec(extractModuleInfo,lopeHost){return(
// The notebook spec a notebook's committed sibling .json holds (lopecode-dev's lope-reader.ts
// --compute-imports writes the same bytes): {notebook, title, bootconf, files, modules: {id: {hash, files?, dependsOn?,
// dependedBy?}}}. Its rules are kept, quirks included (any <script id>, trimmed text, every <title>
// joined), because the spec files and lope-sync.ts compare against that output.
(name, html) => {
  const scripts = [], outside = [];
  const lower = html.toLowerCase(), open = /<script[\s>]|<!--/gi;
  let i = 0;
  for (;;) {
    open.lastIndex = i;
    const m = open.exec(html);
    if (!m) { outside.push(html.slice(i)); break; }
    outside.push(html.slice(i, m.index));
    // a comment is skipped whole, as an HTML parser does: notebooks open with one that mentions <script id>
    if (m[0] === "<!--") { const e = html.indexOf("-->", m.index + 4); if (e === -1) break; i = e + 3; continue; }
    const gt = html.indexOf(">", m.index);
    if (gt === -1) break;
    const close = lower.indexOf("</scr" + "ipt", gt);
    const opener = html.slice(m.index, gt + 1);
    const attr = n => new RegExp(`\\s${ n }\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(opener)?.slice(1).find(v => v != null);
    scripts.push({ attr, text: html.slice(gt + 1, close === -1 ? html.length : close) });
    const end = close === -1 ? -1 : html.indexOf(">", close);
    if (end === -1) break; // a truncated file: no closer, or one with no ">"
    i = end + 1;
  }
  const ent = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[e.toLowerCase()]);
  const title = outside.join("").match(/<title[^>]*>[\s\S]*?<\/title>/gi)?.map(t => ent(t.replace(/^<title[^>]*>|<\/title>$/gi, ""))).join("").trim() ?? "";
  let bootconf = null;
  const conf = scripts.filter(s => s.attr("id") === "bootconf.json").at(-1);
  if (conf) try { bootconf = JSON.parse(conf.text.trim()); } catch {}
  const modules = new Map(), files = [];
  for (const s of scripts) {
    const id = s.attr("id") == null ? undefined : ent(s.attr("id"));
    const content = s.text.trim();
    if (id == null || !content) continue;
    const mime = s.attr("data-mime"), type = s.attr("type");
    const isJs = mime === "application/javascript" || type === "lope-module";
    if (isJs) modules.set(id, content);
    else if (type === "lope-file" || (s.attr("data-encoding") === "base64" && !isJs))
      files.push({ name: s.attr("file") || id, module: s.attr("module") || /^(@[^/]+\/[^/]+)\//.exec(id)?.[1] });
    else if (id.startsWith("@") && !mime) modules.set(id, content);
    else if (id.startsWith("file://")) files.push({ name: id.replace("file://", "") });
  }
  const out = {};
  for (const [id, content] of modules) {
    const entry = { hash: lopeHost.md5(content) };
    const own = files.filter(f => f.module === id).map(f => f.name.startsWith(id + "/") ? f.name.slice(id.length + 1) : f.name);
    if (own.length) entry.files = own;
    const deps = [];
    for (const m of content.matchAll(/main\.define\("module [^"]+",\s*([^\n]+?)\);/g)) {
      const info = extractModuleInfo(m[1].trim()) ?? {};
      const key = info.namespace && info.notebook ? `@${ info.namespace }/${ info.notebook }`
        : info.id ? (info.version ? `d/${ info.id }@${ info.version }` : `d/${ info.id }`) : null;
      if (key && !deps.includes(key)) deps.push(key);
    }
    if (deps.length) entry.dependsOn = deps;
    out[id] = entry;
  }
  for (const [id, entry] of Object.entries(out)) {
    const by = Object.entries(out).filter(([, e]) => e.dependsOn?.includes(id)).map(([k]) => k);
    if (by.length) entry.dependedBy = [...new Set(by)].sort();
  }
  return { notebook: name, title, bootconf, files: files.filter(f => !f.module).map(f => f.name), modules: out };
}
)};
const _readSource = function _readSource(lopeHost,readModules){return(
// A source of modules: a notebook, a directory of modules, or the com.lopecode.module records of an atproto repo,
// read as the notebook text its blocks would make. The directory, for @user/mod:
//   @user/mod.js      the module block's text
//   @user/mod.json    { hash, dependsOn?, files?: { name: { mime, hash, was? } }, state?: [name], versions: [hash] }
//   @user/mod/<name>  its files, decoded
// hash is the md5 ls --spec prints. versions and was are the hashes it had before, oldest first: they tell an
// old copy from a changed one. A file in state belongs to the notebook (its saved settings), so update keeps it.
// at://DID: the newest record of each id (by createdAt) is the latest version, its source and attachments its text and
// files, and the records its prev names, back from it, the earlier ones. Only the ids of the notebook given (html), and
// what their records import, are read. A record names no state, so a file of the notebook that is neither the latest
// nor one a record before it had is taken for the notebook's own and not judged. The DID's PDS is its DID document's,
// from https://plc.directory (LOPE_PLC sets another) or a did:web's host; each blob is checked against its CID.
async (path, html) => {
  const fs = lopeHost.fs;
  if (path.startsWith("at://")) return atSource(path, html);
  let paths;
  try { paths = fs.list(path); } catch {
    try { return { html: fs.readText(path), specs: null }; } catch (e) { throw new Error(`cannot read ${ path }: ${ e.code ?? e.message }`); }
  }
  const dir = path.replace(/\/$/, ""), specs = new Map(), out = [];
  for (const p of paths.filter(p => /^@[^/]+\/[^/]+\.json$/.test(p)).sort()) {
    const id = p.slice(0, -".json".length), spec = JSON.parse(fs.readText(`${ dir }/${ p }`));
    specs.set(id, spec);
    for (const [name, f] of Object.entries(spec.files ?? {}))
      out.push(fileBlock(id, name, f.mime, fs.readBytes(`${ dir }/${ id }/${ name }`)));
    out.push(moduleBlock(id, fs.readText(`${ dir }/${ id }.js`)));
  }
  if (!specs.size) throw new Error(`${ path } is a directory with no modules in it (@user/name.js with @user/name.json)`);
  return { html: out.join("\n"), specs };

  function fileBlock(id, name, mime, bytes) {
    return `<script id="${ id }/${ encodeURIComponent(name) }"\n  type="text/plain"\n  data-encoding="base64"\n  data-mime="${ mime }"\n>\n${ lopeHost.base64Encode(bytes) }\n</scr\ipt>`;
  }
  function moduleBlock(id, text) {
    return `<script id="${ id }"\n  type="text/plain"\n  data-mime="application/javascript"\n>\n${ text.trim() }\n</scr\ipt>`;
  }
  async function atSource(uri, html) {
    const COLL = "com.lopecode.module", did = uri.slice(5).split("/")[0];
    if (!/^did:(plc|web):/.test(did)) throw new Error(`${ uri }: give the repo by its DID, at://did:plc:…`);
    const plc = (globalThis.process?.env?.LOPE_PLC || "https://plc.directory").replace(/\/$/, "");
    const get = async (url, json) => {
      let r;
      try { r = await fetch(url); } catch (e) { throw new Error(`no answer from ${ url }: ${ e.message }`); }
      if (r.status !== 200) throw new Error(`${ url } answered ${ r.status }`);
      return json ? r.json() : new Uint8Array(await r.arrayBuffer());
    };
    const pds = new Map();
    const pdsOf = d => {
      if (!pds.has(d)) pds.set(d, get(d.startsWith("did:web:") ? `https://${ decodeURIComponent(d.slice(8)) }/.well-known/did.json` : `${ plc }/${ d }`, true).then(doc => {
        const s = (doc.service ?? []).find(s => s.id === "#atproto_pds" || s.id === `${ d }#atproto_pds`)?.serviceEndpoint;
        if (!s) throw new Error(`the DID document of ${ d } names no PDS`);
        return s.replace(/\/$/, "");
      }));
      return pds.get(d);
    };
    // the CID of a blob: v1, raw, sha-256, base32
    const cidOf = async bytes => {
      const all = new Uint8Array([1, 0x55, 0x12, 0x20, ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]);
      const A = "abcdefghijklmnopqrstuvwxyz234567";
      let out = "b", bits = 0, value = 0;
      for (const x of all) { value = (value << 8) | x; bits += 8; while (bits >= 5) { out += A[(value >>> (bits - 5)) & 31]; bits -= 5; } }
      return bits > 0 ? out + A[(value << (5 - bits)) & 31] : out;
    };
    const blob = async (recUri, ref) => {
      const d = recUri.slice(5).split("/")[0], cid = ref?.ref?.$link;
      const bytes = await get(`${ await pdsOf(d) }/xrpc/com.atproto.sync.getBlob?did=${ encodeURIComponent(d) }&cid=${ encodeURIComponent(cid) }`);
      if (await cidOf(bytes) !== cid) throw new Error(`the blob ${ cid } of ${ recUri } has other bytes`);
      return bytes;
    };
    const record = async recUri => {
      const [d, coll, rkey] = recUri.slice(5).split("/");
      const r = await get(`${ await pdsOf(d) }/xrpc/com.atproto.repo.getRecord?repo=${ encodeURIComponent(d) }&collection=${ encodeURIComponent(coll) }&rkey=${ encodeURIComponent(rkey) }`, true);
      return { uri: recUri, value: r.value };
    };
    const newest = new Map();
    for (let cursor = ""; ;) {
      const page = await get(`${ await pdsOf(did) }/xrpc/com.atproto.repo.listRecords?repo=${ encodeURIComponent(did) }&collection=${ COLL }&limit=100${ cursor ? `&cursor=${ encodeURIComponent(cursor) }` : "" }`, true);
      for (const r of page.records ?? []) {
        const id = r.value?.id, had = newest.get(id);
        if (typeof id === "string" && (!had || had.value.createdAt < r.value.createdAt)) newest.set(id, { uri: r.uri, value: r.value });
      }
      if (!page.cursor || !(page.records ?? []).length) break;
      cursor = page.cursor;
    }
    if (!newest.size) throw new Error(`${ uri } has no ${ COLL } record`);
    const mine = html ? readModules(html) : new Map(), specs = new Map(), blocks = new Map();
    const utf8 = new TextDecoder();
    const read = async rec => {
      const id = rec.value.id, m = mine.get(id), spec = { hash: "", versions: [], files: {}, state: [] };
      specs.set(id, spec);
      const [text, ...bytes] = await Promise.all([blob(rec.uri, rec.value.source), ...(rec.value.attachments ?? []).map(a => blob(rec.uri, a.blob))]);
      spec.hash = lopeHost.md5(utf8.decode(text).trim());
      const files = (rec.value.attachments ?? []).map((a, i) => {
        spec.files[a.name] = { mime: a.blob.mimeType, hash: lopeHost.md5(bytes[i]), was: [] };
        return fileBlock(id, a.name, a.blob.mimeType, bytes[i]);
      });
      blocks.set(id, [...files, moduleBlock(id, utf8.decode(text))]);
      // the earlier versions, back along prev while the notebook's copy is not found among them
      if (m) {
        const differs = [...m.files].filter(([n, f]) => spec.files[n] && spec.files[n].hash !== f.hash);
        const cids = new Map(await Promise.all(differs.map(async ([n, f]) => [n, await cidOf(f.bytes)])));
        const open = new Set(differs.map(([n]) => n)), seen = new Set([rec.uri]);
        let code = m.hash === spec.hash;
        for (let at = rec.value.prev?.uri; at && (!code || open.size) && !seen.has(at) && seen.size < 100;) {
          seen.add(at);
          const p = await record(at);
          if (!code) { const h = lopeHost.md5(utf8.decode(await blob(at, p.value.source)).trim()); spec.versions.unshift(h); code = h === m.hash; }
          for (const a of p.value.attachments ?? []) if (open.has(a.name) && a.blob?.ref?.$link === cids.get(a.name)) { spec.files[a.name].was.push(m.files.get(a.name).hash); open.delete(a.name); }
          at = p.value.prev?.uri;
        }
        spec.state.push(...open);
      }
      // what this version imports and the notebook lacks, so that an update can bring it: the repo's newest, else the
      // version the record pins. A module the notebook has is compared only with this repo's own records.
      return Promise.all((rec.value.imports ?? []).filter(imp => !mine.has(imp.id)).map(imp => newest.get(imp.id) ?? (imp.ref?.uri ? record(imp.ref.uri) : null)));
    };
    let wave = html ? [...mine.keys()].filter(id => newest.has(id)).map(id => newest.get(id)) : [...newest.values()];
    while (wave.length) {
      const next = await Promise.all(wave.filter((r, i) => !specs.has(r.value.id) && wave.findIndex(x => x.value.id === r.value.id) === i).map(read));
      wave = next.flat().filter(r => r && !specs.has(r.value.id));
    }
    const out = [...blocks.keys()].sort().flatMap(id => blocks.get(id));
    for (const s of specs.values()) { for (const f of Object.values(s.files)) if (!f.was.length) delete f.was; if (!s.state.length) delete s.state; }
    return { html: out.join("\n"), specs };
  }
}
)};
const _readModules = function _readModules(scanBlocks,blockKinds,lopeHost){return(
// The modules of a notebook by id, with their files: hash is ls --spec's md5, a file's is of its decoded bytes.
// The first block of an id is the one that runs.
html => {
  const blocks = scanBlocks(html), kinds = blockKinds(blocks), out = new Map();
  for (const b of blocks) if (kinds.get(b.id) === "module" && !out.has(b.id)) out.set(b.id, { id: b.id, block: b, source: b.body.trim(), hash: lopeHost.md5(b.body.trim()), files: new Map() });
  for (const b of blocks) {
    const owner = kinds.get(b.id) === "file" && kinds.ownerOf(b.id);
    if (!owner) continue;
    const name = decodeURIComponent(b.id.slice(owner.length + 1)), files = out.get(owner).files;
    const bytes = b.encoding === "base64" ? lopeHost.base64Decode(b.body.trim()) : lopeHost.utf8Encode(b.body);
    if (!files.has(name)) files.set(name, { block: b, mime: b.mime, bytes, hash: lopeHost.md5(bytes) });
  }
  return out;
}
)};
const _compareModules = function _compareModules(readModules){return(
// Each module that both a notebook and a source have: "current"; "old", a version the source had before;
// "changed", one it never had; or "differs", when the source is a notebook and keeps no versions.
(html, source) => {
  const theirs = readModules(source.html), rows = [];
  for (const m of readModules(html).values()) {
    const t = theirs.get(m.id);
    if (!t) continue;
    const spec = source.specs?.get(m.id), state = spec?.state ?? [];
    const seen = [], judge = (what, known) => seen.push({ what, state: !source.specs ? "differs" : known ? "old" : "changed" });
    if (m.hash !== t.hash) judge("code", spec?.versions?.includes(m.hash));
    for (const [name, f] of t.files) {
      const mine = m.files.get(name);
      if (!mine) judge(`${ name } is missing`, true);
      else if (mine.hash !== f.hash && !state.includes(name)) judge(name, spec?.files?.[name]?.was?.includes(mine.hash));
    }
    const is = s => seen.some(x => x.state === s);
    rows.push({ id: m.id, state: is("changed") ? "changed" : is("differs") ? "differs" : is("old") ? "old" : "current", hash: m.hash, latest: t.hash, what: seen.map(x => x.what) });
  }
  return rows.sort((a, b) => a.id < b.id ? -1 : 1);
}
)};
const _importsOfModule = function _importsOfModule(extractModuleInfo){return(
// The module ids a module's source imports, without the @version of a d/<hash>. Only define(), which the toolchain
// writes last, is read: the cells before it can hold an example of an import in a string.
source => [...source.slice(Math.max(0, source.lastIndexOf("export default function define"))).matchAll(/main\.define\("module [^"]+",\s*([^\n]+?)\);/g)].map(m => {
  const i = extractModuleInfo(m[1].trim()) ?? {};
  return i.namespace && i.notebook ? `@${ i.namespace }/${ i.notebook }` : i.id ? `d/${ i.id }` : null;
}).filter(Boolean)
)};
const _updateModules = function _updateModules(scanBlocks,readModules,importsOfModule,lopemodule){return(
// The notebook with these modules taken from the source, and what they import that the notebook lacks. Only
// those blocks change: the rest of the page, its block order and its prerender stay. A module whose new import is in
// neither place is refused. With filesOnly a module's code stays, and only its missing and earlier files are taken.
async (html, source, ids, filesOnly = false) => {
  const mine = readModules(html), theirs = readModules(source.html);
  const bare = id => id.replace(/^(d\/[^@]+)@.*$/, "$1");
  const have = new Set([...mine.keys()].map(bare));
  const updated = [], added = [], refused = [], edits = [];
  const blocksFor = async (t, names) => {
    const text = await lopemodule({ url: t.id, source: t.source, fileAttachments: new Map(names.map(n => [n, { bytes: t.files.get(n).bytes, mime: t.files.get(n).mime }])) });
    const bs = scanBlocks(text);
    return { files: bs.slice(0, -1).map(b => text.slice(b.start, b.end)), module: text.slice(bs.at(-1).start, bs.at(-1).end) };
  };
  for (const id of ids) {
    const m = mine.get(id), t = theirs.get(id), state = source.specs?.get(id)?.state ?? [];
    const before = new Set(importsOfModule(m.source)), bring = [], lost = [], queue = filesOnly ? [] : importsOfModule(t.source).map(d => [d, before.has(d)]);
    const seen = new Set();
    while (queue.length) {
      const [d, was] = queue.pop();
      if (have.has(d) || seen.has(d)) continue;
      seen.add(d);
      const dep = theirs.get(d);
      if (dep) { bring.push(d); queue.push(...importsOfModule(dep.source).map(x => [x, false])); }
      else if (!was) lost.push(d); // one it lacked already is not this update's to mend
    }
    if (lost.length) { refused.push({ id, missing: lost }); continue; }
    let before_ = "";
    for (const d of bring) {
      const dep = theirs.get(d), b = await blocksFor(dep, [...dep.files.keys()]);
      before_ += [...b.files, b.module].join("\n\n") + "\n\n";
      have.add(d); added.push(d);
    }
    const names = [...t.files.keys()].filter(n => { const f = m.files.get(n); return !f || f.hash !== t.files.get(n).hash && !state.includes(n) && (!filesOnly || source.specs?.get(id)?.files?.[n]?.was?.includes(f.hash)); });
    const b = await blocksFor(t, names);
    names.forEach((n, i) => {
      const f = m.files.get(n);
      if (f) edits.push([f.block.start, f.block.end, b.files[i]]);
      else before_ += b.files[i] + "\n\n"; // a file goes before its module, which reads it as it loads
    });
    edits.push([m.block.start, m.block.end, before_ + (filesOnly || m.hash === t.hash ? html.slice(m.block.start, m.block.end) : b.module)]);
    updated.push(id);
  }
  let next = html;
  for (const [s, e, text] of edits.sort((a, b) => b[0] - a[0])) next = next.slice(0, s) + text + next.slice(e);
  const after = readModules(next), ids_ = new Set(scanBlocks(next).map(b => b.id));
  const gone = scanBlocks(html).filter(b => !ids_.has(b.id)), wrong = [...updated, ...added].filter(id => after.get(id)?.hash !== (filesOnly ? mine : theirs).get(id).hash);
  if (gone.length || wrong.length) throw new Error(`the update would damage the notebook: ${ [...gone.map(b => `${ b.id } lost`), ...wrong.map(id => `${ id } not as in the source`)].join(", ") }`);
  return { html: next, updated, added, refused };
}
)};
const _diffCells = function _diffCells(){return(
// Two moduleCells results, cell by cell: names that only one has, and names whose code or inputs differ. The
// function's own name is left out: it can be an id that differs between two exports. Unnamed cells go by their code.
(a, b) => {
  const index = cells => {
    const m = new Map(), free = k => { let i = 1, n = k; while (m.has(n)) n = `${ k } (${ ++i })`; return n; };
    for (const c of cells) {
      const code = String(c.fn).replace(/^(async )?function(\*?) ?[\w$]*/, "$1function$2").trim(), text = `${ c.inputs.join() }\n${ code }`;
      m.set(free(c.name ?? `(unnamed) ${ code.replace(/\s+/g, " ").slice(0, 60) }`), text);
    }
    return m;
  };
  const x = index(a.cells), y = index(b.cells), imports = m => new Set(m.imports.flatMap(i => i.names.map(n => `${ n } from ${ i.module }`)));
  const i = imports(a), j = imports(b), less = (p, q) => [...p.keys()].filter(k => !q.has(k));
  return { removed: less(x, y), added: less(y, x), changed: [...x.keys()].filter(k => y.has(k) && x.get(k) !== y.get(k)), importsRemoved: less(i, j), importsAdded: less(j, i) };
}
)};
const _preflight = function _preflight(acorn,acorn_walk,scanBlocks){return(
// The static checks a lopebooks commit runs, ported from lopecode-dev's tools/lope-preflight.ts (its static layer)
// and tools/lope-token-scan.ts. html => [{ kind, detail }], each finding once. A kind that ends in -lazy is in a
// module that nothing from bootconf's mains reaches: it never runs at boot, so it is reported and does not fail.
//   syntax                   a module block does not parse as ESM
//   bootconf                 no parseable bootconf.json
//   missing-main             a bootconf main is not embedded
//   duplicate                a block id is repeated
//   missing-import           a module imports a module that is not embedded
//   missing-export           a module imports a name its source module does not define
//   missing-attachment       a FileAttachment of a module has no block
//   attachment-after-module  a module's file comes after the module, which reads it as it loads
//   unused-dep               a cell declares an input it never uses
//   undeclared-ref           a cell references a name that is no input, no local and no global: nothing at runtime
//   dep-mismatch             input i and parameter i are two of the cell's own inputs: every later one is off a slot
//   unbound-param            a parameter past the end of the inputs that the body uses: always undefined
//   pairing-token            bootconf's hash carries a Claude Code pairing token (&cc=LOPE-…), so every reader's
//                            page would connect to localhost on load
// A block of data-encoding "text" is text, as one with none: a page served for download writes it on every block.
(() => {
  const BUILTINS = new Set(["FileAttachment", "Files", "Generators", "Mutable", "Promises", "DOM", "Event", "html", "md", "svg", "tex", "dot", "mermaid", "now", "width", "invalidation", "visibility", "require", "resolve", "Inputs", "d3", "htl", "_", "L", "topojson"]);
  const AMBIENT = new Set([...BUILTINS,
    "globalThis", "Object", "Array", "String", "Number", "Boolean", "Symbol", "BigInt", "Math", "JSON", "Date", "RegExp", "Error", "TypeError", "RangeError", "SyntaxError",
    "ReferenceError", "EvalError", "URIError", "AggregateError", "Function", "Map", "Set", "WeakMap", "WeakSet", "WeakRef", "Promise", "Proxy", "Reflect", "ArrayBuffer",
    "SharedArrayBuffer", "DataView", "Atomics", "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array",
    "BigInt64Array", "BigUint64Array", "Intl", "parseInt", "parseFloat", "isNaN", "isFinite", "encodeURI", "encodeURIComponent", "decodeURI", "decodeURIComponent", "escape", "unescape",
    "undefined", "NaN", "Infinity", "structuredClone", "queueMicrotask",
    "window", "self", "document", "navigator", "location", "history", "screen", "console", "fetch", "Request", "Response", "Headers", "Blob", "File", "FileReader", "FormData",
    "URL", "URLSearchParams", "AbortController", "AbortSignal", "TextEncoder", "TextDecoder", "CompressionStream", "DecompressionStream", "ReadableStream", "WritableStream",
    "TransformStream", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "getComputedStyle",
    "matchMedia", "localStorage", "sessionStorage", "indexedDB", "crypto", "performance", "atob", "btoa", "alert", "confirm", "prompt", "open", "close", "postMessage", "addEventListener",
    "removeEventListener", "dispatchEvent", "Node", "Element", "HTMLElement", "SVGElement", "DocumentFragment", "CustomEvent", "MouseEvent", "KeyboardEvent", "PointerEvent", "DragEvent",
    "TouchEvent", "WheelEvent", "InputEvent", "FocusEvent", "MessageEvent", "ErrorEvent", "CloseEvent", "ProgressEvent", "MutationObserver", "ResizeObserver", "IntersectionObserver",
    "PerformanceObserver", "WebSocket", "Worker", "SharedWorker", "MessageChannel", "MessagePort", "BroadcastChannel", "EventTarget", "EventSource", "XMLHttpRequest", "DOMParser",
    "XMLSerializer", "Image", "Audio", "AudioContext", "OfflineAudioContext", "Path2D", "ImageData", "OffscreenCanvas", "createImageBitmap", "ClipboardItem", "DataTransfer",
    "IntersectionObserverEntry", "CSS", "Range", "Selection", "Notification", "caches", "importShim", "process", "Buffer", "require", "module", "exports", "__dirname", "__filename",
    "devicePixelRatio", "innerWidth", "innerHeight", "outerWidth", "outerHeight", "scrollX", "scrollY", "pageXOffset", "pageYOffset", "parent", "top", "frames", "origin", "visualViewport",
    "isSecureContext", "WebAssembly", "speechSynthesis", "scrollTo", "scrollBy", "getSelection"]);
  const TOKEN = /[&?#]cc=LOPE-\d+-[A-Z0-9]+/;
  const parse = src => acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
  const content = b => b.body.replace(/^\n/, "").replace(/\n$/, "");
  const isModuleBlock = b => b.mime === "application/javascript" && (b.encoding === undefined || b.encoding === "text") && b.id.split("/").length <= 2;
  const isId = id => /^@[^/${]+\/[^/${]+$/.test(id) && id !== "@x";
  // the module ids a block imports, from the generated main.define("module <id>"): only @author/name ids name a block
  const importsOf = src => [...src.matchAll(/main\.define\("module ([^"]+)"/g)].map(m => m[1]).filter(isId);
  // [module, name] of each import: main.define("y", ["module @a/b", "@variable"], (_, v) => v.import("x", "y", _))
  const importedSymbols = src => [...src.matchAll(/main\.define\("[^"]*",\s*\[\s*"module ([^"]+)"[^\]]*\][^)]*\)\s*=>\s*v\.import\("([^"]+)"/g)].filter(m => isId(m[1])).map(m => [m[1], m[2]]);
  const resolvesContentAtBoot = src => /\[[^\]]*"FileAttachment"/.test(src) || /lopecode\.contentSync\s*\(/.test(src) || /querySelectorAll\(\s*['"`][^'"`]*script/.test(src);
  const attachmentsOf = src => { const m = src.match(/const fileAttachments = new Map\(\[([\s\S]*?)\]\.map\(/); return m ? [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1]) : []; };
  // the cell names a block defines: $def's name, and main.define("x" on a receiver rooted at main
  const definedNames = src => {
    const out = new Set();
    for (const m of src.matchAll(/\$def\("[^"]*",\s*"((?:[^"\\]|\\.)*)"/g)) out.add(m[1]);
    let ast;
    try { ast = parse(src); } catch {
      for (const m of src.matchAll(/main\.define\("((?:[^"\\]|\\.)*)"/g)) if (!m[1].startsWith("module ")) out.add(m[1]);
      return out;
    }
    acorn_walk.simple(ast, { CallExpression(n) {
      const c = n.callee;
      if (c.type !== "MemberExpression" || c.computed || c.property.type !== "Identifier" || c.property.name !== "define") return;
      const arg = n.arguments[0];
      if (!arg || arg.type !== "Literal" || typeof arg.value !== "string" || arg.value.startsWith("module ")) return;
      let o = c.object;
      while (o && o.type !== "Identifier") o = o.type === "CallExpression" ? o.callee : o.type === "MemberExpression" ? o.object : null;
      if (o?.name === "main") out.add(arg.value);
    } });
    return out;
  };
  const patternNames = (node, out) => {
    if (!node) return;
    if (node.type === "Identifier") out.add(node.name);
    else if (node.type === "ObjectPattern") for (const p of node.properties) patternNames(p.type === "RestElement" ? p.argument : p.value, out);
    else if (node.type === "ArrayPattern") for (const e of node.elements) patternNames(e, out);
    else if (node.type === "AssignmentPattern") patternNames(node.left, out);
    else if (node.type === "RestElement") patternNames(node.argument, out);
  };
  const depOrigin = src => {
    const bridge = new Map();
    for (const m of src.matchAll(/main\.define\("((?:[^"\\]|\\.)*)",\s*\[\s*"module ([^"]+)"/g)) bridge.set(m[1], m[2]);
    const local = definedNames(src);
    return dep => bridge.has(dep) ? `imported from ${ bridge.get(dep) }` : local.has(dep) ? "a cell here" : BUILTINS.has(dep) ? "a stdlib builtin" : "nothing here defines it";
  };
  // each $def cell's inputs against its function's parameters and what its body references
  const depSkew = src => {
    const out = [];
    let ast;
    try { ast = parse(src); } catch { return out; }
    const fns = new Map();
    acorn_walk.simple(ast, { VariableDeclarator(n) {
      if (n.id.type !== "Identifier" || !n.init || (n.init.type !== "FunctionExpression" && n.init.type !== "ArrowFunctionExpression")) return;
      const params = (n.init.params || []).map(p => p.type === "Identifier" ? p.name : null);
      const optional = (n.init.params || []).map(p => p.type === "AssignmentPattern" || p.type === "RestElement");
      const refs = new Set(), bound = new Set();
      for (const p of n.init.params || []) patternNames(p, bound);
      let opaque = false;
      acorn_walk.ancestor(n.init.body ?? n.init, {
        Identifier(id, _s, anc) {
          const parent = anc[anc.length - 2];
          if (parent) {
            if (parent.type === "MemberExpression" && !parent.computed && parent.property === id) return;
            if (parent.type === "Property" && !parent.computed && !parent.shorthand && parent.key === id) return;
            if ((parent.type === "MethodDefinition" || parent.type === "PropertyDefinition") && !parent.computed && parent.key === id) return;
            if (parent.type === "LabeledStatement" || parent.type === "BreakStatement" || parent.type === "ContinueStatement") return;
          }
          if (id.name === "arguments" || id.name === "eval") opaque = true;
          refs.add(id.name);
        },
        VariableDeclarator(d) { patternNames(d.id, bound); },
        FunctionDeclaration(f) { if (f.id) bound.add(f.id.name); for (const p of f.params || []) patternNames(p, bound); },
        FunctionExpression(f) { if (f.id) bound.add(f.id.name); for (const p of f.params || []) patternNames(p, bound); },
        ArrowFunctionExpression(f) { for (const p of f.params || []) patternNames(p, bound); },
        ClassDeclaration(c) { if (c.id) bound.add(c.id.name); },
        ClassExpression(c) { if (c.id) bound.add(c.id.name); },
        CatchClause(c) { if (c.param) patternNames(c.param, bound); },
        ImportSpecifier(s) { bound.add(s.local.name); },
        ImportDefaultSpecifier(s) { bound.add(s.local.name); },
        ImportNamespaceSpecifier(s) { bound.add(s.local.name); }
      });
      fns.set(n.id.name, { params, optional, refs, bound, opaque });
    } });
    const originOf = depOrigin(src);
    const ident = x => typeof x === "string" && /^[A-Za-z_$][\w$]*$/.test(x);
    acorn_walk.simple(ast, { CallExpression(n) {
      if (n.callee.type !== "Identifier" || n.callee.name !== "$def") return;
      const [, nameNode, depsNode, fnNode] = n.arguments;
      if (!fnNode || fnNode.type !== "Identifier") return;
      const fn = fns.get(fnNode.name);
      if (!fn || fn.opaque) return;
      const inputs = depsNode?.type === "ArrayExpression" ? depsNode.elements.map(e => e?.type === "Literal" ? String(e.value) : null) : [];
      const cell = nameNode?.type === "Literal" && nameNode.value !== null ? String(nameNode.value) : "(anonymous)";
      inputs.forEach((dep, i) => {
        if (dep === null) return;
        const p = fn.params[i];
        if (!p) out.push({ kind: "unused-dep", detail: `${ cell } declares ${ dep } (${ originOf(dep) }) but has no parameter for it` });
        else if (!fn.refs.has(p)) out.push({ kind: "unused-dep", detail: `${ cell } declares ${ dep } (${ originOf(dep) }) but never uses it` });
      });
      const declared = new Set(inputs.filter(ident));
      inputs.forEach((dep, i) => {
        const p = fn.params[i];
        if (!ident(dep) || !ident(p) || dep === p || !declared.has(p)) return;
        out.push({ kind: "dep-mismatch", detail: `${ cell } input ${ i } is ${ dep } but its parameter there is ${ p }, which is input ${ inputs.indexOf(p) } -- every argument after ${ i } is off by a slot` });
      });
      for (let i = inputs.length; i < fn.params.length; i++) {
        if (fn.optional[i]) continue;
        const p = fn.params[i];
        if (p !== null && !fn.refs.has(p)) continue;
        out.push({ kind: "unbound-param", detail: `${ cell } parameter ${ i } (${ p ?? "a destructuring pattern" }) has no input at that position, so it is always undefined` });
      }
      const params = new Set(fn.params.filter(Boolean));
      for (const r of fn.refs)
        if (!params.has(r) && !fn.bound.has(r) && !AMBIENT.has(r) && !/^\$\d+$/.test(r))
          out.push({ kind: "undeclared-ref", detail: `${ cell } references ${ r }, which is not one of its inputs` });
    } });
    return out;
  };
  return html => {
    const problems = [], bs = scanBlocks(html).map(b => ({ ...b, content: content(b) })), ids = new Set(bs.map(b => b.id));
    const seen = new Set();
    for (const b of bs) { if (seen.has(b.id)) problems.push({ kind: "duplicate", detail: b.id }); seen.add(b.id); }
    const mods = bs.filter(isModuleBlock), deps = new Map();
    for (const b of mods) {
      try { parse(b.content); } catch (e) { problems.push({ kind: "syntax", detail: `${ b.id }: ${ String(e.message).split("\n")[0].slice(0, 120) }` }); continue; }
      deps.set(b.id, importsOf(b.content));
    }
    let conf = null;
    for (const b of bs.filter(b => b.id === "bootconf.json")) { try { conf = JSON.parse(b.content.trim()); break; } catch {} }
    if (!conf) problems.push({ kind: "bootconf", detail: "no parseable bootconf.json" });
    for (const m of conf?.mains ?? []) if (!ids.has(m)) problems.push({ kind: "missing-main", detail: `bootconf main ${ m } not embedded` });
    const token = String(conf?.hash ?? "").match(TOKEN);
    if (token) problems.push({ kind: "pairing-token", detail: `bootconf hash carries a pairing token (${ token[0].slice(1) }); remove '&cc=…' from it` });
    // only the closure that bootconf's mains reach runs at boot
    const reached = new Set(), queue = [...conf?.mains ?? []];
    while (queue.length) { const id = queue.pop(); if (reached.has(id) || !deps.has(id)) continue; reached.add(id); queue.push(...deps.get(id)); }
    const orderOf = new Map();
    bs.forEach((b, i) => { if (!orderOf.has(b.id)) orderOf.set(b.id, i); });
    const byId = new Map(mods.map(b => [b.id, b])), namesOf = new Map(mods.map(b => [b.id, definedNames(b.content)]));
    for (const [id, imports] of deps) {
      const live = reached.has(id), src = byId.get(id).content;
      for (const dep of imports) if (!ids.has(dep)) problems.push({ kind: live ? "missing-import" : "missing-import-lazy", detail: `${ id } imports ${ dep }` });
      for (const [dep, sym] of importedSymbols(src)) {
        const has = namesOf.get(dep);
        if (!has || has.has(sym) || BUILTINS.has(sym)) continue;
        problems.push({ kind: live ? "missing-export" : "missing-export-lazy", detail: `${ id } imports ${ sym } from ${ dep }, which does not define it` });
      }
      for (const p of depSkew(src)) problems.push({ kind: live ? p.kind : `${ p.kind }-lazy`, detail: `${ id }: ${ p.detail }` });
      for (const name of attachmentsOf(src)) {
        const attId = ids.has(`${ id }/${ encodeURIComponent(name) }`) ? `${ id }/${ encodeURIComponent(name) }` : ids.has(`${ id }/${ name }`) ? `${ id }/${ name }` : null;
        if (!attId) problems.push({ kind: live ? "missing-attachment" : "missing-attachment-lazy", detail: `${ id } needs ${ name }` });
        else if (orderOf.get(attId) > orderOf.get(id)) problems.push({ kind: "attachment-after-module", detail: `${ id }: ${ name } is emitted after its module block` });
      }
    }
    for (const b of bs) {
      const slash = b.id.lastIndexOf("/");
      if (slash < 0) continue;
      const owner = b.id.slice(0, slash);
      if (!byId.has(owner) || !resolvesContentAtBoot(byId.get(owner).content)) continue;
      if (orderOf.get(b.id) > orderOf.get(owner)) problems.push({ kind: "attachment-after-module", detail: `${ owner }: ${ b.id.slice(slash + 1) } is emitted after its module block` });
    }
    const uniq = new Map();
    for (const p of problems) uniq.set(p.kind + "\u0000" + p.detail, p);
    return [...uniq.values()];
  };
})()
)};
const _usage = function _usage(VERSION){return(
`lope ${ VERSION }: work with lopecode notebooks from the command line

usage: lope <command> [args]

  ls <addr> [--json]            what a notebook or module contains
  ls <nb.html|dir> --spec       the notebook spec JSON: md5 per module, imports both ways; one per notebook in a dir
  cat <addr> [-o path]          print a module, a cell, a file or a block
  unbundle <nb.html> [dir]      write a notebook as a directory of files
  bundle <dir> [-o nb.html] [--prerender]   write a directory back as a notebook
  diff <addr> <addr>            the cells that differ between two copies of a module
  check <nb.html> [--base b]    the static checks of a commit: imports, files, cell inputs, a pairing token
  outdated <nb.html> --from s   which modules are behind s: a directory of modules, a notebook or at://DID
  update <nb.html> [@mod…] --from s   take the newer ones
  publish <nb.html:@mod> --to dir     put a module into a directory of modules
  test <addr> [--filter s] …    run the test_* cells, without a browser (needs Bun)
  help [command]                this text, or one command's
  version                       print the version

<addr> is nb.html, nb.html:@user/module, nb.html:@user/module#cell,
nb.html:@user/module/file.csv, or nb.html:<any block id>, e.g. nb.html:bootconf.json`
)};
const _testReport = function _testReport(VERSION){return(
// A test run as a CTRF report (https://ctrf.io, the format of lopecode-dev's lope-tests.ts), and what
// changed against an earlier one. CTRF has no timeout status: it is "failed", with lopecodeState "timeout".
({
  ctrf: (notebook, run, { start, stop }) => {
    const count = s => run.results.filter(r => r.state === s).length;
    return {
      reportFormat: "CTRF", specVersion: "0.0.0", timestamp: new Date(start).toISOString(), generatedBy: "lope",
      results: {
        tool: { name: "lope", version: VERSION },
        summary: { tests: run.results.length, passed: count("passed"), failed: count("failed") + count("timeout"), skipped: count("skipped"), pending: 0, other: 0, start, stop },
        tests: run.results.map(r => ({
          name: r.name, status: r.state === "timeout" ? "failed" : r.state, duration: r.ms, suite: r.module,
          ...(r.detail ? { message: r.detail } : {}), extra: { lopecodeState: r.state }
        })),
        extra: { lopecode: { notebook, engine: run.engine, dom: run.dom, capabilities: run.capabilities, bootMs: run.bootMs, setupMs: run.setupMs, testsMs: run.testsMs, unnamed: run.unnamed } }
      }
    };
  },
  // a name can occur twice in a module: it passed when every cell of that name did
  compare: (before, now) => {
    const index = report => {
      const m = new Map();
      for (const t of report.results.tests) { const k = `${ t.suite }#${ t.name }`; m.set(k, [...m.get(k) ?? [], t.status]); }
      return m;
    };
    const a = index(before), b = index(now), passed = s => s.every(x => x === "passed");
    const out = { regressed: [], silenced: [], recovered: [], added: [], removed: [] };
    for (const [k, s] of a) {
      const n = b.get(k);
      if (!n) out.removed.push(k);
      else if (passed(s) && !passed(n)) (n.includes("failed") ? out.regressed : out.silenced).push(k);
      else if (!passed(s) && passed(n)) out.recovered.push(k);
    }
    for (const k of b.keys()) if (!a.has(k)) out.added.push(k);
    return out;
  }
})
)};
const _commands = function _commands(VERSION,usage,parseAddress,notebookInfo,moduleCells,scanBlocks,blockKinds,unbundle,bundleDir,spec,testReport,readSource,readModules,compareModules,updateModules,importsOfModule,diffCells,preflight,lopeHost){return(
(() => {
  const fs = lopeHost.fs;
  const kb = n => n < 1024 ? `${ n } B` : n < 1048576 ? `${ (n / 1024).toFixed(1) } KB` : `${ (n / 1048576).toFixed(1) } MB`;
  const flag = (args, name) => { const i = args.indexOf(name); if (i === -1) return undefined; const v = args[i + 1]; args.splice(i, 2); return v ?? ""; };
  const has = (args, name) => { const i = args.indexOf(name); if (i === -1) return false; args.splice(i, 1); return true; };
  const read = p => { try { return fs.readText(p); } catch (e) { throw new Error(`cannot read ${ p }: ${ e.code ?? e.message }`); } };
  // the rows of compareModules, with the modules that the notebook's sibling .json calls drafts marked so
  const withDrafts = (nb, rows) => {
    let text = null;
    try { text = /\.html$/.test(nb) ? fs.readText(nb.replace(/\.html$/, ".json")) : null; } catch {}
    const draft = JSON.parse(text)?.draft ?? [];
    return rows.map(r => r.state !== "current" && draft.includes(r.id) ? { ...r, state: "draft" } : r);
  };
  // the block and its kind (module, file, style, …)
  const findBlock = (html, id) => {
    const blocks = scanBlocks(html);
    const b = blocks.find(b => b.id === id) ?? blocks.find(b => b.id === id.replace(/\/([^/]+)$/, (_, n) => "/" + encodeURIComponent(n)));
    return b && Object.assign(b, { kind: blockKinds(blocks).get(b.id) });
  };
  // an unbundled path stays inside its directory: no "..", no absolute path, from a block id of a downloaded file
  const inside = p => !p.startsWith("/") && !p.split("/").includes("..");
  const cmds = {
    ls: {
      args: "<addr> [--json] | <nb.html|dir> --spec",
      help: "List a notebook's modules (with their files), what boots and the layout; or a module's cells and imports.\n--spec prints the notebook spec, the format of the sibling .json files in lopecode's notebooks/: title, bootconf, files, and per module its md5 hash, files, dependsOn and dependedBy. Given a directory, an array of them for every .html under it that has a module, sorted by path; a file that cannot be read is named on stderr and left out.",
      async run(args) {
        const json = has(args, "--json");
        const asSpec = has(args, "--spec");
        if (args.length !== 1) return null;
        if (asSpec) {
          if (json) return { code: 2, err: "lope ls: --spec and --json are two formats; give one" };
          if (parseAddress(args[0]).id) return { code: 2, err: `lope ls: --spec takes a notebook or a directory, not an address inside one: lope ls ${ parseAddress(args[0]).notebook } --spec` };
          const base = p => p.split("/").pop().replace(/\.html$/, "");
          let paths = null;
          try { paths = fs.list(args[0]); } catch {}
          if (!paths) return JSON.stringify(spec(base(args[0]), read(args[0])), null, 2);
          const dir = args[0].replace(/\/$/, "");
          const specs = [], skipped = [];
          for (const p of paths.filter(p => p.endsWith(".html")).sort()) {
            try { const s = spec(base(p), fs.readText(`${ dir }/${ p }`)); if (Object.keys(s.modules).length) specs.push(s); }
            catch (e) { skipped.push(`lope: skipped ${ dir }/${ p }: ${ e.message }`); }
          }
          return { out: JSON.stringify(specs, null, 2), err: skipped.join("\n") || undefined };
        }
        const a = parseAddress(args[0]);
        const html = (await readSource(a.notebook)).html;
        if (!a.id) {
          const info = notebookInfo(html);
          if (json) return JSON.stringify(info, null, 2);
          const lines = [`${ a.notebook }: ${ info.title ?? "(no title)" }`, `boots   ${ info.mains.join(", ") || "(nothing)" }`];
          if (info.hash) lines.push(`layout  ${ info.hash }`);
          lines.push(`modules (${ info.modules.length }):`);
          const w = Math.min(48, Math.max(...info.modules.map(m => m.id.length)));
          for (const m of info.modules.sort((x, y) => x.id < y.id ? -1 : 1)) {
            lines.push(`  ${ m.boots ? "*" : " " } ${ m.id.padEnd(w) }  ${ kb(m.bytes).padStart(9) }${ m.files.length ? `  ${ m.files.length } file${ m.files.length > 1 ? "s" : "" }` : "" }`);
            for (const f of m.files) lines.push(`      ${ f.name }  ${ kb(f.bytes) }  ${ f.mime }`);
          }
          if (info.unowned.length) lines.push(`blocks with no module: ${ info.unowned.join(", ") }`);
          lines.push(`(* boots)  style ${ info.style.length }, system ${ info.system.length }, blocks ${ info.blocks }`);
          return lines.join("\n");
        }
        const b = findBlock(html, a.id);
        if (!b) throw new Error(`${ a.notebook } has no block ${ a.id }`);
        if (b.kind !== "module") return { code: 1, err: `lope: ${ a.id } is a ${ b.kind } block, not a module; try: lope cat ${ args[0] }` };
        const { cells, imports } = await moduleCells(a.notebook, b.id, html);
        if (json) return JSON.stringify({ id: b.id, cells: cells.map(c => ({ name: c.name, pid: c.pid, inputs: c.inputs })), imports }, null, 2);
        const lines = [`${ b.id }: ${ cells.length } cells, ${ imports.length } imports`];
        for (const c of cells) lines.push(`  ${ c.name ?? `(anonymous ${ c.pid ?? "" })`.replace(" )", ")") }${ c.inputs.length ? `  <- ${ c.inputs.join(", ") }` : "" }`);
        for (const m of imports) lines.push(`  import ${ m.names.length ? `{${ m.names.join(", ") }} ` : "" }from ${ m.module }`);
        return lines.join("\n");
      }
    },
    cat: {
      args: "<addr> [-o path]",
      help: "Print a module's source, one cell's function, a file's bytes, or any block's text. -o writes to a file.",
      async run(args) {
        const o = flag(args, "-o");
        if (args.length !== 1) return null;
        const a = parseAddress(args[0]);
        if (!a.id) return { code: 2, err: "lope cat: give an address inside the notebook, e.g. nb.html:@user/module (lope ls nb.html lists them)" };
        const html = (await readSource(a.notebook)).html;
        const b = findBlock(html, a.id);
        if (!b) throw new Error(`${ a.notebook } has no block ${ a.id }`);
        let out;
        if (a.cell != null) {
          if (b.kind !== "module") return { code: 1, err: `lope cat: ${ a.id } is a ${ b.kind } block; only a module has cells` };
          const { cells } = await moduleCells(a.notebook, b.id, html);
          const c = cells.find(c => c.name === a.cell) ?? cells.find(c => c.pid === a.cell);
          if (!c) throw new Error(`${ b.id } has no cell ${ a.cell }`);
          out = String(c.fn);
        } else if (b.encoding === "base64") out = lopeHost.base64Decode(b.body.trim());
        else if (b.kind === "file") out = lopeHost.utf8Encode(b.body); // a text file's exact bytes, as contentSync serves them
        else out = b.body.replace(/^\n/, "").replace(/\n$/, "");
        if (o) { fs.write(o, out); return { err: `${ o }: ${ out.length } ${ typeof out === "string" ? "chars" : "bytes" }` }; }
        return { out };
      }
    },
    unbundle: {
      args: "<nb.html> [dir]",
      help: "Write the notebook as a directory: modules/, files/, style/, system/, lopecode.json. dir defaults to the file name without .html, and must be new or empty.",
      async run(args) {
        if (args.length < 1 || args.length > 2) return null;
        const [nb, given] = args;
        const dir = given ?? (/\.html?$/.test(nb) ? nb.replace(/\.html?$/, "") : null);
        if (!dir) return { code: 2, err: `lope unbundle: ${ nb } does not end in .html; give the directory: lope unbundle ${ nb } <dir>` };
        let existing = [];
        try { existing = fs.list(dir); } catch {}
        // bundle reads every file in the directory, so files left from an earlier unbundle would come back
        if (existing.length) return { code: 1, err: `lope unbundle: ${ dir } is not empty (${ existing.length } files); give an empty or new directory` };
        const files = unbundle(read(nb));
        const outside = files.filter(([p]) => !inside(p)).map(([p]) => p);
        if (outside.length) return { code: 1, err: `lope unbundle: refused, ${ outside.length } block ids would write outside ${ dir }: ${ outside.slice(0, 3).join(", ") }` };
        for (const [p, data] of files) fs.write(`${ dir }/${ p }`, data);
        const { unowned } = JSON.parse(files.find(([p]) => p === "lopecode.json")[1]);
        const note = unowned.length ? `\n${ unowned.length } file blocks belong to no module in the notebook and are left out (lopecode.json "unowned"); a browser save drops them too` : "";
        return { err: `${ dir }: ${ files.length } files${ note }` };
      }
    },
    bundle: {
      args: "<dir> [-o nb.html] [--prerender]",
      help: `Write a directory made by unbundle back as one notebook file, with exporter-3's page and block order. -o defaults to <dir>.html.
--prerender boots the built notebook headlessly (happy-dom, no browser) and writes a fresh prerender snapshot into the page.`,
      async run(args) {
        const o = flag(args, "-o"), prerender = has(args, "--prerender");
        if (args.length !== 1) return null;
        const dir = args[0].replace(/\/$/, "");
        const out = o || dir + ".html";
        const html = await bundleDir(dir, { prerender });
        fs.write(out, html);
        return { err: `${ out }: ${ html.length } chars${ prerender ? `, with prerender` : "" }` };
      }
    },
    diff: {
      args: "<addr> <addr> [--json]",
      help: "List the cells, imports and files that differ between two copies of a module. The second may leave the module out: lope diff a.html:@user/mod b.html. lope cat <addr>#cell prints one side of a cell.",
      async run(args) {
        const json = has(args, "--json");
        if (args.length !== 2) return null;
        const [a, b] = args.map(parseAddress);
        b.id ??= a.id;
        if (!a.id || a.cell || b.cell) return { code: 2, err: "lope diff: give a module, e.g. nb.html:@user/mod other.html" };
        const [p, q] = await Promise.all([a, b].map(async x => { const { html } = await readSource(x.notebook), m = readModules(html).get(x.id); if (!m) throw new Error(`${ x.notebook } has no module ${ x.id }`); return { html, files: m.files }; }));
        const d = diffCells(await moduleCells(a.notebook, a.id, p.html), await moduleCells(b.notebook, b.id, q.html));
        d.files = [...new Set([...p.files.keys(), ...q.files.keys()])].filter(n => p.files.get(n)?.hash !== q.files.get(n)?.hash);
        if (json) return JSON.stringify(d, null, 2);
        const lines = [["changed", d.changed], [`only in ${ a.notebook }`, d.removed], [`only in ${ b.notebook }`, d.added], [`imported only in ${ a.notebook }`, d.importsRemoved], [`imported only in ${ b.notebook }`, d.importsAdded], ["files", d.files]]
          .filter(([, l]) => l.length).map(([k, l]) => `${ k } (${ l.length }): ${ l.join(", ") }`);
        return lines.join("\n") || "nothing differs";
      }
    },
    outdated: {
      args: "<nb.html> --from <dir|nb.html|at://DID> [--json]",
      help: `Compare the notebook's modules with the same modules in a source. Modules the source does not have are not listed.
With a directory of modules (lope publish makes one), which keeps the hashes of earlier versions, or at://DID, the
com.lopecode.module records of that repo (the newest of an id is the latest, and the records its prev names the earlier):
  old        the notebook has a version the source had before; lope update takes the newer one
  changed    it has a version the source never had: changed here, or in a copy of it
With a notebook, which keeps none, a difference is only: differs.
  draft      the notebook's sibling .json names it in "draft": [ids]: meant to be different, so not listed
A record names no state: from at://DID, a file that is neither the latest nor an earlier version is taken for the
notebook's own, and not listed.
Exit code 3 when a module is listed.`,
      async run(args) {
        const json = has(args, "--json"), from = flag(args, "--from");
        if (args.length !== 1 || !from) return null;
        const html = read(args[0]), rows = withDrafts(args[0], compareModules(html, await readSource(from, html)));
        const out = rows.filter(r => r.state !== "current" && r.state !== "draft"), drafts = rows.filter(r => r.state === "draft").length, code = out.length ? 3 : 0;
        if (json) return { out: JSON.stringify(rows, null, 2), code };
        const w = Math.max(0, ...out.map(r => r.id.length));
        return { out: [...out.map(r => `${ r.state.padEnd(8) } ${ r.id.padEnd(w) }  ${ r.what.join(", ") }`), `${ rows.length } modules also in ${ from }: ${ rows.length - out.length - drafts } current, ${ out.length } not${ drafts ? `, ${ drafts } draft` : "" }`].join("\n"), code };
      }
    },
    update: {
      args: "<nb.html> [@user/mod…] --from <dir|nb.html|at://DID> [--files] [--dry-run] [-o out.html]",
      help: `Replace the notebook's old modules (see lope outdated) with the source's, all together, and add what they import that the notebook lacks. Nothing else in the file changes.
With no module named, only those that are "old" are taken. A "changed", "differs" or "draft" module is replaced only when it is named, and what it held is lost.
--files takes only the files that the named modules lack or have an earlier version of, and leaves their code.
A file the source lists as state, such as saved settings, is kept. When a new version imports a module that neither has, nothing is written (exit 1): put that module into the source, or name the modules to take.`,
      async run(args) {
        const from = flag(args, "--from"), o = flag(args, "-o"), dry = has(args, "--dry-run"), filesOnly = has(args, "--files");
        const [nb, ...named] = args;
        if (filesOnly && !named.length) return { code: 2, err: "lope update: --files needs the modules by name" };
        if (!nb || !from || named.some(n => n.startsWith("-"))) return null;
        const html = read(nb), source = await readSource(from, html), rows = withDrafts(nb, compareModules(html, source));
        for (const n of named) if (!rows.some(r => r.id === n)) throw new Error(`${ n } is not in both ${ nb } and ${ from }`);
        const take = rows.filter(r => r.state !== "current" && (named.length ? named.includes(r.id) : r.state === "old"));
        const left = named.length ? [] : rows.filter(r => r.state !== "current" && r.state !== "old" && r.what.length);
        const u = await updateModules(html, source, take.map(r => r.id), filesOnly);
        if (u.refused.length) return { code: 1, err: [...u.refused.map(r => `refused ${ r.id }: it imports ${ r.missing.join(", ") }, which neither ${ nb } nor ${ from } has`), "nothing was written"].join("\n") };
        if (!dry && (u.html !== html || o)) fs.write(o ?? nb, u.html);
        const lines = [
          ...u.updated.map(id => `${ dry ? "would update" : "updated" } ${ id }`),
          ...u.added.map(id => `${ dry ? "would add" : "added" } ${ id }, which they import`),
          ...left.map(r => `left ${ r.id }: ${ r.state } (${ r.what.join(", ") }); name it to replace it`),
          `${ u.updated.length } updated, ${ u.added.length } added, ${ left.length } left`];
        return lines.join("\n");
      }
    },
    publish: {
      args: "<nb.html:@user/mod> --to <dir> [--base <hash>] [--drop <file>,…] [--revert] [--dry-run]",
      help: `Put the notebook's copy of a module, with its files, into a directory of modules, as its latest version: @user/mod.js, @user/mod.json and @user/mod/<files>. The directory is made when it does not exist. The version it replaces is added to the list of earlier ones in @user/mod.json, which is how lope outdated knows an old copy.

To replace a version, say which one your copy was made from; when that is not the latest any more, somebody changed the module since, and nothing is written:
  --base <hash>     the hash of the module before you changed it (lope ls --spec), or its first 8 characters or more. It covers the code, not the files
Refused as well, unless you ask for it:
  --revert          the code or a file is one of the earlier versions: make it the latest again. Needs no --base when the code is one
  --drop <file>,…   the copy lacks files that the latest has: take them out`,
      async run(args) {
        const to = flag(args, "--to")?.replace(/\/$/, ""), dry = has(args, "--dry-run"), revert = has(args, "--revert"), given = flag(args, "--base"), drop = (flag(args, "--drop") ?? "").split(",");
        if (args.length !== 1 || !to) return null;
        const a = parseAddress(args[0]);
        if (!a.id || a.cell) return { code: 2, err: "lope publish: give one module, e.g. nb.html:@user/mod" };
        const m = readModules(read(a.notebook)).get(a.id);
        if (!m) throw new Error(`${ a.notebook } has no module ${ a.id }`);
        if (!/^@[^/]+\/[^/]+$/.test(m.id)) throw new Error(`${ m.id } is not a @user/name module`);
        const base = `${ to }/${ m.id }`;
        const names = [...m.files.keys()];
        if (names.some(n => !inside(n))) throw new Error(`${ m.id } has a file that would be written outside ${ base }`);
        const text = p => { try { return fs.readText(p); } catch { return null; } };
        const no = why => ({ code: 1, err: `lope publish: ${ why }. Nothing was written` });
        const old = JSON.parse(text(`${ base }.json`)), state = old?.state ?? [];
        if (!old && text(`${ base }.js`) != null) return no(`${ base }.js is there without a .json, so ${ to } is not a directory of modules that lope made`);
        const files = {}, writes = [], back = old?.versions.includes(m.hash) ? ["its code"] : [];
        for (const n of names) {
          const f = m.files.get(n), was = old?.files?.[n];
          if (was && (state.includes(n) || was.hash === f.hash)) { files[n] = was; continue; }
          if (was?.was?.includes(f.hash)) back.push(n);
          files[n] = { mime: f.mime, hash: f.hash, ...(was ? { was: [...(was.was ?? []).filter(h => h !== f.hash), was.hash] } : {}) };
          writes.push([`${ base }/${ n }`, f.bytes]);
        }
        for (const n of state) if (!files[n] && old.files?.[n]) files[n] = old.files[n];
        const gone = Object.keys(old?.files ?? {}).filter(n => !files[n]);
        if (old && old.hash === m.hash && !writes.length && !gone.length) return { err: `${ base }: already the latest` };
        if (back.length && !revert) return no(`${ back.join(", ") } in ${ a.notebook } is an earlier version of ${ m.id }: ${ back[0] === "its code" ? "take the latest" : "take the latest files and keep the code" } with lope update ${ a.notebook } ${ m.id } --from ${ to }${ back[0] === "its code" ? "" : " --files" }, or use --revert to make the earlier one the latest for all`);
        if (old && back[0] !== "its code") {
          if (!given) return no(`${ to } has a version of ${ m.id } already. Give --base, the hash of the version that ${ a.notebook } had before it was changed`);
          if (given.length < 8 || !old.hash.startsWith(given)) {
            const i = given.length < 8 ? -1 : old.versions.findIndex(h => h.startsWith(given));
            return no(i === -1 ? `${ given } is no version of ${ m.id } in ${ to }` : `${ m.id } was changed ${ old.versions.length - i } times since ${ given }. Bring those changes into ${ a.notebook } first (lope diff ${ a.notebook }:${ m.id } ${ to }), then give --base ${ old.hash.slice(0, 12) }`);
          }
        }
        const fresh = old ? Object.keys(files).filter(n => !old.files?.[n]) : [];
        const missing = gone.filter(n => !drop.includes(n));
        if (missing.length) return no(`${ a.notebook } lacks files of ${ m.id }: ${ missing.join(", ") }. Add them, or take them out with --drop ${ missing.join(",") }`);
        const deps = [...new Set(importsOfModule(m.source))];
        const spec = { hash: m.hash, ...(deps.length ? { dependsOn: deps } : {}), ...(Object.keys(files).length ? { files } : {}), ...(state.length ? { state } : {}), versions: [...(old?.versions ?? []).filter(h => h !== m.hash), ...(old && old.hash !== m.hash ? [old.hash] : [])] };
        writes.push([`${ base }.js`, m.source + "\n"], [`${ base }.json`, JSON.stringify(spec, null, 2) + "\n"]);
        if (!dry) for (const [p, data] of writes) fs.write(p, data);
        return { err: `${ base }: ${ dry ? "would be " : "" }${ old ? `version ${ spec.versions.length + 1 }` : "a new module" }, ${ writes.length } files written${ fresh.length ? `; now also has ${ fresh.join(", ") }` : "" }${ gone.length ? `; no longer has ${ gone.join(", ") }: delete ${ gone.map(n => `${ base }/${ n }`).join(", ") }` : "" }` };
      }
    },
    test: {
      args: "<addr> [--filter s] [--hash h] [--boot @a,@b] [--setup file.js] [--timeout ms] [--report f] [--baseline f] [--json] [--without c,…] [--gc ms] [--verbose]",
      help: `Run the test_* cells of a notebook, of one module (nb.html:@user/mod) or one cell (nb.html:@user/mod#test_x), without a browser. Needs Bun.
A test passes when its cell has a value, fails when it throws, and is skipped when the value is "skipped: <why>". Its latest outcome counts.
The time of a test is from the end of boot and setup to its outcome, so it is 0 for a cell that settled during boot.

  --filter s        only tests whose name contains s
  --hash h          location.hash, e.g. to arm suites that a hash flag turns on; default: the notebook's layout
  --boot @a,@b      boot only these modules and what they import, in place of the notebook's list
  --setup file.js   a module whose default export, async (runtime, page) => …, is awaited after boot and before
                    the tests: to wait for work a page goes on with after it loads, or to set a view. page is its
                    global object. If it throws, no test runs
  --timeout ms      for each test, from the end of boot and setup (default 10000). It does not end a boot, a
                    setup or a loop that never yields
  --report f        write a CTRF JSON report
  --baseline f      list what changed against an earlier report; a test that stopped passing is a
                    failure, one that is gone is only named
  --json            print the CTRF report, not the text
  --without c,…     remove a capability of the host, as a control (the summary lists them)
  --gc ms           a full garbage collection every ms, to bring out faults that depend on it
  --verbose         the notebook's console and the host's log, on stderr

Exit code 3 when a test failed or timed out, or --baseline found a regression.`,
      async run(args) {
        const opt = { timeout: 10000, gc: 0, without: [], verbose: false };
        const bad = m => ({ code: 2, err: `lope test: ${ m }` });
        const list = s => s.split(",").filter(Boolean);
        const rest = [];
        for (let i = 0; i < args.length; i++) {
          const a = args[i];
          if (!a.startsWith("--")) { rest.push(a); continue; }
          const name = a.slice(2);
          if (name === "json" || name === "verbose") { opt[name] = true; continue; }
          if (!["filter", "hash", "boot", "setup", "timeout", "report", "baseline", "without", "gc"].includes(name)) return bad(`no option ${ a }`);
          const v = args[++i];
          if (v === undefined || v === "") return bad(`${ a } needs a value`);
          if (name === "timeout" || name === "gc") { opt[name] = Number(v); if (!(opt[name] > 0)) return bad(`${ a } takes milliseconds, not ${ v }`); }
          else if (name === "boot") opt.boot = list(v);
          else if (name === "without") opt.without.push(...list(v));
          else opt[name] = v;
        }
        if (rest.length !== 1) return null;
        const { report, baseline, json, ...config } = opt;
        const { notebook, id, cell } = parseAddress(rest[0]);
        const modules = notebookInfo(read(notebook)).modules.map(m => m.id);
        for (const m of [...id ? [id] : [], ...config.boot ?? []]) if (!modules.includes(m)) throw new Error(`${ notebook } has no module ${ m }`);
        // before the run, which can take minutes
        let before;
        if (baseline) {
          try { before = JSON.parse(read(baseline)); } catch (e) { throw new Error(`${ baseline }: ${ e.message }`); }
          if (!Array.isArray(before?.results?.tests)) throw new Error(`${ baseline } is not a CTRF report`);
        }
        const start = Date.now();
        const run = await lopeHost.runTests({ notebook, module: id, cell, ...config });
        if (run.error) return { code: run.code, err: `lope test: ${ run.error }` };
        const ctrf = testReport.ctrf(notebook, run, { start, stop: Date.now() });
        const change = before && testReport.compare(before, ctrf);
        if (change) ctrf.results.extra.lopecode.baseline = { file: baseline, ...change };
        if (report) fs.write(report, JSON.stringify(ctrf, null, 2));
        const failed = run.results.some(r => r.state === "failed" || r.state === "timeout") || !!change && change.regressed.length + change.silenced.length > 0;
        const code = failed ? 3 : 0;
        if (json) return { out: JSON.stringify(ctrf, null, 2), code };
        const s = ms => `${ (ms / 1000).toFixed(1) } s`;
        const n = state => run.results.filter(r => r.state === state).length;
        const TAG = { failed: "FAIL", timeout: "TIMEOUT", skipped: "SKIP" };
        const lines = run.results.filter(r => r.state !== "passed").map(r => `${ TAG[r.state] } ${ r.module }#${ r.name } (${ s(r.ms) })${ r.detail ? `: ${ r.detail.replace(/\s+/g, " ").slice(0, 240) }` : "" }`);
        if (change) {
          const NAMES = { regressed: "regressed", silenced: "now skipped", recovered: "now passing", added: "new", removed: "gone" };
          lines.push(`against ${ baseline }: ${ Object.entries(NAMES).map(([k, l]) => `${ change[k].length } ${ l }`).join(", ") }`);
          for (const k of ["regressed", "silenced", "recovered", "removed"]) for (const t of change[k]) lines.push(`  ${ NAMES[k] }: ${ t }`);
        }
        lines.push(`lope ${ VERSION }, ${ run.engine }, ${ run.dom }; host capabilities: ${ run.capabilities.join(", ") || "none" }${ config.without.length ? `; removed: ${ config.without.join(", ") }` : "" }`);
        if (run.unnamed) lines.push(`not run: ${ run.unnamed } test cells in modules that the notebook makes while it runs`);
        lines.push(`boot ${ s(run.bootMs) }${ config.setup ? `, setup ${ s(run.setupMs) }` : "" }, tests ${ s(run.testsMs) }`);
        lines.push(`${ n("passed") } passed, ${ n("failed") } failed, ${ n("timeout") } timed out, ${ n("skipped") } skipped`);
        return { out: lines.join("\n"), code };
      }
    },
    check: {
      args: "<nb.html> [--base <base.html>] [--json]",
      help: `Check a notebook as a lopebooks commit does, statically, with no browser: every module block parses, every import, main and
file attachment is embedded, each cell's inputs match what its body uses, and bootconf's hash holds no pairing token.
A finding in a module that bootconf's mains do not reach ends in -lazy: it never runs at boot, and does not fail.
  --base <base.html>  the notebook this one was made from: a finding it has as well is old, and does not fail
  --json              { notebook, base?, findings: [{ kind, detail, fails }], failing }
Exit code 3 when a finding fails.`,
      async run(args) {
        const json = has(args, "--json"), base = flag(args, "--base");
        if (args.length !== 1 || base === "") return null;
        const key = p => `${ p.kind }\u0000${ p.detail }`;
        const had = base == null ? new Set() : new Set(preflight(read(base)).map(key));
        const findings = preflight(read(args[0])).map(p => ({ ...p, fails: !p.kind.endsWith("-lazy") && !had.has(key(p)) }));
        const failing = findings.filter(f => f.fails).length, code = failing ? 3 : 0;
        if (json) return { out: JSON.stringify({ notebook: args[0], ...(base != null ? { base } : {}), findings, failing }, null, 2), code };
        const w = Math.max(0, ...findings.map(f => f.kind.length));
        const lines = findings.map(f => `${ f.fails ? (base != null ? "NEW " : "FAIL") : "    " } ${ f.kind.padEnd(w) }  ${ f.detail }`);
        lines.push(`${ findings.length } findings, ${ failing } failing${ base != null ? `, ${ findings.filter(f => had.has(key(f))).length } also in ${ base }` : "" }`);
        return { out: lines.join("\n"), code };
      }
    },
    version: { args: "", help: "Print the version.", async run(args) { return args.length ? null : VERSION; } },
    help: {
      args: "[command]",
      help: "Print the usage, or one command's.",
      async run(args) {
        if (!args.length) return usage;
        const c = cmds[args[0]];
        return c ? `usage: lope ${ args[0] } ${ c.args }\n\n${ c.help }` : { code: 2, err: `lope: no command ${ args[0] }\n\n${ usage }` };
      }
    }
  };
  return cmds;
})()
)};
const _main = function _main(argv,commands,usage){return(
(async () => {
  const [cmd, ...args] = argv;
  if (!cmd || cmd === "-h" || cmd === "--help") return cmd ? usage : { err: usage, code: 2 };
  if (cmd === "--version" || cmd === "-v") return commands.version.run([]);
  const c = commands[cmd];
  if (!c) return { code: 2, err: `lope: no command ${ cmd }\n\n${ usage }` };
  if (args.includes("-h") || args.includes("--help")) return `usage: lope ${ cmd } ${ c.args }\n\n${ c.help }`;
  const r = await c.run([...args]);
  return r ?? { code: 2, err: `usage: lope ${ cmd } ${ c.args }` };
})()
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));
  $def("_scanBlocks", "scanBlocks", [], _scanBlocks);
  $def("_unattr", "unattr", [], _unattr);
  $def("_unbundle", "unbundle", ["scanBlocks","blockKinds","unattr","diskDataUrl","lopeHost"], _unbundle);
  $def("_bundleDir", "bundleDir", ["bundle","lopeHost"], _bundleDir);
  $def("_VERSION", "VERSION", [], _VERSION);
  $def("_parseAddress", "parseAddress", [], _parseAddress);
  $def("_blockKinds", "blockKinds", [], _blockKinds);
  $def("_notebookInfo", "notebookInfo", ["scanBlocks","blockKinds"], _notebookInfo);
  $def("_moduleCells", "moduleCells", ["lopeHost"], _moduleCells);
  $def("_spec", "spec", ["extractModuleInfo","lopeHost"], _spec);
  $def("_testReport", "testReport", ["VERSION"], _testReport);
  $def("_readSource", "readSource", ["lopeHost","readModules"], _readSource);
  $def("_readModules", "readModules", ["scanBlocks","blockKinds","lopeHost"], _readModules);
  $def("_compareModules", "compareModules", ["readModules"], _compareModules);
  $def("_importsOfModule", "importsOfModule", ["extractModuleInfo"], _importsOfModule);
  $def("_updateModules", "updateModules", ["scanBlocks","readModules","importsOfModule","lopemodule"], _updateModules);
  $def("_diffCells", "diffCells", [], _diffCells);
  $def("_preflight", "preflight", ["acorn","acorn_walk","scanBlocks"], _preflight);
  $def("_usage", "usage", ["VERSION"], _usage);
  $def("_commands", "commands", ["VERSION","usage","parseAddress","notebookInfo","moduleCells","scanBlocks","blockKinds","unbundle","bundleDir","spec","testReport","readSource","readModules","compareModules","updateModules","importsOfModule","diffCells","preflight","lopeHost"], _commands);
  $def("_main", "main", ["argv","commands","usage"], _main);
  main.define("bundle", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("bundle", _));
  main.define("lopemodule", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("lopemodule", _));
  main.define("diskDataUrl", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("diskDataUrl", _));
  main.define("module @tomlarkworthy/observablejs-toolchain", async () => runtime.module((await import("/@tomlarkworthy/observablejs-toolchain.js?v=4")).default));
  main.define("extractModuleInfo", ["module @tomlarkworthy/observablejs-toolchain", "@variable"], (_, v) => v.import("extractModuleInfo", _));
  main.define("module @tomlarkworthy/acorn-8-11-3", async () => runtime.module((await import("/@tomlarkworthy/acorn-8-11-3.js?v=4")).default));
  main.define("acorn", ["module @tomlarkworthy/acorn-8-11-3", "@variable"], (_, v) => v.import("acorn", _));
  main.define("acorn_walk", ["module @tomlarkworthy/acorn-8-11-3", "@variable"], (_, v) => v.import("acorn_walk", _));
  return main;
}
