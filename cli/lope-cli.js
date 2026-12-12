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
      out.push({ id: m[1], mime: attr("data-mime"), encoding: attr("data-encoding"), body: html.slice(gt + 1, close), start: at, end });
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
async dir => {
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
  const prerenderHTML = read("prerender.html");
  return bundle({
    mains: new Map(json.mains.map(m => [m, true])),
    specs,
    system,
    bootloaderSource: read("bootloader.js"),
    options: {
      style, hash: json.hash, headless: json.headless, tick: json.tick, tickDelayMs: json.tickDelayMs,
      prerender: json.prerender, prerenderHTML, bootloader: json.bootloader,
      title: json.title, description: json.description, image: json.image, metas: json.metas, head: json.head
    }
  });
}
)};
const _VERSION = function _VERSION(){return(
"0.2.0"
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
async (notebook, id) => {
  const define = await lopeHost.importFrom(notebook, id);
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
const _usage = function _usage(VERSION){return(
`lope ${ VERSION }: work with lopecode notebooks from the command line

usage: lope <command> [args]

  ls <addr> [--json]            what a notebook or module contains
  ls <nb.html|dir> --spec       the notebook spec JSON: md5 per module, imports both ways; one per notebook in a dir
  cat <addr> [-o path]          print a module, a cell, a file or a block
  unbundle <nb.html> [dir]      write a notebook as a directory of files
  bundle <dir> [-o nb.html]     write a directory back as a notebook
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
const _commands = function _commands(VERSION,usage,parseAddress,notebookInfo,moduleCells,scanBlocks,blockKinds,unbundle,bundleDir,spec,testReport,lopeHost){return(
(() => {
  const fs = lopeHost.fs;
  const kb = n => n < 1024 ? `${ n } B` : n < 1048576 ? `${ (n / 1024).toFixed(1) } KB` : `${ (n / 1048576).toFixed(1) } MB`;
  const flag = (args, name) => { const i = args.indexOf(name); if (i === -1) return undefined; const v = args[i + 1]; args.splice(i, 2); return v ?? ""; };
  const has = (args, name) => { const i = args.indexOf(name); if (i === -1) return false; args.splice(i, 1); return true; };
  const read = p => { try { return fs.readText(p); } catch (e) { throw new Error(`cannot read ${ p }: ${ e.code ?? e.message }`); } };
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
        const html = read(a.notebook);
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
        const { cells, imports } = await moduleCells(a.notebook, b.id);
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
        const html = read(a.notebook);
        const b = findBlock(html, a.id);
        if (!b) throw new Error(`${ a.notebook } has no block ${ a.id }`);
        let out;
        if (a.cell != null) {
          if (b.kind !== "module") return { code: 1, err: `lope cat: ${ a.id } is a ${ b.kind } block; only a module has cells` };
          const { cells } = await moduleCells(a.notebook, b.id);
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
      args: "<dir> [-o nb.html]",
      help: "Write a directory made by unbundle back as one notebook file, with exporter-3's page and block order. -o defaults to <dir>.html.",
      async run(args) {
        const o = flag(args, "-o");
        if (args.length !== 1) return null;
        const dir = args[0].replace(/\/$/, "");
        const out = o || dir + ".html";
        const html = await bundleDir(dir);
        fs.write(out, html);
        return { err: `${ out }: ${ html.length } chars` };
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
  $def("_usage", "usage", ["VERSION"], _usage);
  $def("_commands", "commands", ["VERSION","usage","parseAddress","notebookInfo","moduleCells","scanBlocks","blockKinds","unbundle","bundleDir","spec","testReport","lopeHost"], _commands);
  $def("_main", "main", ["argv","commands","usage"], _main);
  main.define("bundle", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("bundle", _));
  main.define("diskDataUrl", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("diskDataUrl", _));
  main.define("module @tomlarkworthy/observablejs-toolchain", async () => runtime.module((await import("/@tomlarkworthy/observablejs-toolchain.js?v=4")).default));
  main.define("extractModuleInfo", ["module @tomlarkworthy/observablejs-toolchain", "@variable"], (_, v) => v.import("extractModuleInfo", _));
  return main;
}
