// Engine-neutral boot of a lopecode notebook as a CLI. An engine adapter supplies `host`:
//   { argv, notebookHtml, readText(path), gunzip(u8) -> u8, print(s), printErr(s), exit(code),
//     writeOut(u8), importId(key) -> Promise<namespace>, base64Decode?(s) -> u8, utf8Decode?(u8) -> s,
//     md5?(string|u8) -> hex, base64Encode?(u8) -> s, runTests?(config) -> Promise<result> (headless/run-tests.js), prerender?(html) -> Promise<{prerenderHTML}|{error,code}> (headless/render-prerender.js), fs?: { readText(p), readBytes(p) -> u8, write(p, string|u8) (makes parents), list(dir) -> relative file paths } }
// importId must route through globalThis.__lope
// and its module loader must call __lope.resolve(spec, parentKey) and __lope.source(key).
import { blocks } from "./blocks.js";

export async function boot(host) {
  installPlatform(host);
  if (host.utf8Decode) utf8.decode = host.utf8Decode;
  const b64 = host.base64Decode ?? base64Decode;
  const registries = [];
  const mount = (html) => {
    const reg = new Map();
    for (const b of blocks(html)) {
      const attr = (n) => new RegExp(`${n}="([^"]*)"`).exec(b.attrs)?.[1];
      reg.set(b.id, { mime: attr("data-mime"), enc: (attr("data-encoding") || "text").toLowerCase(), text: b.content });
    }
    registries.push(reg);
    return registries.length - 1;
  };
  const split = (key) => {
    const m = /^lope-nb\/(\d+)\/(.*)$/.exec(key);
    return m ? [Number(m[1]), m[2]] : [0, key];
  };
  const bytesOf = (b) => (b.enc === "text" ? utf8.encode(b.text) : b64(b.text));

  globalThis.window.lopecode = {
    contentSync(id) {
      for (const reg of registries) {
        const b = reg.get(id);
        if (b) return b.mime ? { status: 200, mime: b.mime, bytes: bytesOf(b) } : { status: 415 };
      }
      return { status: 404 };
    },
  };

  globalThis.__lope = {
    resolve(spec, parentKey) {
      if (spec.startsWith("blob:lope/")) return spec;
      if (spec.startsWith("lope-nb/")) return spec;
      const [nb] = parentKey ? split(parentKey) : [0];
      const id = spec.replace(/^\//, "").replace(/\?.*$/, "");
      for (const cand of [spec, id, id.replace(/\.js$/, "")]) if (registries[nb]?.has(cand)) return `lope-nb/${nb}/${cand}`;
      return null;
    },
    source(key) {
      if (key.startsWith("blob:lope/")) return utf8.decode(blobBytes(key));
      const [nb, id] = split(key);
      const b = registries[nb]?.get(id);
      if (!b) throw new Error(`no block ${id}`);
      let bytes = bytesOf(b);
      if (b.enc.includes("gzip")) bytes = host.gunzip(bytes);
      return utf8.decode(bytes);
    },
  };

  const cli = mount(host.notebookHtml);
  // a script block a cell appends to the document joins the CLI notebook's blocks (the bootloader adds stdlib so)
  const onAppend = (el) => {
    if (el.tagName === "script" && el.id) registries[cli].set(el.id, { mime: el.attrs["data-mime"], enc: (el.attrs["data-encoding"] || "text").toLowerCase(), text: el.textContent });
    return el;
  };
  globalThis.document ??= {
    createElement: (tagName) => ({ tagName, attrs: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; } }),
    body: { appendChild: onAppend },
    head: { appendChild: onAppend },
    querySelector: () => null,
  };
  // exporter-3's lopemodule names CSS as an input; it is only used when querySelector finds a legacy block
  globalThis.CSS ??= { escape: (s) => String(s) };
  const bootconf = JSON.parse(registries[cli].get("bootconf.json").text);
  const runtimeId = [...registries[cli].keys()].find((k) => k.startsWith("@observablehq/runtime@"));
  const { Runtime } = await host.importId(`lope-nb/${cli}/${runtimeId}`);
  const lopeHost = {
    fs: host.fs,
    md5: host.md5,
    runTests: host.runTests,
    prerender: host.prerender,
    base64Decode: b64,
    utf8Encode: (str) => utf8.encode(str),
    base64Encode: host.base64Encode,
    // html: the notebook's text, when the caller has it (a directory of modules has no file to read)
    async importFrom(path, id, html) {
      const nb = mount(html ?? host.readText(path));
      if (!registries[nb].has(id)) throw new Error(`${path} has no module ${id}`);
      return (await host.importId(`lope-nb/${nb}/${id}`)).default;
    },
  };
  const runtime = new Runtime({ argv: host.argv, lopeHost });
  const bootloader = runtime.module((await host.importId(`lope-nb/${cli}/@tomlarkworthy/bootloader`)).default, () => undefined);
  runtime.fileAttachments = (await bootloader.value("stdlib")).FileAttachments;
  const entry = bootconf.mains[0];
  const module = runtime.module((await host.importId(`lope-nb/${cli}/${entry}`)).default, () => undefined);
  // main resolves to a string (printed, exit 0) or { out?: string | Uint8Array, err?: string, code?: number }
  try {
    const r = await module.value("main");
    const { out, err, code = 0 } = typeof r === "object" && r !== null ? r : { out: String(r) };
    if (out instanceof Uint8Array) host.writeOut(out);
    else if (out != null && out !== "") host.print(out);
    if (err) host.printErr(err);
    host.exit(code);
  } catch (e) {
    host.printErr(`lope: ${e?.message ?? e}`);
    host.exit(1);
  }
}

// --- the browser surface lopecode modules assume, held as bytes so a module loader can read it synchronously
const blobStore = new Map();
let blobCount = 0;
const blobBytes = (url) => {
  const b = blobStore.get(url);
  if (!b) throw new Error(`no blob ${url}`);
  return b._bytes;
};

const utf8 = {
  encode: (s) => (globalThis.TextEncoder ? new TextEncoder().encode(s) : utf8Encode(s)),
  decode: (u8) => (globalThis.TextDecoder ? new TextDecoder().decode(u8) : utf8Decode(u8)),
};

function installPlatform(host) {
  const g = globalThis;
  g.window ??= g;
  g.queueMicrotask ??= (f) => Promise.resolve().then(f);
  g.TextEncoder ??= class { encode(s) { return utf8Encode(s); } };
  g.TextDecoder ??= class { decode(u8) { return utf8Decode(u8 instanceof Uint8Array ? u8 : new Uint8Array(u8)); } };

  const toBytes = (p) =>
    p instanceof LBlob ? p._bytes
    : p instanceof Uint8Array ? p
    : p instanceof ArrayBuffer ? new Uint8Array(p)
    : ArrayBuffer.isView(p) ? new Uint8Array(p.buffer, p.byteOffset, p.byteLength)
    : utf8.encode(String(p));
  class LBlob {
    constructor(parts = [], opts = {}) {
      const chunks = parts.map(toBytes);
      this._bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      let o = 0;
      for (const c of chunks) { this._bytes.set(c, o); o += c.length; }
      this.type = opts.type || "";
    }
    get size() { return this._bytes.length; }
    async arrayBuffer() { return this._bytes.slice().buffer; }
    async bytes() { return this._bytes.slice(); }
    async text() { return utf8.decode(this._bytes); }
    stream() { return new LStream(this._bytes); }
  }
  class LStream {
    constructor(bytes) { this._p = Promise.resolve(bytes); }
    pipeThrough(t) { return new LStream(this._p.then((b) => t._transform(b))); }
  }
  class LDecompressionStream {
    constructor(format) { if (format !== "gzip") throw new Error(`DecompressionStream: ${format} unsupported`); }
    _transform(b) { return host.gunzip(b); }
  }
  class LResponse {
    constructor(body) { this.body = body instanceof LStream ? body : new LStream(body == null ? new Uint8Array() : toBytes(body)); this.ok = true; this.status = 200; }
    async arrayBuffer() { return (await this.body._p).slice().buffer; }
    async blob() { return new LBlob([await this.body._p]); }
    async text() { return utf8.decode(await this.body._p); }
    async json() { return JSON.parse(await this.text()); }
  }
  g.Blob = LBlob;
  g.Response = LResponse;
  g.DecompressionStream = LDecompressionStream;
  g.URL ??= class { constructor(href) { this.href = String(href); } toString() { return this.href; } };
  g.URL.createObjectURL = (b) => { const u = `blob:lope/${++blobCount}`; blobStore.set(u, b); return u; };
  g.URL.revokeObjectURL = (u) => blobStore.delete(u);
  const nativeFetch = g.fetch;
  g.fetch = async (u, ...rest) => {
    u = String(u);
    if (blobStore.has(u)) return new LResponse(blobStore.get(u)._bytes);
    if (nativeFetch) return nativeFetch(u, ...rest);
    throw new Error(`fetch: no network in this host (${u})`);
  };
}

function base64Decode(s) {
  if (globalThis.atob) return Uint8Array.from(atob(s.replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const map = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) map[A.charCodeAt(i)] = i;
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let n = 0, acc = 0, bits = 0;
  for (let i = 0; i < s.length; i++) {
    const v = map[s.charCodeAt(i)];
    if (v === undefined || v < 0) continue;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out[n++] = (acc >> bits) & 255; }
  }
  return out.subarray(0, n);
}

function utf8Encode(s) {
  const out = [];
  for (const ch of s) {
    let c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}

function utf8Decode(u8) {
  let s = "";
  const parts = [];
  for (let i = 0; i < u8.length; ) {
    const b = u8[i];
    let c;
    if (b < 0x80) { c = b; i += 1; }
    else if (b < 0xe0) { c = ((b & 31) << 6) | (u8[i + 1] & 63); i += 2; }
    else if (b < 0xf0) { c = ((b & 15) << 12) | ((u8[i + 1] & 63) << 6) | (u8[i + 2] & 63); i += 3; }
    else { c = ((b & 7) << 18) | ((u8[i + 1] & 63) << 12) | ((u8[i + 2] & 63) << 6) | (u8[i + 3] & 63); i += 4; }
    s += String.fromCodePoint(c);
    if (s.length > 8192) { parts.push(s); s = ""; }
  }
  parts.push(s);
  return parts.join("");
}
