const _1iqd1vs = function _2(md){return(
md`### robocoop-5 tools
Live registry over [\`@tomlarkworthy/plugin-registry\`](https://observablehq.com/@tomlarkworthy/plugin-registry)
(set name \`"rc5-tools"\`). \`registerTool(tool)\` from any cell/notebook adds a tool mid-conversation, or
\`plugins.add("rc5-tools", tool)\` directly. No bash — the default surface is Claude-Code-style file tools +
grep/glob, registered by robocoop-5-srctools.

Rules, context providers and monitors are one set, \`"rc5-hooks"\`, keyed by hook and id. \`registerRule(rule)\`
adds a rule on a hook. \`registerContext({id, label, scope: 'session'|'turn', priority, budget, weak, render})\`
adds a provider on the context hook: what is on screen, recent edits, the document's own state.
\`registerMonitor({id, check})\` adds a deferred rule on beforeStep. \`rulesView\`, \`contextView\` and
\`monitorsView\` are boxes read at each use, like \`toolsView\`: not reactive, so registering mid-conversation
does not rebuild the session. Until 2026-10-04 context and monitors were two more sets, \`"rc5-context"\` and
\`"rc5-monitors"\`; an item added to those with \`plugins.add\` directly is no longer read.`
)};
const _rc5createRegistry = function _createRegistry(plugins){return(
// One registry per plugin-registry set. register replaces by key (the id, unless `key` says otherwise); with `yields(next, prev)` true the new item
// gives way and the old one stays. unregister(id, item) with `item` removes only that exact object, so a
// re-registration by a recomputed cell is not undone by the old cell's cleanup.
// list() is what this registry holds, read synchronously. view(invalidation) is a mutable box of the whole
// set, including items another module added with plugins.add: written at once on register and unregister,
// and from the set's stream after that. A box, not a reactive value, so a session reading it is not rebuilt.
(set, { validate = null, yields = null, key = item => item.id } = {}) => {
  const handles = new Map();  // key(item) -> { item, remove }
  const views = new Set();
  const write = f => { for (const v of views) v.value = f(Array.isArray(v.value) ? v.value : []); };
  const drop = id => {
    const h = handles.get(id);
    handles.delete(id);
    h.remove();
    write(list => list.filter(x => x !== h.item));
  };
  return {
    set,
    register(item) {
      if (!item || !item.id) throw new Error(set + ': an item needs an id');
      if (validate) validate(item);
      const k = key(item);
      const prev = handles.get(k);
      if (prev) {
        if (yields && yields(item, prev.item)) return item;
        drop(k);
      }
      handles.set(k, { item, remove: plugins.add(set, item) });
      write(list => [...list.filter(x => x !== item), item]);
      return item;
    },
    unregister(id, item) {
      const h = handles.get(id);
      if (h && (!item || h.item === item)) drop(id);
    },
    list: () => [...handles.values()].map(h => h.item),
    view(invalidation) {
      const view = { value: [...handles.values()].map(h => h.item) };
      views.add(view);
      const gen = plugins.get(set);
      let live = true;
      (async () => {
        while (live) {
          const step = await gen.next();
          if (step.done) break;
          view.value = await step.value ?? [];
        }
      })();
      Promise.resolve(invalidation).then(() => {
        live = false;
        views.delete(view);
        try { gen.return && gen.return(); } catch (e) {}
      });
      return view;
    }
  };
}
)};
const _17jpbf2 = function _rc5_toolMgr(createRegistry){return(
createRegistry('rc5-tools')
)};
const _rc5hooks = function _rc5_hooks(createRegistry){return(
// Every rule on the page, on every hook, in one set. Two rules may share an id on different hooks.
createRegistry('rc5-hooks', {
  // a monitor (a deferred rule) is keyed apart, so it may share an id with a rule on beforeStep
  key: rule => (rule.defer ? 'monitor' : rule.hook) + ':' + rule.id,
  yields: (next, prev) => !!next.weak && !prev.weak,
  validate: rule => {
    if (typeof rule.hook !== 'string' || !rule.hook) throw new Error('registerRule: rule ' + rule.id + ' needs a hook');
    if (typeof rule.check !== 'function' && typeof rule.render !== 'function') throw new Error('registerRule: rule ' + rule.id + ' needs a check(ctx) function');
  }
})
)};
const _rc5registerRule = function _registerRule(rc5_hooks){return(
rule => rc5_hooks.register(rule)
)};
const _rc5unregisterRule = function _unregisterRule(rc5_hooks){return(
// Removes `rule` only while that object is the one registered, so a recomputed cell's rule is not removed by the old cell's cleanup.
rule => rc5_hooks.unregister(rule.hook + ':' + rule.id, rule)
)};
const _rc5rulesView = function _rulesView(rc5_hooks,invalidation){return(
rc5_hooks.view(invalidation)
)};
const _2b4tt9 = function _registerTool(rc5_toolMgr){return(
tool => rc5_toolMgr.register(tool)
)};
const _15um81e = function _unregisterTool(rc5_toolMgr){return(
(id, tool) => rc5_toolMgr.unregister(id, tool)
)};
const _1dzamy5 = function _rc5_tools(plugins){return(
plugins.get('rc5-tools')
)};
const _1pxjzps = function _toolsView(plugins,invalidation)
{
  const view = { value: [] };
  const gen = plugins.get('rc5-tools');
  let live = true;
  (async () => {
    while (live) {
      const step = await gen.next();
      if (step.done)
        break;
      view.value = await step.value ?? [];
    }
  })();
  invalidation.then(() => {
    live = false;
    try {
      gen.return && gen.return();
    } catch (e) {
    }
  });
  return view;
};
const _ctxmgr2 = function _registerContext(rc5_hooks){return(
// A context provider {id, label, scope, priority, budget, weak, render} is an entry of rc5-hooks on the context
// hook. A `weak` provider never displaces one already registered under its id, whatever the boot order.
provider => {
  if (!provider || !provider.id) throw new Error('registerContext: provider needs an id');
  rc5_hooks.register({ ...provider, hook: 'context' });
  return provider;
}
)};
const _ctxmgr3 = function _unregisterContext(rc5_hooks){return(
id => rc5_hooks.unregister('context:' + id)
)};
const _ctxmgr4 = function _contextView(rulesView){return(
// The context providers, read from the one registry at each use. A box with a getter, not a reactive value:
// registering a provider mid-conversation must not rebuild the session.
{ get value() { return (Array.isArray(rulesView.value) ? rulesView.value : []).filter(r => r && r.hook === 'context'); } }
)};
const _rc5wbf = function _createWatchBus(){return(
// A watch bus carries live changes into an agent's next step (the engine's noticesProvider drains it).
// Each session owns one, so two agents on a page never read each other's watches.
//  push watches:   register(id, label, dispose, baseline) then record(id, text, value) from an observer
//  polled watches: poll(label, read, { summarize, limit }) — read() is called at every drain, i.e. every step
// A collection value (Map, Set, Array, plain object) is reported as a delta (+ added, − removed, ~ changed)
// against the last value the agent saw; anything else as its new summary. A polled watch reports its
// first value in full on the first drain, which is how a session starts knowing it.
() => {
  const LIMIT = 900;
  const one = v => {
    if (v == null || typeof v !== 'object') return typeof v === 'string' ? v : String(v);
    try { return JSON.stringify(v); } catch (e) { return Object.prototype.toString.call(v); }
  };
  const clip = (t, n) => (t = String(t).replace(/\s+/g, ' ')).length > n ? t.slice(0, n - 1) + '\u2026' : t;
  const keyOf = k => k != null && typeof k === 'object' ? (k._name || k.name || clip(one(k), 60)) : String(k);
  // collection -> Map(key -> short text), or null when the value is not a collection
  const snapshot = v => {
    if (v instanceof Map) return new Map([...v].map(([k, x]) => [keyOf(k), clip(one(x), 120)]));
    if (v instanceof Set || Array.isArray(v)) return new Map([...v].map(x => [clip(one(x), 160), '']));
    if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)
      return new Map(Object.entries(v).map(([k, x]) => [k, clip(one(x), 120)]));
    return null;
  };
  const full = snap => snap.size ? snap.size + ': ' + [...snap].map(([k, x]) => x ? k + ' ' + x : k).join('; ') : '(none)';
  const delta = (a, b) => {
    const out = [];
    for (const [k, x] of b) if (!a.has(k)) out.push('+ ' + (x ? k + ' ' + x : k));
    for (const k of a.keys()) if (!b.has(k)) out.push('\u2212 ' + k);
    for (const [k, x] of b) if (a.has(k) && a.get(k) !== x) out.push('~ ' + k + ' ' + x);
    return out.length ? out.join('; ') : null;
  };
  const bounded = (t, n = LIMIT) => t.length > n ? t.slice(0, n - 20) + ' \u2026 (' + (t.length - n + 20) + ' chars more)' : t;
  const active = new Map();   // id -> { label, dispose, last, snap }
  const polls = new Map();    // label -> { read, snap, text, announced }
  const pending = new Map();  // label -> text since last drain
  const bus = {
    register(id, label, dispose, last) {
      try { active.get(id)?.dispose?.(); } catch (e) {}
      active.set(id, { label, dispose, last, snap: undefined });
    },
    has: id => active.has(id),
    remove(id) {
      const e = active.get(id);
      if (!e) return false;
      try { e.dispose && e.dispose(); } catch (x) {}
      active.delete(id);
      return true;
    },
    record(id, text, value) {
      const e = active.get(id);
      if (!e) return;
      const snap = arguments.length > 2 ? snapshot(value) : null;
      if (snap && e.snap) {
        const d = delta(e.snap, snap);
        e.snap = snap;
        e.last = text;
        if (d) pending.set(e.label, d);
        return;
      }
      if (snap) e.snap = snap;
      if (e.last === text) return;
      const first = e.last === undefined;  // baseline (set at register) is not streamed
      e.last = text;
      if (!first) pending.set(e.label, text);
    },
    poll(label, read, { summarize = x => clip(one(x), 400), limit = LIMIT } = {}) {
      polls.set(label, { read, summarize, limit, snap: undefined, text: undefined, announced: false });
      return () => polls.delete(label);
    },
    list: () => [...active.values()].map(e => ({ label: e.label, last: e.last }))
      .concat([...polls].map(([label, p]) => ({ label, last: p.text }))),
    drain() {
      for (const [label, p] of polls) {
        let v;
        try { v = p.read(); } catch (e) { v = '\u26A0 ' + (e?.message || String(e)); }
        const snap = snapshot(v);
        if (!p.announced) {
          p.announced = true;
          p.snap = snap;
          p.text = snap ? full(snap) : p.summarize(v);
          pending.set(label, p.text);
          continue;
        }
        if (snap && p.snap) {
          const d = delta(p.snap, snap);
          p.snap = snap;
          if (d) pending.set(label, d);
        } else {
          const t = snap ? full(snap) : p.summarize(v);
          p.snap = snap;
          if (t !== p.text) pending.set(label, t);
          p.text = t;
        }
      }
      if (!pending.size) return [];
      const out = [...pending].map(([l, t]) => l + ' = ' + bounded(t, polls.get(l)?.limit));
      pending.clear();
      return out;
    },
    dispose() {
      for (const id of [...active.keys()]) bus.remove(id);
      polls.clear();
      pending.clear();
    }
  };
  return bus;
}
)};
const _rc5askb = function _createAskBus(){return(
// One pending question from a tool to the human, per session. request() resolves with the answer
// (or null when skipped, or when the turn's abort signal fires); the chat UI renders `pending`.
() => {
  let pending = null;
  const subs = new Set();
  const notify = () => { for (const f of subs) { try { f(pending); } catch (e) {} } };
  const settle = value => {
    const p = pending;
    if (!p) return false;
    pending = null;
    p.signal?.removeEventListener?.('abort', p.onAbort);
    notify();
    p.resolve(value);
    return true;
  };
  return {
    get pending() { return pending; },
    request(req, signal) {
      if (pending) settle(null);
      return new Promise(resolve => {
        const onAbort = () => settle(null);
        pending = { ...req, resolve, signal, onAbort, at: Date.now() };
        if (signal?.aborted) return settle(null);
        signal?.addEventListener?.('abort', onAbort, { once: true });
        notify();
      });
    },
    respond: value => settle(value),
    skip: () => settle(null),
    onChange(f) { subs.add(f); return () => subs.delete(f); },
    dispose() { settle(null); subs.clear(); }
  };
}
)};
const _rc5watchBuses = function _rc5_watchBuses(){return(
// The watch bus of every live session on the page (makeSession adds, dispose removes): what watchTable lists.
new Set()
)};
const _16sx9jh = function _rc5_watchBus(createWatchBus){return(
createWatchBus()
)};
const _1yx9hra = function _9(html,rc5_tools){return(
html`<div style="font:12px ui-monospace,Menlo,monospace;color:#8b949e">${ rc5_tools.length } tool(s): ${ rc5_tools.map(t => t.id).join(', ') || '(none yet \u2014 mount robocoop-5-srctools)' }</div>`
)};

const _rc5registerMonitor = function _registerMonitor(rc5_hooks){return(
// A monitor {id, label?, budget?, check(ctx) -> string | null | Promise} is an entry of rc5-hooks on beforeStep
// with defer: true. The hook does not call a deferred rule: each session's monitor bus starts the check and
// reports its line at a later step. Silence is the default: a monitor whose subject is absent returns null.
monitor => {
  if (!monitor || !monitor.id) throw new Error('registerMonitor: monitor needs an id');
  if (typeof monitor.check !== 'function') throw new Error('registerMonitor: monitor needs a check(ctx) function');
  rc5_hooks.register({ ...monitor, hook: 'beforeStep', defer: true });
  return monitor;
}
)};
const _rc5unregisterMonitor = function _unregisterMonitor(rc5_hooks){return(
id => rc5_hooks.unregister('monitor:' + id)
)};
const _rc5monitorsView = function _monitorsView(rulesView){return(
{ get value() { return (Array.isArray(rulesView.value) ? rulesView.value : []).filter(r => r && r.hook === 'beforeStep' && r.defer); } }
)};
const _rc5createMonitorBus = function _createMonitorBus(){return(
// One per session (makeSession), as createWatchBus is: a shared bus gave a verdict to whichever agent drained first.
() => {
  // Step-phased ambient monitors. `drain(monitors, ctx)` is called SYNCHRONOUSLY at the top of every agent
  // step, one statement before `await client.chat(...)` \u2014 so it must NEVER await. It does two things:
  //   1. harvest the verdicts that FINISHED since the previous drain, and
  //   2. fire the next round of check() calls without awaiting them.
  // The model call that follows is tens of seconds of an otherwise idle browser, so a check kicked off at
  // step k is read at step k+1 for zero wall clock. A check still running at drain time contributes nothing
  // and is harvested a later step (slow monitors report late, they never block).
  //
  // Change-suppression, like rc5_watchBus but WITHOUT its baseline rule: a monitor's FIRST verdict is the
  // signal, not a baseline, so it is emitted. A repeat of the identical text is suppressed (no nagging); a
  // null/empty verdict clears the memory, so red -> quiet -> red re-fires.
  const state = new Map();
  // id -> { pending, ready, text, last, runs, errors, syncMs }
  let budget = 1200;
  // per-drain character budget for the whole monitor block; a chatty monitor cannot flood the prompt
  const nowMs = () => typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  const slot = id => {
    let s = state.get(id);
    if (!s) {
      s = {
        pending: false,
        ready: false,
        text: null,
        last: null,
        runs: 0,
        errors: 0,
        syncMs: 0
      };
      state.set(id, s);
    }
    return s;
  };
  const cap = lines => {
    const out = [];
    let used = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].length > budget ? lines[i].slice(0, budget - 1) + '\u2026' : lines[i];
      if (used + line.length > budget) {
        out.push('[monitor] \u2026 ' + (lines.length - i) + ' further line(s) omitted (drain budget)');
        break;
      }
      out.push(line);
      used += line.length + 1;
    }
    return out;
  };
  return {
    get budget() {
      return budget;
    },
    set budget(n) {
      budget = Math.max(80, Number(n) || 1200);
    },
    reset() {
      state.clear();
    },
    stats() {
      return [...state].map(([id, s]) => ({
        id,
        pending: s.pending,
        ready: s.ready,
        last: s.last,
        runs: s.runs,
        errors: s.errors,
        syncMs: s.syncMs
      }));
    },
    drain(monitors, ctx) {
      const list = (Array.isArray(monitors) ? monitors : []).filter(m => m && m.id && typeof m.check === 'function');
      const ids = new Set(list.map(m => m.id));
      for (const id of [...state.keys()])
        if (!ids.has(id))
          state.delete(id);
      // unregistered -> forget
      const out = [];
      for (const m of list) {
        const s = state.get(m.id);
        if (!s || !s.ready)
          continue;
        const text = s.text;
        s.ready = false;
        s.text = null;
        if (text === null || text === '') {
          s.last = null;
          continue;
        }
        if (text === s.last)
          continue;
        s.last = text;
        out.push('[monitor:' + (m.label || m.id) + '] ' + text);
      }
      for (const m of list) {
        const s = slot(m.id);
        if (s.pending)
          continue;
        // still running from an earlier step \u2014 never pile up
        s.pending = true;
        s.runs++;
        const t0 = nowMs();
        let r;
        try {
          r = m.check(ctx || {});
        } catch (e) {
          s.syncMs = nowMs() - t0;
          s.errors++;
          s.pending = false;
          continue;
        }
        s.syncMs = nowMs() - t0;
        if (r && typeof r.then === 'function')
          r.then(v => {
            s.text = v === null || v === undefined ? null : String(v);
          }, () => {
            s.errors++;
            s.text = null;
          }).then(() => {
            s.ready = true;
            s.pending = false;
          });
        else {
          s.text = r === null || r === undefined ? null : String(r);
          s.ready = true;
          s.pending = false;
        }
      }
      return cap(out);
    }
  };
}
)};
export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/plugin-registry", async () => runtime.module((await import("/@tomlarkworthy/plugin-registry.js?v=4")).default));  
  $def("_1iqd1vs", null, ["md"], _1iqd1vs);  
  $def("_rc5createRegistry", "createRegistry", ["plugins"], _rc5createRegistry);
  $def("_17jpbf2", "rc5_toolMgr", ["createRegistry"], _17jpbf2);  
  $def("_rc5hooks", "rc5_hooks", ["createRegistry"], _rc5hooks);
  $def("_rc5registerRule", "registerRule", ["rc5_hooks"], _rc5registerRule);
  $def("_rc5unregisterRule", "unregisterRule", ["rc5_hooks"], _rc5unregisterRule);
  $def("_rc5rulesView", "rulesView", ["rc5_hooks","invalidation"], _rc5rulesView);
  $def("_2b4tt9", "registerTool", ["rc5_toolMgr"], _2b4tt9);  
  $def("_15um81e", "unregisterTool", ["rc5_toolMgr"], _15um81e);  
  $def("_1dzamy5", "rc5_tools", ["plugins"], _1dzamy5);  
  $def("_1pxjzps", "toolsView", ["plugins","invalidation"], _1pxjzps);
  $def("_ctxmgr2", "registerContext", ["rc5_hooks"], _ctxmgr2);
  $def("_ctxmgr3", "unregisterContext", ["rc5_hooks"], _ctxmgr3);
  $def("_ctxmgr4", "contextView", ["rulesView"], _ctxmgr4);
  $def("_rc5wbf", "createWatchBus", [], _rc5wbf);
  $def("_rc5watchBuses", "rc5_watchBuses", [], _rc5watchBuses);
  $def("_16sx9jh", "rc5_watchBus", ["createWatchBus"], _16sx9jh);
  $def("_rc5askb", "createAskBus", [], _rc5askb);
  $def("_1yx9hra", null, ["html","rc5_tools"], _1yx9hra);  
  $def("_rc5registerMonitor", "registerMonitor", ["rc5_hooks"], _rc5registerMonitor);
  $def("_rc5unregisterMonitor", "unregisterMonitor", ["rc5_hooks"], _rc5unregisterMonitor);
  $def("_rc5monitorsView", "monitorsView", ["rulesView"], _rc5monitorsView);
  $def("_rc5createMonitorBus", "createMonitorBus", [], _rc5createMonitorBus);

  main.define("plugins", ["module @tomlarkworthy/plugin-registry", "@variable"], (_, v) => v.import("plugins", _));
  return main;
}
