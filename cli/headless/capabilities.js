// What a browser has and happy-dom or Bun lacks, added to a notebook's realm before it boots.
// Moved from the SoundScript harness (lopecode-dev, tools/lang-experiment/bun-verify/capabilities.ts, 78cd25e9).
// preBoot() patches happy-dom in this process, before its first Window; install(g, runtime) runs from
// loadNotebook's `instrument` hook, where g(name) reads a global of the page. undo() takes a preBoot back.
import { Document as HappyDocument, HTMLBaseElement, Node as HappyNode, Window } from "happy-dom";
import * as HappySymbol from "happy-dom/lib/PropertySymbol.js";

// es-module-shims runs an inline <script type="module-shim">; loadNotebook runs only scripts with a src, so
// runtime-sdk's realize, which appends an inline one and waits for it, never resolved.
export const inlineModuleShim = {
  name: "inline-module-shim",
  install(g) {
    const document = g("document");
    const run = (child) => {
      if (child?.tagName !== "SCRIPT" || child.src) return;
      if ((child.getAttribute?.("type") || child.type) !== "module-shim") return;
      const URL = g("URL"), Blob = g("Blob");
      const url = URL.createObjectURL(new Blob([child.textContent || ""], { type: "text/javascript" }));
      Promise.resolve(g("importShim")(url)).then(
        () => child.onload?.(),
        (e) => { console.error("inline module-shim failed:", e); child.onerror?.(e); },
      );
    };
    const wrap = (target) => {
      const orig = target.appendChild;
      target.appendChild = function (child) { const r = orig.call(this, child); run(child); return r; };
    };
    // loadNotebook puts its own hook on head and body as own properties, and on HTMLElement.prototype
    wrap(g("HTMLElement").prototype);
    if (Object.hasOwn(document.head, "appendChild")) wrap(document.head);
    if (document.body && Object.hasOwn(document.body, "appendChild")) wrap(document.body);
  },
};

// A <script> is a raw-text element: script.innerHTML = s stores s. happy-dom parses it as HTML, so
// `StateCell<number>` in a module's text loses `<number>`.
export const scriptInnerHtmlIsText = {
  name: "script-innerhtml-is-text",
  install(g) {
    const SP = g("HTMLScriptElement").prototype;
    let p = SP, d;
    while (p && !(d = Object.getOwnPropertyDescriptor(p, "innerHTML"))) p = Object.getPrototypeOf(p);
    Object.defineProperty(SP, "innerHTML", { configurable: true, get() { return d.get.call(this); }, set(s) { this.textContent = String(s); } });
  },
};

// Animation frames. happy-dom's requestAnimationFrame is one setImmediate per callback. A browser runs the
// callbacks queued before a frame together, at one timestamp, with a microtask checkpoint after each and no timer
// between them, and a page that waits on setTimeout(0) sees its timer before the next frame. Here a frame:
// - is requested on a timer turn, and deferred one turn at a time, up to MAX_DEFERRALS, while the page has a
//   timer of at most SHORT_MS pending (a page polling with setTimeout(0) still gets frames);
// - queues its callbacks as immediates in one go; a callback queued meanwhile goes to the next frame.
// The order is by turns, not by the clock: a 16.7 ms deadline failed test_spec_S8_5.
// The Observable Runtime takes requestAnimationFrame when it is imported, before `instrument`, hence preBoot.
const BW = Object.getPrototypeOf(Window.prototype);
const happy = { raf: BW.requestAnimationFrame, caf: BW.cancelAnimationFrame, st: BW.setTimeout, ct: BW.clearTimeout };
const SHORT_MS = 4, MAX_DEFERRALS = 64;
export const frames = {
  name: "frames",
  install() {},
  preBoot() {
    const state = new WeakMap();
    const of = (w) => { let s = state.get(w); if (!s) state.set(w, (s = { queue: new Map(), running: new Map(), scheduled: false, id: 0, short: new Set() })); return s; };
    BW.setTimeout = function (cb, delay = 0, ...args) {
      const s = of(this);
      if (!(Number(delay) > SHORT_MS)) {
        let h;
        h = happy.st.call(this, (...a) => { s.short.delete(h); return typeof cb === "function" ? cb(...a) : undefined; }, delay, ...args);
        s.short.add(h);
        return h;
      }
      return happy.st.call(this, cb, delay, ...args);
    };
    BW.clearTimeout = function (h) { of(this).short.delete(h); return happy.ct.call(this, h); };
    const check = (w, n) => {
      const s = of(w);
      if (w.closed) return;
      if (s.short.size && n < MAX_DEFERRALS) { setTimeout(() => check(w, n + 1), 0); return; }
      s.scheduled = false;
      s.running = s.queue;
      s.queue = new Map();
      const t = w.performance.now();
      for (const id of s.running.keys()) setImmediate(() => {
        const cb = s.running.get(id);
        if (!cb || w.closed) return;
        s.running.delete(id);
        try { cb(t); } catch (e) { console.error("requestAnimationFrame callback threw:", e); }
      });
    };
    BW.requestAnimationFrame = function (cb) {
      if (this.closed) return 0;
      const s = of(this), id = ++s.id;
      s.queue.set(id, cb);
      if (!s.scheduled) { s.scheduled = true; setTimeout(() => check(this, 0), 0); }
      return id;
    };
    BW.cancelAnimationFrame = function (id) { const s = of(this); s.queue.delete(id); s.running.delete(id); };
  },
  undo() { Object.assign(BW, { requestAnimationFrame: happy.raf, cancelAnimationFrame: happy.caf, setTimeout: happy.st, clearTimeout: happy.ct }); },
};

// happy-dom wraps <form> and <select> in a Proxy whose getOwnPropertyDescriptor trap calls Number(key), so
// Object.hasOwn(form, aSymbol) throws. The trap is made inside its constructor, so the Proxy constructor of
// happy-dom's realm is wrapped to answer a symbol key from the target.
const RealProxy = globalThis.Proxy;
export const symbolKeysOnFormProxies = {
  name: "symbol-keys-on-form-proxies",
  install() {},
  preBoot() {
    globalThis.Proxy = new RealProxy(RealProxy, {
      construct(P, [target, handler], nt) {
        const trap = handler?.getOwnPropertyDescriptor;
        if (trap && target instanceof HappyNode) {
          handler = { ...handler, getOwnPropertyDescriptor: (t, p) => (typeof p === "symbol" ? Reflect.getOwnPropertyDescriptor(t, p) : trap.call(handler, t, p)) };
        }
        return Reflect.construct(P, [target, handler], nt);
      },
    });
  },
  undo() { globalThis.Proxy = RealProxy; },
};

// happy-dom has no Worker. Bun's runs a blob: URL made by the page's URL.createObjectURL.
export const worker = {
  name: "worker",
  install(g) { g("window").Worker = globalThis.Worker; },
};

// a value made in the host's realm, rebuilt with the page's constructors (C names one). Blob, File, MessagePort
// and the like are the host's own in the page too, so they stay as they are.
const intoRealm = (C, v, seen) => {
  const into = (x) => intoRealm(C, x, seen);
  if (v === null || typeof v !== "object") return v;
  if (seen.has(v)) return seen.get(v);
  const set = (c) => (seen.set(v, c), c);
  const fields = (c) => { for (const k of Object.keys(v)) c[k] = into(v[k]); return c; };
  if (Array.isArray(v)) return fields(set(new (C("Array"))(v.length)));
  if (v instanceof Map) { const m = set(new (C("Map"))()); for (const [a, b] of v) m.set(into(a), into(b)); return m; }
  if (v instanceof Set) { const s = set(new (C("Set"))()); for (const a of v) s.add(into(a)); return s; }
  if (v instanceof Date) return set(new (C("Date"))(v.getTime()));
  if (v instanceof RegExp) return set(new (C("RegExp"))(v.source, v.flags));
  if (v instanceof ArrayBuffer) { const b = set(new (C("ArrayBuffer"))(v.byteLength)); new (C("Uint8Array"))(b).set(new Uint8Array(v)); return b; }
  if (ArrayBuffer.isView(v)) return set(new (C(v.constructor.name))(into(v.buffer), v.byteOffset, v instanceof DataView ? v.byteLength : v.length));
  if (v instanceof Error) { const e = fields(set(new (C(typeof C(v.name) === "function" ? v.name : "Error"))(v.message))); if ("cause" in v) e.cause = into(v.cause); return e; }
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null ? fields(set(new (C("Object"))())) : v;
};

// The page's structuredClone is the host's, whose results have the host realm's prototypes; code that tells
// kinds by prototype does not know them.
export const realmClone = {
  name: "realm-structured-clone",
  install(g) {
    const host = g("structuredClone"), G = g("globalThis"), C = (n) => G[n];
    G.structuredClone = (v, o) => intoRealm(C, host(v, o), new Map());
  },
};

// The same for the data of a message from a MessageChannel port or a Worker, set through onmessage.
export const realmMessages = {
  name: "realm-messages",
  install(g) {
    const G = g("globalThis"), C = (n) => G[n];
    const event = (e) => ({ data: intoRealm(C, e.data, new Map()), ports: e.ports, target: e.target, currentTarget: e.currentTarget, type: e.type });
    const port = (p) => {
      let f = null, w = null;
      Object.defineProperty(p, "onmessage", { configurable: true, get: () => f, set: (fn) => {
        if (w) p.removeEventListener("message", w);
        f = fn; w = fn ? (e) => fn(event(e)) : null;
        if (w) { p.addEventListener("message", w); p.start?.(); }
      } });
      return p;
    };
    const MC = G.MessageChannel;
    G.MessageChannel = class { constructor() { const c = new MC(); this.port1 = port(c.port1); this.port2 = port(c.port2); } };
    const W = g("window").Worker;
    if (W) g("window").Worker = class extends W { constructor(...a) { super(...a); port(this); } };
  },
};

// happy-dom 20.8.4 holds an observer's report function only by a WeakRef, so after a garbage collection the
// observer gets no records. Every listener is attached through a node's observeMutations; the function is held
// there, on the listener object the node keeps.
const happyObserve = HappyNode.prototype[HappySymbol.observeMutations];
export const mutationObserversPastGc = {
  name: "mutation-observers-past-gc",
  install() {},
  preBoot() {
    HappyNode.prototype[HappySymbol.observeMutations] = function (listener) {
      listener.held ??= listener.callback?.deref();
      return happyObserve.call(this, listener);
    };
  },
  undo() { HappyNode.prototype[HappySymbol.observeMutations] = happyObserve; },
};

// happy-dom 20.8.4 answers baseURI with a search of the whole document for <base>, and each search leaves a cache
// entry on every element: 0.6 ms a call and 9 bytes an element on 12.6k elements, 7.6 GB of heap in one run of a
// page that makes a link per table row. A document's connected <base> elements are counted here as they connect;
// with none, baseURI is the location and nothing is searched.
const baseGetter = (P) => Object.getOwnPropertyDescriptor(P, "baseURI");
const happyBase = { node: baseGetter(HappyNode.prototype), doc: baseGetter(HappyDocument.prototype) };
const BP = HTMLBaseElement.prototype;
export const baseUriWithoutASearch = {
  name: "base-uri-without-a-search",
  install() {},
  preBoot() {
    const bases = new WeakMap();
    const of = (d) => { let s = bases.get(d); if (!s) bases.set(d, (s = new Set())); return s; };
    const hook = (sym, change) => {
      const up = Object.getPrototypeOf(BP)[sym];
      BP[sym] = function () { change(of(this[HappySymbol.ownerDocument]), this); return up.call(this); };
    };
    hook(HappySymbol.connectedToDocument, (s, e) => s.add(e));
    hook(HappySymbol.disconnectedFromDocument, (s, e) => s.delete(e));
    const fast = (was, docOf) => ({ configurable: true, get() {
      const d = docOf(this);
      return d && !bases.get(d)?.size ? this[HappySymbol.window].location.href : was.get.call(this);
    } });
    Object.defineProperty(HappyNode.prototype, "baseURI", fast(happyBase.node, (n) => n[HappySymbol.ownerDocument]));
    Object.defineProperty(HappyDocument.prototype, "baseURI", fast(happyBase.doc, (d) => d));
  },
  undo() {
    delete BP[HappySymbol.connectedToDocument];
    delete BP[HappySymbol.disconnectedFromDocument];
    Object.defineProperty(HappyNode.prototype, "baseURI", happyBase.node);
    Object.defineProperty(HappyDocument.prototype, "baseURI", happyBase.doc);
  },
};

export const CAPABILITIES = [inlineModuleShim, scriptInnerHtmlIsText, frames, symbolKeysOnFormProxies, worker, realmClone, realmMessages, mutationObserversPastGc, baseUriWithoutASearch];

// Tests that need something this host does not supply. A failure of one is reported as a skip only when
// `present`, a probe of the page run after the tests, finds the thing absent.
export const ABSENT = [
  {
    module: "@tomlarkworthy/exporter-3", test: "test_networking_script_resolves_in_a_blob_fork",
    capability: "script execution in an iframe",
    present(g) {
      const d = g("document"), f = d.createElement("iframe");
      d.body.appendChild(f);
      try {
        const s = f.contentDocument.createElement("script");
        s.textContent = "window.__lopeProbe = 1";
        f.contentDocument.body.appendChild(s);
        return f.contentWindow.__lopeProbe === 1;
      } catch { return false; } finally { f.remove(); }
    },
  },
];
