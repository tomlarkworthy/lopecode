const _rs_doc = function _doc(md){return(
md`# robocoop-5 sessions

A session log is a module with a <code>session_meta</code> cell and one <code>turn_…</code> cell per finished turn. A turn cell names its <code>parent</code> turn, so the turns form a tree: sending from an earlier point starts a branch and leaves the old one in place. Cell names are unique ids, not a sequence. On load the turn with the latest <code>created</code> time is the head and its ancestors are the transcript. A log is saved when it is in <code>runtime.mains</code>, and nowhere else; saved logs are named <code>@&lt;group&gt;/&lt;id&gt;</code>, where the group is chosen by the chat that created them (default <code>robocoop5-session</code>). Images in messages are stored as file attachments of the session module. Design and evidence: <code>plan/robocoop-5-multi-session.md</code>.`
)};
const _rs_kind = function _SESSION_KIND(){return(
"robocoop-5/session"
)};
const _rs_ns = function _DEFAULT_GROUP(){return(
"robocoop5-session"
)};
const _rs_sessionName = function _sessionName(){return(
(group, id) => "@" + group + "/" + id
)};
const _rs_turnName = function _newTurnName(){return(
// Unique, not sequential: two writers (or two branches) never need to agree on a next number.
() => "turn_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6)
)};
const _rs_encode = function _encodeLiteral(){return(
// Cell source is compiled via a <script type="module-shim"> and exported inside a <script> block, so a
// transcript containing a closing script tag must not appear literally. In JSON output "<" only occurs inside
// strings, where < is equivalent.
value => JSON.stringify(value).replace(/</g, "\\u003c")
)};
const _rs_newId = function _newSessionId(){return(
(date = new Date()) => {
  const p = n => String(n).padStart(2, "0");
  const stamp = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
  return stamp + "-" + Math.random().toString(36).slice(2, 6);
}
)};
const _rs_readValues = function _readValues(){return(
// Resolve cells of a module by name, without leaving an observer behind.
(module, names) => new Promise((resolve, reject) => {
  let v = null;
  const once = f => x => { f(x); window.queueMicrotask(() => { if (v) { v.delete(); v = null; } }); };
  v = module.variable({ pending() {}, fulfilled: once(resolve), rejected: once(reject) })
    .define(names, (...xs) => xs);
})
)};
const _rs_peek = function _peekValues(readValues){return(
// Read literal cells WITHOUT defining a variable. Adding or deleting any variable recomputes module-map's
// currentModules, which rebuilds the chat UI through hostSetup; a UI that re-lists sessions on build then
// loops (measured 2026-09-25: 1661 rebuilds in 70s with readValues here). A computed cell gives its _value;
// an uncomputed one is parsed from its source, which is the JSON literal defineLiteral wrote.
async (runtime, module, names) => {
  const vars = new Map();
  for (const v of runtime._variables)
    if (v._module === module && v._type === 1 && names.includes(v._name)) vars.set(v._name, v);
  const out = [], missing = [];
  names.forEach((n, i) => {
    const v = vars.get(n);
    if (v && v._value !== undefined) return (out[i] = v._value);
    const m = v && /^function\s*_?[\w$]*\s*\(\)\s*\{\s*return\s*\(([\s\S]*)\)\s*;?\s*\}\s*$/.exec(String(v._definition));
    try { if (m) return (out[i] = JSON.parse(m[1])); } catch (e) {}
    missing.push(i);
  });
  if (missing.length) {
    const got = await readValues(module, missing.map(i => names[i]));
    missing.forEach((i, k) => (out[i] = got[k]));
  }
  return out;
}
)};
const _rs_defineLiteral = function _defineLiteral(realize,encodeLiteral){return(
async (runtime, module, name, value) => {
  const [fn] = await realize([`function _${name}(){return(\n${encodeLiteral(value)}\n)}`], runtime);
  const existing = [...runtime._variables].find(v => v._module === module && v._name === name && v._type === 1);
  (existing ?? module.variable({ pending() {}, fulfilled() {}, rejected() {} })).define(name, [], fn);
}
)};
const _rs_turnNumbers = function _turnNames(){return(
(runtime, module) => [...runtime._variables]
  .filter(v => v._module === module && v._type === 1 && /^turn_[a-z0-9_]+$/.test(v._name))
  .map(v => v._name)
)};
const _rs_open = function _openSessionLog(peekValues,SESSION_KIND){return(
async (runtime, module) => {
  const [meta] = await peekValues(runtime, module, ["session_meta"]);
  if (meta?.kind !== SESSION_KIND) throw new Error("not a robocoop-5 session module");
  return { runtime, module, meta };
}
)};
const _rs_create = function _createSessionLog(newSessionId,defineLiteral,SESSION_KIND,openSessionLog,DEFAULT_GROUP){return(
async (runtime, { id = newSessionId(), title = "", model = null, group = DEFAULT_GROUP } = {}) => {
  const module = runtime.module();
  const meta = { kind: SESSION_KIND, version: 2, id, group, created: new Date().toISOString(), title, model };
  await defineLiteral(runtime, module, "session_meta", meta);
  return openSessionLog(runtime, module);
}
)};
const _rs_extImages = function _externaliseImages(createFileAttachment,setFileAttachment){return(
// data: image parts become attachments of the session module; the message keeps only the name.
async (log, turn, messages) => {
  let k = 0;
  const part = async p => {
    const url = p?.type === "image_url" && p.image_url?.url;
    if (typeof url !== "string" || !url.startsWith("data:")) return p;
    const blob = await (await window.fetch(url)).blob();
    const ext = (blob.type.split("/")[1] || "bin").replace(/[^a-z0-9]/gi, "");
    const name = `${turn}_${k++}.${ext}`;
    await setFileAttachment(createFileAttachment(window.URL.createObjectURL(blob), name, blob.type), log.module);
    return { type: "image_attachment", name, mimeType: blob.type };
  };
  const out = [];
  for (const m of messages)
    out.push(Array.isArray(m.content) ? { ...m, content: await Promise.all(m.content.map(part)) } : m);
  return out;
}
)};
const _rs_rehydrate = function _rehydrateImages(readValues){return(
async (log, messages) => {
  if (!messages.some(m => Array.isArray(m.content) && m.content.some(p => p?.type === "image_attachment"))) return messages;
  const [FA] = await readValues(log.module, ["FileAttachment"]);
  const dataUrl = blob => new Promise((resolve, reject) => {
    const r = new window.FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  const part = async p => p?.type === "image_attachment"
    ? { type: "image_url", image_url: { url: await dataUrl(await FA(p.name).blob()) } }
    : p;
  return Promise.all(messages.map(async m =>
    Array.isArray(m.content) ? { ...m, content: await Promise.all(m.content.map(part)) } : m));
}
)};
const _rs_keepReasoning = function _withStoredReasoning(){return(
// The engine hangs each step's reasoning on its assistant message as a NON-enumerable property, so it is
// never re-sent to the provider. A turn cell keeps it for display, capped to the last `cap` characters.
(messages, cap = 20000) => messages.map(m => {
  const r = m.reasoning;
  if (typeof r !== "string" || !r) return m;
  return { ...m, reasoning: r.length > cap ? "\u2026[" + (r.length - cap) + " chars cut]\n" + r.slice(-cap) : r };
})
)};
const _rs_restore = function _restoreMessages(rehydrateImages){return(
// Stored messages back into live ones: images rehydrated, reasoning hidden from the wire again.
async (log, messages) => (await rehydrateImages(log, messages)).map(m => {
  if (!Object.prototype.propertyIsEnumerable.call(m, "reasoning")) return m;
  const { reasoning, ...rest } = m;
  Object.defineProperty(rest, "reasoning", { value: reasoning, enumerable: false, configurable: true, writable: true });
  return rest;
})
)};
const _rs_append = function _appendTurn(newTurnName,externaliseImages,defineLiteral,withStoredReasoning){return(
// One new cell per turn, never redefined. `parent` is the turn this one was sent after (null at the root).
async (log, { parent = null, messages, status = "complete", error = null, created = new Date().toISOString() }) => {
  const id = newTurnName();
  const stored = await externaliseImages(log, id, withStoredReasoning(messages));
  await defineLiteral(log.runtime, log.module, id, { id, parent, created, completed: new Date().toISOString(), status, error, messages: stored });
  return id;
}
)};
const _rs_readTurns = function _readTurns(turnNames,peekValues){return(
// Every turn of the log, as a Map id -> turn. Unordered: order comes from parent links and timestamps.
async log => {
  const names = turnNames(log.runtime, log.module);
  const turns = names.length ? await peekValues(log.runtime, log.module, names) : [];
  return new Map(turns.map((t, i) => [names[i], { ...t, id: names[i] }]));
}
)};
const _rs_latest = function _latestTurn(){return(
// The default head: the most recently sent turn, optionally within the subtree under `under`.
(turns, under = undefined) => {
  let best = null;
  for (const t of turns.values()) {
    if (under !== undefined) {
      let a = t, seen = new Set();
      while (a && a.id !== under && !seen.has(a.id)) { seen.add(a.id); a = turns.get(a.parent); }
      if (!a) continue;
    }
    if (!best || String(t.created) > String(best.created) || (t.created === best.created && t.id > best.id)) best = t;
  }
  return best?.id ?? null;
}
)};
const _rs_chain = function _turnChain(){return(
// Root .. head. A missing parent ends the chain (the log was cut), a repeated id stops a cycle.
(turns, head) => {
  const out = [], seen = new Set();
  for (let t = turns.get(head); t && !seen.has(t.id); t = turns.get(t.parent)) { seen.add(t.id); out.push(t); }
  return out.reverse();
}
)};
const _rs_readMessages = function _readMessages(readTurns,latestTurn,turnChain,restoreMessages){return(
// The transcript ending at `head` (default: the latest turn), with images rehydrated.
async (log, head = undefined) => {
  const turns = await readTurns(log);
  const chain = turnChain(turns, head === undefined ? latestTurn(turns) : head);
  return restoreMessages(log, chain.flatMap(t => t.messages));
}
)};
const _rs_list = function _listSessions(peekValues,SESSION_KIND,sessionName,DEFAULT_GROUP){return(
// Reflection, no index: every module holding a session_meta cell of this kind is a session; it is
// saved iff it is a main.
async runtime => {
  const modules = new Set();
  for (const v of runtime._variables)
    if (v._name === "session_meta" && v._type === 1) modules.add(v._module);
  const mainName = new Map([...(runtime.mains ?? [])].map(([n, m]) => [m, n]));
  const out = [];
  for (const module of modules) {
    let meta;
    try { [meta] = await peekValues(runtime, module, ["session_meta"]); } catch (e) { continue; }
    if (meta?.kind !== SESSION_KIND) continue;
    out.push({ id: meta.id, meta, module, saved: mainName.has(module), name: mainName.get(module) ?? sessionName(meta.group ?? DEFAULT_GROUP, meta.id) });
  }
  return out.sort((a, b) => String(b.meta.created).localeCompare(String(a.meta.created)));
}
)};
const _rs_rehome = function _rehomeSession(peekValues,readValues,turnNames,defineLiteral,createFileAttachment,setFileAttachment){return(
// Move a log into `target`: session_meta, every turn and the image attachments, then empty the old module.
// Module-map and @tomlarkworthy/modules name a module when they first see it and do not rename it when it
// later joins runtime.mains, so saving an existing module left it called "main" (CMD+K, lopepage panes).
// A new module that is already a main is named correctly on its first scan.
async (log, target) => {
  const { runtime, module: from } = log;
  const names = ["session_meta", ...turnNames(runtime, from)];
  const values = await peekValues(runtime, from, names);
  const images = values.flatMap(t => (t?.messages ?? []).flatMap(m =>
    Array.isArray(m.content) ? m.content.filter(p => p?.type === "image_attachment") : []));
  if (images.length) {
    const [FA] = await readValues(from, ["FileAttachment"]);
    for (const p of images) {
      const blob = await FA(p.name).blob();
      await setFileAttachment(createFileAttachment(window.URL.createObjectURL(blob), p.name, p.mimeType || blob.type), target);
    }
  }
  for (let i = 0; i < names.length; i++) await defineLiteral(runtime, target, names[i], values[i]);
  for (const v of [...runtime._variables]) if (v._module === from && v._type === 1) v.delete();
  log.module = target;
  return log;
}
)};
const _rs_save = function _saveSession(sessionName,createModule,rehomeSession,DEFAULT_GROUP){return(
async log => {
  const name = sessionName(log.meta.group ?? DEFAULT_GROUP, log.meta.id);
  if (log.runtime.mains?.get(name) === log.module) return log;
  return rehomeSession(log, createModule(name, log.runtime));
}
)};
const _rs_unsave = function _unsaveSession(rehomeSession){return(
async log => {
  const names = [...(log.runtime.mains ?? [])].filter(([, m]) => m === log.module).map(([n]) => n);
  if (!names.length) return log;
  for (const n of names) log.runtime.mains.delete(n);
  return rehomeSession(log, log.runtime.module());
}
)};
const _rs_dispose = function _disposeSession(){return(
log => {
  for (const [n, m] of [...(log.runtime.mains ?? [])]) if (m === log.module) log.runtime.mains.delete(n);
  for (const v of [...log.runtime._variables]) if (v._module === log.module && v._type === 1) v.delete();
}
)};
const _rs_storable = function _storableMessages(){return(
// The part of a turn worth keeping: messages added since `before` (a Set of message objects taken before
// send), minus the system prompt (send() re-adds it) and <environment> context blocks (regenerated
// every turn, and they carry the page URL).
(messages, before) => messages.filter((m, i) =>
  !before.has(m) &&
  !(i === 0 && m.role === "system") &&
  !(m.role === "system" && typeof m.content === "string" && m.content.startsWith("<environment")))
)};
const _rs_test_roundtrip = async function _test_session_roundtrip(createSessionLog,appendTurn,readMessages,readTurns,listSessions,saveSession,unsaveSession,disposeSession,sessionName,runtime,expect){
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const log = await createSessionLog(runtime, { title: "test" });
  try {
    const t1 = [
      { role: "user", content: [{ type: "text", text: "look" }, { type: "image_url", image_url: { url: png } }] },
      { role: "assistant", content: "it has <" + "/script> in it" }
    ];
    const t2 = [{ role: "user", content: "again" }, { role: "assistant", content: "ok" }];
    const thought = "x".repeat(24990) + "END";
    Object.defineProperty(t2[1], "reasoning", { value: thought, enumerable: false });
    const t3 = [{ role: "user", content: "instead" }, { role: "assistant", content: "branch" }];
    const def = id => [...runtime._variables].find(v => v._module === log.module && v._name === id)._definition;
    const id1 = await appendTurn(log, { messages: t1, created: "2026-09-25T10:00:00.000Z" });
    expect(id1).toMatch(/^turn_[a-z0-9]+_[a-z0-9]+$/);
    const first = def(id1);
    const id2 = await appendTurn(log, { parent: id1, messages: t2, status: "aborted", error: "stopped", created: "2026-09-25T10:01:00.000Z" });
    // append-only: the earlier turn's definition is untouched
    expect(def(id1)).toBe(first);
    expect(String(first)).not.toContain("<" + "/script>");
    // PutGet: reading back gives exactly what was appended, image rehydrated
    expect(await readMessages(log)).toEqual([...t1, ...t2]);
    // a second child of id1 is a branch; the latest turn is the default head, the other stays addressable
    const id3 = await appendTurn(log, { parent: id1, messages: t3, created: "2026-09-25T10:02:00.000Z" });
    expect(await readMessages(log)).toEqual([...t1, ...t3]);
    expect(await readMessages(log, id2)).toEqual([...t1, ...t2]);
    expect(await readMessages(log, null)).toEqual([]);
    const turns = await readTurns(log);
    expect([...turns.values()].map(t => [t.id, t.parent, t.status]).sort()).toEqual([[id1, null, "complete"], [id2, id1, "aborted"], [id3, id1, "complete"]].sort());
    // reasoning: stored capped to its tail, read back readable but off the wire
    const storedR = turns.get(id2).messages[1].reasoning;
    expect(storedR.startsWith("\u2026[4993 chars cut]\n")).toBe(true);
    expect(storedR.endsWith("END")).toBe(true);
    const back = (await readMessages(log, id2))[3];
    expect(back.reasoning).toBe(storedR);
    expect(Object.keys(back)).not.toContain("reasoning");
    expect(JSON.stringify(back)).not.toContain("END");
    expect(turns.get(id1).messages[0].content[1]).toEqual({ type: "image_attachment", name: id1 + "_0.png", mimeType: "image/png" });
    // saved iff main
    const find = async () => (await listSessions(runtime)).find(s => s.module === log.module);
    expect((await find()).saved).toBe(false);
    const before = log.module;
    await saveSession(log);
    // saving moves the log into a module that was a main from its first variable; the old one is emptied
    expect(log.module).not.toBe(before);
    expect([...runtime._variables].some(v => v._module === before && v._type === 1)).toBe(false);
    expect(await readMessages(log)).toEqual([...t1, ...t3]);
    expect(runtime.mains.get(sessionName("robocoop5-session", log.meta.id))).toBe(log.module);
    expect((await find()).saved).toBe(true);
    await unsaveSession(log);
    expect((await find()).saved).toBe(false);
    return "round trip, append-only, branch + latest head, image attachment, reasoning cap, save/unsave";
  } finally {
    disposeSession(log);
  }
};
const _rs_test_storable = function _test_storableMessages(storableMessages,expect){
  const sys = { role: "system", content: "prompt" };
  const old = { role: "user", content: "earlier" };
  const env = { role: "system", content: "<environment scope=\"turn\">x</environment>" };
  const watch = { role: "system", content: "Watch updates: spec 3/3" };
  const u = { role: "user", content: "now" };
  const a = { role: "assistant", content: "done" };
  expect(storableMessages([sys, old, env, u, watch, a], new Set([old]))).toEqual([u, watch, a]);
  return "drops prompt, earlier turns and environment blocks; keeps notices";
};

const _rs_controller = function _createSessionController(listSessions,openSessionLog,createSessionLog,appendTurn,readTurns,latestTurn,turnChain,restoreMessages,saveSession,unsaveSession,storableMessages,disposeSession,DEFAULT_GROUP){return(
// Every session known to this page, and the one path that commits a turn. One controller serves every chat
// on the page; which session a chat shows is the chat's business. Turns stream into session.messages; the log
// is written once, when send() settles, so a background turn still commits after its chat switched away.
// An entry's `head` is the turn its transcript ends at; the next turn is committed as its child.
// Agents are built by the caller: `use(e, build)` gives an entry a session from `build()`, and a different
// `build` (another chat's options, or a new makeSession once a key is entered) swaps the agent and keeps
// the messages. An entry can be asked for by id (`open`): until refresh() finds a saved log with that id it is a
// placeholder, and refresh adopts the log into it rather than listing the same session twice.
({ runtime }) => {
  const entries = [];
  const listeners = new Set();
  const nodeOf = new WeakMap();  // stored message object -> id of the turn it belongs to
  const emit = () => { for (const f of listeners) try { f(ctl); } catch (e) { console.error(e); } };
  const titleOf = input => {
    const t = typeof input === "string" ? input : input?.text || "";
    return t.trim().replace(/\s+/g, " ").slice(0, 60) || "untitled";
  };
  const ensureLog = async entry => {
    entry.log ??= await createSessionLog(runtime, { id: entry.id ?? undefined, title: entry.title, group: entry.group });
    return entry.log;
  };
  // Point the entry's session at `head` (undefined = the latest turn): its messages become that chain.
  const load = async (e, head) => {
    e.turns = e.log ? await readTurns(e.log) : new Map();
    if (head === undefined) head = latestTurn(e.turns);
    const chain = turnChain(e.turns, head);
    const msgs = await restoreMessages(e.log, chain.flatMap(t => t.messages));
    let k = 0;
    for (const t of chain) for (const _ of t.messages) nodeOf.set(msgs[k++], t.id);
    e.session.messages.length = 0;
    e.session.messages.push(...msgs);
    e.head = head;
  };
  let refreshing = Promise.resolve();
  const refreshOnce = async () => {
    for (const s of await listSessions(runtime)) {
      const group = s.meta.group ?? DEFAULT_GROUP;
      let e = entries.find(x => x.log?.module === s.module);
      if (!e && (e = entries.find(x => !x.log && x.id === s.id && x.group === group))) {
        e.log = await openSessionLog(runtime, s.module);
        e.title = s.meta.title || e.title;
        e.created = s.meta.created;
        if (e.session && !e.busy && !e.session.messages.length) await load(e, undefined);
      }
      if (!e) {
        e = { id: s.id, group, title: s.meta.title || s.id, created: s.meta.created, session: null, build: null, log: await openSessionLog(runtime, s.module), saved: s.saved, busy: false, head: null, turns: new Map() };
        entries.push(e);
      }
      e.saved = s.saved;
    }
    entries.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    emit();
    return entries;
  };
  const ctl = {
    entries,
    nodeOf: m => nodeOf.get(m) ?? null,
    // Turns sharing `id`'s parent, oldest first: the branches a user message could show.
    siblings(e, id) {
      const t = e.turns?.get(id);
      if (!t) return [];
      return [...e.turns.values()].filter(x => x.parent === t.parent)
        .sort((a, b) => String(a.created).localeCompare(String(b.created))).map(x => x.id);
    },
    async checkout(e, head) {
      if (e.busy) throw new Error("session is busy");
      await load(e, head);
      emit();
      return e;
    },
    // Back up to just before the turn holding message `m`; the next send starts a sibling branch.
    forkBefore(e, m) {
      const id = nodeOf.get(m);
      return ctl.checkout(e, id ? (e.turns.get(id)?.parent ?? null) : e.head);
    },
    // Show the branch rooted at turn `id`, at its most recent turn.
    showBranch(e, id) { return ctl.checkout(e, latestTurn(e.turns, id)); },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    // Tell the chats an entry changed outside the controller (another module set a flag such as `orphaned`).
    touch() { emit(); },
    // Serialised: every chat calls refresh when it is built, and two overlapping passes both pushed an entry for
    // the same new module.
    refresh() { return (refreshing = refreshing.then(refreshOnce, refreshOnce)); },
    create({ group = DEFAULT_GROUP, id = null } = {}) {
      const e = { id, group, title: "new session", created: new Date().toISOString(), session: null, build: null, log: null, saved: false, busy: false, head: null, turns: new Map() };
      entries.unshift(e);
      emit();
      return e;
    },
    // The entry for session `id` in `group`, or a placeholder that the first send (or refresh) gives a log.
    open({ group = DEFAULT_GROUP, id }) {
      return entries.find(x => x.group === group && (x.id ?? x.log?.meta.id) === id) ?? ctl.create({ group, id });
    },
    // Delete a session: its log module leaves mains and loses its cells.
    remove(e) {
      if (e.busy) throw new Error("session is busy");
      if (e.log) disposeSession(e.log);
      const i = entries.indexOf(e);
      if (i >= 0) entries.splice(i, 1);
      emit();
    },
    async use(e, build) {
      if (e.session && e.build === build) return e;
      if (e.busy) return e;  // never swap the agent under a running turn
      const prev = e.session;
      e.session = build();
      e.build = build;
      try { prev?.dispose?.(); } catch (x) {}  // releases its watches
      if (prev) e.session.messages.push(...prev.messages);
      else await load(e, undefined);
      emit();
      return e;
    },
    async setSaved(e, on) {
      await ensureLog(e);
      on ? await saveSession(e.log) : await unsaveSession(e.log);
      e.saved = !!on;
      emit();
    },
    async send(e, input, callbacks) {
      const before = new Set(e.session.messages);
      const parent = e.head, created = new Date().toISOString();
      if (!e.log && e.title === "new session") e.title = titleOf(input);
      e.busy = true;
      emit();
      let status = "complete", error = null;
      try {
        return await e.session.send(input, callbacks);
      } catch (err) {
        status = "aborted";
        error = err?.message ?? String(err);
        throw err;
      } finally {
        const messages = storableMessages(e.session.messages, before);
        if (messages.length) {
          const id = await appendTurn(await ensureLog(e), { parent, messages, status, error, created });
          for (const m of messages) nodeOf.set(m, id);
          e.turns.set(id, { id, parent, created });
          e.head = id;
        }
        e.id = e.log?.meta.id ?? e.id;
        e.busy = false;
        emit();
      }
    }
  };
  return ctl;
}
)};
const _rs_test_peek = async function _test_peekValues(peekValues,defineLiteral,realize,runtime,expect){
  const m = runtime.module();
  try {
    await defineLiteral(runtime, m, "lit_a", { x: "<" + "/script>", n: 1 });
    const [fn] = await realize(["function _lit_b(){return(\n" + JSON.stringify({ y: [1, 2] }) + "\n)}"], runtime);
    m.variable().define("lit_b", [], fn);  // no observer: never computed, so peek must parse the source
    const count = () => [...runtime._variables].filter(v => v._module === m).length;
    const n = count();
    expect(await peekValues(runtime, m, ["lit_a", "lit_b"])).toEqual([{ x: "<" + "/script>", n: 1 }, { y: [1, 2] }]);
    expect(count()).toBe(n);
    return "reads computed and uncomputed literals, defines no variable";
  } finally {
    for (const v of [...runtime._variables]) if (v._module === m) v.delete();
  }
};
const _rs_test_controller = async function _test_session_controller(createSessionController,disposeSession,runtime,expect){
  const fake = () => {
    const messages = [];
    return { messages, async send(input) {
      if (input === "boom") throw new Error("boom");
      messages.push({ role: "user", content: input }, { role: "assistant", content: "re: " + input });
    } };
  };
  const a = createSessionController({ runtime });
  const e = await a.use(a.create({ group: "rc5-test" }), fake);
  let logs = [];
  try {
    await a.send(e, "hello there");
    await expect(a.send(e, "boom")).rejects.toThrow("boom");
    expect(e.title).toBe("hello there");
    expect(e.log).toBeTruthy();
    logs.push(e.log);
    await a.setSaved(e, true);
    expect([...runtime.mains.keys()]).toContain("@rc5-test/" + e.log.meta.id);
    // a fresh controller stands in for a reload: it finds the session by reflection and resumes it
    const b = createSessionController({ runtime });
    await b.refresh();
    const found = b.entries.find(x => x.log.module === e.log.module);
    expect(found.saved).toBe(true);
    expect(found.group).toBe("rc5-test");
    expect(found.session).toBe(null);
    await b.use(found, fake);
    expect(found.session.messages).toEqual([
      { role: "user", content: "hello there" }, { role: "assistant", content: "re: hello there" }
    ]);
    // a different builder (another chat, or a new makeSession) swaps the agent and keeps the transcript
    const other = () => fake();
    const before = found.session;
    await b.use(found, other);
    expect(found.session).not.toBe(before);
    expect(found.session.messages.length).toBe(2);
    // the failed send committed nothing (it pushed no messages) and did not break the next one
    await b.send(found, "second");
    expect(found.session.messages.length).toBe(4);
    // edit-and-resend: back up to before "second", send something else -> a sibling branch
    const second = found.session.messages[2];
    const secondId = b.nodeOf(second);
    await b.forkBefore(found, second);
    expect(found.session.messages.map(m => m.content)).toEqual(["hello there", "re: hello there"]);
    await new Promise(r => window.setTimeout(r, 5));
    await b.send(found, "third");
    const thirdId = found.head;
    expect(b.siblings(found, thirdId)).toEqual([secondId, thirdId]);
    // a reload opens the latest branch; the older one is still one step away
    const c = createSessionController({ runtime });
    await c.refresh();
    const again = c.entries.find(x => x.log.module === e.log.module);
    await c.use(again, fake);
    expect(again.session.messages.map(m => m.content)).toEqual(["hello there", "re: hello there", "third", "re: third"]);
    await c.showBranch(again, secondId);
    expect(again.session.messages.map(m => m.content)).toEqual(["hello there", "re: hello there", "second", "re: second"]);
    return "create in a group, commit on settle, save as @group/id, rediscover, resume, swap agent, fork, reopen at latest, switch branch";
  } finally {
    for (const l of logs) disposeSession(l);
  }
};
const _rs_test_open = async function _test_session_controller_open_by_id(createSessionController,runtime,expect){
  const fake = () => {
    const messages = [];
    return { messages, async send(input) { messages.push({ role: "user", content: input }, { role: "assistant", content: "re: " + input }); } };
  };
  const group = "rc5-open-test", id = "t" + Math.random().toString(36).slice(2, 8);
  const a = createSessionController({ runtime });
  const e = a.open({ group, id });
  expect(a.open({ group, id })).toBe(e);
  expect(a.open({ group: "other-" + group, id })).not.toBe(e);
  await a.use(e, fake);
  try {
    await a.send(e, "first");
    expect(e.log.meta.id).toBe(id);
    await a.setSaved(e, true);
    expect(runtime.mains.get("@" + group + "/" + id)).toBe(e.log.module);
    // a reload: the chat asks for the id before refresh has run, then refresh finds the saved log
    const b = createSessionController({ runtime });
    const early = b.open({ group, id });
    await b.use(early, fake);
    expect(early.session.messages).toEqual([]);
    await Promise.all([b.refresh(), b.refresh()]);
    expect(b.entries.filter(x => x.group === group && (x.id ?? x.log?.meta.id) === id).length).toBe(1);
    expect(early.log.module).toBe(e.log.module);
    expect(early.session.messages.map(m => m.content)).toEqual(["first", "re: first"]);
    // remove disposes the log: out of mains, and a fresh controller no longer finds it
    b.remove(early);
    expect(runtime.mains.has("@" + group + "/" + id)).toBe(false);
    const c = createSessionController({ runtime });
    await c.refresh();
    expect(c.entries.some(x => x.id === id && x.group === group)).toBe(false);
    return "open by id, placeholder adopted by refresh (one entry), concurrent refreshes, remove";
  } finally {
    if (runtime.mains.get("@" + group + "/" + id)) runtime.mains.delete("@" + group + "/" + id);
  }
};

const _rs_rule_self_edit = function _rule_beforeTool_self_edit(runtime,SESSION_KIND){return(
(() => {
  const WRITES = new Set(["write_file", "edit_file", "attach_file"]);
  const moduleOf = args => (/@[^/\s]+\/[^/\s]+?(?=\.js\b|\/|$)/.exec(String(args?.file_path ?? args?.module ?? "")) || [""])[0];
  // a session log is a module holding a session_meta cell: found by content, so in any group
  const isSessionModule = name => {
    const m = runtime.mains?.get(name);
    return !!m && [...runtime._variables].some(v => v._module === m && v._name === "session_meta");
  };
  const UI = "@tomlarkworthy/robocoop-5";
  return {
    id: "self_edit", hook: "beforeTool", order: 0,
    evidence: { run: "2026-09-29", what: 'Tom: "Yes allow UI". The chat UI module is writable; the modules the agent runs in, and session logs, are not' },
    check: ({ name, args }) => {
      if (!WRITES.has(name)) return null;
      const target = moduleOf(args);
      if (target.startsWith(UI) && target !== UI)
        return `${target} is read-only to you: the @tomlarkworthy/robocoop-5-* modules are the agent you are running in (only the chat UI, ${UI}, is writable). ` +
          `Do not change it another way (eval_js, runtime internals): that is the same write. If the user asked for a change to this chat, ` +
          `reply with the cell and the exact edit it needs so they can make it in the editor, and end the turn.`;
      if (isSessionModule(target) ||
          String(args?.content ?? args?.new_string ?? "").includes(SESSION_KIND))
        return `writes to ${target || "that file"} are not allowed (session logs and robocoop-5 are protected)`;
      return null;
    }
  };
})()
)};
const _rs_doc_rule_self_edit = function _doc_rule_beforeTool_self_edit(md){return(
md`**\`rule_beforeTool_self_edit\`** (order 0, before every other \`beforeTool\` rule). Refuses \`write_file\`, \`edit_file\` and \`attach_file\` into a \`@tomlarkworthy/robocoop-5-*\` module or into a session log, and any write whose text carries the session-log marker. The chat UI module, \`@tomlarkworthy/robocoop-5\`, stays writable. It is registered for every agent on the page. It constrains the model, not the page: a tool that runs code (\`eval_js\`) can reach round it, so an agent that must be fenced should not be given such a tool.`
)};
const _rs_test_self_edit_fires = function _test_rule_self_edit_fires(rule_beforeTool_self_edit,SESSION_KIND)
{
  const r = rule_beforeTool_self_edit.check({ name: "edit_file", args: { file_path: "/src/@tomlarkworthy/robocoop-5-core.js", old_string: "a", new_string: "b" } });
  if (!/^@tomlarkworthy\/robocoop-5-core is read-only to you/.test(r ?? "")) throw new Error("got " + JSON.stringify(r));
  const log = rule_beforeTool_self_edit.check({ name: "write_file", args: { file_path: "/src/@user/app.js", content: "x = " + JSON.stringify(SESSION_KIND) } });
  if (log !== "writes to @user/app are not allowed (session logs and robocoop-5 are protected)") throw new Error("got " + JSON.stringify(log));
  return r.slice(0, 60);
};
const _rs_test_self_edit_silent = function _test_rule_self_edit_silent(rule_beforeTool_self_edit)
{
  const quiet = (name, args, why) => { if (rule_beforeTool_self_edit.check({ name, args }) !== null) throw new Error("fired on " + why); };
  quiet("write_file", { file_path: "/src/@tomlarkworthy/robocoop-5.js", content: "x = 1" }, "the chat UI module");
  quiet("write_file", { file_path: "/src/@user/app.js", content: "x = 1" }, "a user module");
  quiet("read_file", { file_path: "/src/@tomlarkworthy/robocoop-5-core.js" }, "a read");
  quiet("eval_js", { module: "@tomlarkworthy/robocoop-5-core", code: "1" }, "eval_js");
  return "silent";
};
const _rs_sessionRules = function _sessionRules(registerRule,unregisterRule,invalidation,rule_beforeTool_self_edit)
{
  // The chat's rc5_boot depends on this cell, so every agent on a page with a chat has the refusal.
  const rules = [rule_beforeTool_self_edit];
  rules.forEach(r => registerRule(r));
  invalidation.then(() => rules.forEach(r => unregisterRule(r)));
  return rules.map(r => r.hook + ":" + r.id);
};
const _rs_guardTools = function _guardTools(rule_beforeTool_self_edit){return(
// The self-edit refusal and an agent's beforeTool / afterTool, wrapped round a list of tools. makeSession does
// this for its agents through the beforeTool and afterTool hooks; this is the same thing for a caller that
// holds tools and no session.
(() => {
  const cache = new WeakMap();
  const noHooks = {};
  const wrap = (tool, hooks) => ({
    ...tool,
    execute: async (args, ctx) => {
      const why = rule_beforeTool_self_edit.check({ name: tool.id, args }) ?? (hooks.beforeTool?.({ name: tool.id, args }) || null);
      if (why) return { title: tool.id + " refused", output: "Refused by guardrail: " + why, metadata: { refused: true } };
      const result = await tool.execute(args, ctx);
      return hooks.afterTool ? await hooks.afterTool({ name: tool.id, args, result }) ?? result : result;
    }
  });
  return (tools, hooks = noHooks) => {
    let byTool = cache.get(hooks);
    if (!byTool) cache.set(hooks, byTool = new WeakMap());
    return tools.map(t => {
      if (!byTool.has(t)) byTool.set(t, wrap(t, hooks));
      return byTool.get(t);
    });
  };
})()
)};
const _rs_test_guard = async function _test_guardTools(guardTools,createSessionLog,saveSession,disposeSession,runtime,expect){
  const tool = id => ({ id, description: id, parameters: {}, execute: async args => ({ title: id, output: "ran " + id + " " + JSON.stringify(args), metadata: {} }) });
  const tools = [tool("read_file"), tool("write_file")];
  const [, write] = guardTools(tools);
  const log = await createSessionLog(runtime, { title: "guard", group: "rc5-guard-test" });
  try {
    await saveSession(log);
    const path = "/src/@rc5-guard-test/" + log.meta.id + ".js";
    const refused = await write.execute({ file_path: path, content: "" });
    expect(refused.metadata.refused).toBe(true);
    expect(refused.output).toContain("Refused by guardrail");
    expect((await write.execute({ file_path: "/src/@tomlarkworthy/robocoop-5-engine.js" })).metadata.refused).toBe(true);
    expect((await write.execute({ file_path: "/src/@tomlarkworthy/robocoop-5-sessions.js" })).metadata.refused).toBe(true);
    expect((await write.execute({ module: "@tomlarkworthy/robocoop-5-engine" })).metadata.refused).toBe(true);
    expect((await write.execute({ file_path: "/src/@tomlarkworthy/robocoop-5.js", content: "x = 1" })).output).toContain("ran write_file");
    expect((await write.execute({ file_path: "/src/@user/app.js", content: "x = \"robocoop-5/session\"" })).metadata.refused).toBe(true);
    expect((await write.execute({ file_path: "/src/@user/app.js", content: "x = 1" })).output).toContain("ran write_file");
  } finally {
    disposeSession(log);
  }
  const hooks = {
    beforeTool: ({ name, args }) => name === "read_file" && args.file_path.includes("secret") ? "no secrets" : null,
    afterTool: ({ result }) => ({ ...result, output: result.output.toUpperCase() })
  };
  const [read] = guardTools(tools, hooks);
  expect((await read.execute({ file_path: "/secret.txt" })).output).toBe("Refused by guardrail: no secrets");
  expect((await read.execute({ file_path: "/a.txt" })).output).toContain("RAN READ_FILE");
  // wrapping is stable per (hooks, tool), so the loop sees the same objects step to step
  expect(guardTools(tools, hooks)[0]).toBe(read);
  return "protected by content (any group), robocoop-5-* protected, chat UI writable, beforeTool refusal, afterTool rewrite, stable wrappers";
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));
  main.define("module @tomlarkworthy/fileattachments", async () => runtime.module((await import("/@tomlarkworthy/fileattachments.js?v=4")).default));
  main.define("module @tomlarkworthy/jest-expect-standalone", async () => runtime.module((await import("/@tomlarkworthy/jest-expect-standalone.js?v=4")).default));
  main.define("module @tomlarkworthy/robocoop-5-tools", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-tools.js?v=4")).default));
  main.define("registerRule", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("registerRule", _));
  main.define("unregisterRule", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("unregisterRule", _));
  $def("_rs_doc", null, ["md"], _rs_doc);
  $def("_rs_kind", "SESSION_KIND", [], _rs_kind);
  $def("_rs_ns", "DEFAULT_GROUP", [], _rs_ns);
  $def("_rs_sessionName", "sessionName", [], _rs_sessionName);
  $def("_rs_turnName", "newTurnName", [], _rs_turnName);
  $def("_rs_encode", "encodeLiteral", [], _rs_encode);
  $def("_rs_newId", "newSessionId", [], _rs_newId);
  $def("_rs_readValues", "readValues", [], _rs_readValues);
  $def("_rs_defineLiteral", "defineLiteral", ["realize","encodeLiteral"], _rs_defineLiteral);
  $def("_rs_turnNumbers", "turnNames", [], _rs_turnNumbers);
  $def("_rs_peek", "peekValues", ["readValues"], _rs_peek);
  $def("_rs_open", "openSessionLog", ["peekValues","SESSION_KIND"], _rs_open);
  $def("_rs_create", "createSessionLog", ["newSessionId","defineLiteral","SESSION_KIND","openSessionLog","DEFAULT_GROUP"], _rs_create);
  $def("_rs_extImages", "externaliseImages", ["createFileAttachment","setFileAttachment"], _rs_extImages);
  $def("_rs_rehydrate", "rehydrateImages", ["readValues"], _rs_rehydrate);
  $def("_rs_keepReasoning", "withStoredReasoning", [], _rs_keepReasoning);
  $def("_rs_restore", "restoreMessages", ["rehydrateImages"], _rs_restore);
  $def("_rs_append", "appendTurn", ["newTurnName","externaliseImages","defineLiteral","withStoredReasoning"], _rs_append);
  $def("_rs_readTurns", "readTurns", ["turnNames","peekValues"], _rs_readTurns);
  $def("_rs_latest", "latestTurn", [], _rs_latest);
  $def("_rs_chain", "turnChain", [], _rs_chain);
  $def("_rs_readMessages", "readMessages", ["readTurns","latestTurn","turnChain","restoreMessages"], _rs_readMessages);
  $def("_rs_list", "listSessions", ["peekValues","SESSION_KIND","sessionName","DEFAULT_GROUP"], _rs_list);
  $def("_rs_rehome", "rehomeSession", ["peekValues","readValues","turnNames","defineLiteral","createFileAttachment","setFileAttachment"], _rs_rehome);
  $def("_rs_save", "saveSession", ["sessionName","createModule","rehomeSession","DEFAULT_GROUP"], _rs_save);
  $def("_rs_unsave", "unsaveSession", ["rehomeSession"], _rs_unsave);
  $def("_rs_dispose", "disposeSession", [], _rs_dispose);
  $def("_rs_storable", "storableMessages", [], _rs_storable);
  $def("_rs_controller", "createSessionController", ["listSessions","openSessionLog","createSessionLog","appendTurn","readTurns","latestTurn","turnChain","restoreMessages","saveSession","unsaveSession","storableMessages","disposeSession","DEFAULT_GROUP"], _rs_controller);
  $def("_rs_test_open", "test_session_controller_open_by_id", ["createSessionController","runtime","expect"], _rs_test_open);
  $def("_rs_test_peek", "test_peekValues", ["peekValues","defineLiteral","realize","runtime","expect"], _rs_test_peek);
  $def("_rs_test_controller", "test_session_controller", ["createSessionController","disposeSession","runtime","expect"], _rs_test_controller);
  $def("_rs_rule_self_edit", "rule_beforeTool_self_edit", ["runtime","SESSION_KIND"], _rs_rule_self_edit);
  $def("_rs_doc_rule_self_edit", null, ["md"], _rs_doc_rule_self_edit);
  $def("_rs_test_self_edit_fires", "test_rule_self_edit_fires", ["rule_beforeTool_self_edit","SESSION_KIND"], _rs_test_self_edit_fires);
  $def("_rs_test_self_edit_silent", "test_rule_self_edit_silent", ["rule_beforeTool_self_edit"], _rs_test_self_edit_silent);
  $def("_rs_sessionRules", "sessionRules", ["registerRule","unregisterRule","invalidation","rule_beforeTool_self_edit"], _rs_sessionRules);
  $def("_rs_guardTools", "guardTools", ["rule_beforeTool_self_edit"], _rs_guardTools);
  $def("_rs_test_guard", "test_guardTools", ["guardTools","createSessionLog","saveSession","disposeSession","runtime","expect"], _rs_test_guard);
  $def("_rs_test_roundtrip", "test_session_roundtrip", ["createSessionLog","appendTurn","readMessages","readTurns","listSessions","saveSession","unsaveSession","disposeSession","sessionName","runtime","expect"], _rs_test_roundtrip);
  $def("_rs_test_storable", "test_storableMessages", ["storableMessages","expect"], _rs_test_storable);
  main.define("realize", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("realize", _));
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));
  main.define("createModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("createModule", _));
  main.define("createFileAttachment", ["module @tomlarkworthy/fileattachments", "@variable"], (_, v) => v.import("createFileAttachment", _));
  main.define("setFileAttachment", ["module @tomlarkworthy/fileattachments", "@variable"], (_, v) => v.import("setFileAttachment", _));
  main.define("expect", ["module @tomlarkworthy/jest-expect-standalone", "@variable"], (_, v) => v.import("expect", _));
  return main;
}
