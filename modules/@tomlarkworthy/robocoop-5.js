const _ka663b = function _robocoop_5(robocoop5,invalidation){return(
robocoop5({ settings: true, invalidation })
)};
const _rc5doc = function _rc5_doc(md){return(
md`### Adding a chat

\`robocoop5(options)\` returns a chat. The chat above is \`robocoop5({ settings: true, invalidation })\`. Another notebook imports it and passes what differs:

\`\`\`js
import {robocoop5, defaultWatches} from "@tomlarkworthy/robocoop-5"

reviewer = robocoop5({
  group: "reviews",          // sessions save as @reviews/<id>; default "robocoop5-session"
  model: "openai/gpt-5",     // a value, or a function read every step; default: the settings panel
  system: "Review only.",    // the same
  tools: ts => ts.filter(t => !/write|edit|eval|python/.test(t.id)),
  hooks: {
    beforeTool: ({ name, args }) => null,       // return a string to refuse the call with that reason
    afterTool: ({ name, args, result }) => {},  // return a replacement result
    beforeComplete: info => null                // return a string to reject task_complete; info.summary is its text
  },
  height: 500,               // px or a CSS length ("80vh"); default 600. Drag the bottom edge to resize
  persist: true,             // save every session as a main (goes into the file on the next save);
                             // default false: a "save" checkbox per session
  settings: false,           // key / model / prompt panel; one chat per page can host it
  watches: () => [...defaultWatches(), { label: "rows", read: () => rows }],
                             // values the agent is told about each step: in full on the first step, then
                             // only what changed. Default: the module list and every erroring cell
  invalidation               // detaches the chat's listeners when the cell re-runs
})
\`\`\`

Every chat lists every session on the page. Writes into a saved session module, or into robocoop-5, are refused whatever the hooks say. That limits the model, not the page: \`eval_js\` and \`run_python\` run arbitrary code, so drop them from \`tools\` to confine an agent.

A re-run cell shows the session it was showing, found by \`group\`. The cells below it hold state shared by every chat on the page.`
)};
const _rc5build = function _robocoop5(html,modelView,toolLabel,summarizeTurn,rc5_controller,rc5_agents,rc5_lastShown,rc5_module,keepalive,guardTools,DEFAULT_GROUP,runtime,linkTo,rc5_palette,rc5_unsnapshotted,rc5_pageSheets,rc5_settingsPanel,rc5_heights,defaultWatches,rc5_pendingStarts,rc5_folds,rc5_ui_renderContent,rc5_ui_bubble,rc5_ui_activityLine,rc5_ui_renderThumbs,rc5_ui_syncResolved,rc5_ui_renderMsg){return(
// One chat. Every option is optional. `group` names the modules its sessions are saved as (@<group>/<id>)
// and is how a re-run cell finds the session it was showing; `model`/`system` are a value or a function
// read every step (omitted = the settings panel's); `tools` maps the registered tools; `hooks` holds
// beforeTool / afterTool / beforeComplete; `persist` saves every session after its first turn; `height` is px or a CSS length, and the grip under
// the input bar resizes it (kept per group across re-runs until `height` itself changes). Only one chat per page can host the settings panel.
// `session` shows one session by id instead of the group's last one; `compact` drops the session bar, settings,
// model line and ⟲ and folds to a 💬 N badge; `start` is sent when the chat opens on a session with no turns.
// `controller` and `agent` (a function returning a session) replace the page's controller and makeSession; tests
// pass a fake agent. This cell depends on constants only, so a module write does not rebuild a chat.
({ group = DEFAULT_GROUP, session: sessionId = null, compact = false, start = null, model = null, system = null, tools = null, hooks = {}, persist = false, height = 600, settings = false, watches = defaultWatches, controller: ctl = rc5_controller, agent = null, invalidation = null } = {}) => {
  keepalive(rc5_module, 'rc5_boot');  // registers the tools and context providers, and tracks makeSession
  const C = rc5_palette;
  const read = v => typeof v === 'function' ? v() : v;
  // One agent builder per makeSession version: a key entered later is a new makeSession, and use() then
  // swaps the agent under the entry and keeps its messages.
  let built = { makeSession: null, build: null };
  const builder = () => {
    const ms = agent ?? rc5_agents.makeSession;
    if (built.makeSession !== ms)
      // The page's makeSession runs `hooks` itself, as rules. An `agent` passed in is not known to, so it is
      // handed tools already wrapped, as every agent was before the hooks existed.
      built = { makeSession: ms, build: () => ms({ model, system, watches: typeof watches === 'function' ? watches() : watches ?? [],
        ...(agent ? { toolsTransform: ts => guardTools(tools ? tools(ts) : ts, hooks), completeGuard: hooks.beforeComplete ?? null }
                  : { toolsTransform: tools, hooks }) }) };
    return built.build;
  };
  const ready = e => (agent ? Promise.resolve() : rc5_agents.ready).then(() => ctl.use(e, builder()));
  // The chat is a facade over the controller's sessions; `entry`/`session` are whichever one it shows.
  // rc5_lastShown belongs to the page's controller; a chat on another controller keeps its own.
  const shown = ctl === rc5_controller ? rc5_lastShown : new Map();
  const sid = sessionId == null ? null : String(sessionId);
  let entry = sid != null ? ctl.open({ group, id: sid }) : shown.get(group) ?? ctl.create({ group });
  if (sid == null) shown.set(group, entry);
  let session = entry.session;
  const size = rc5_heights.get(group);
  const cssHeight = typeof height === 'number' ? height + 'px' : String(height);
  const root = html`<div style="display:flex;flex-direction:column;height:${ size?.param === cssHeight && !compact ? size.px + 'px' : cssHeight };min-height:${ compact ? 160 : 200 }px;box-sizing:border-box;font:13px/1.55 ui-monospace,Menlo,monospace;color:${ C.fg };background:${ C.bg }"><h1 style="display: none;">Roboco-op 5</h1></div>`;
  root.dataset.rc5Group = group;
  if (sid != null) root.dataset.rc5Session = sid;
  // Compact: everything but the badge lives in `shell`, so folding hides one node.
  const shell = compact ? html`<div style="display:flex;flex-direction:column;flex:1 1 auto;min-height:0"></div>` : root;
  if (settings && !compact) root.append(rc5_settingsPanel());
  const unsnapshotted = rc5_unsnapshotted, pageSheets = rc5_pageSheets;
  // ── sessions ─────────────────────────────────────────────────────────────
  const picker = html`<select title="Switch session" style="flex:1;min-width:0;background:${ C.input };color:${ C.fg };border:1px solid ${ C.border };border-radius:6px;font:inherit;padding:2px 4px"></select>`;
  const saveBox = html`<input type="checkbox" title="Saved sessions are mains: they go into the notebook on the next save">`;
  const saveLabel = html`<label style="display:${ persist ? 'none' : 'flex' };gap:4px;align-items:center;color:${ C.muted };cursor:pointer">${ saveBox } save</label>`;
  const sessBar = html`<div style="display:flex;gap:8px;align-items:center;padding:6px 10px;border-bottom:1px solid ${ C.border };font-size:12px"><span style="color:${ C.muted }">session</span></div>`;
  // A saved session is a main, so it has a name lopepage can open.
  const sessionLink = html`<a title="Open the session module" style="color:${ C.muted };text-decoration:none;display:none">open ↗</a>`;
  const savedName = () => entry.log && [...(runtime.mains ?? [])].find(([, m]) => m === entry.log.module)?.[0];
  sessionLink.addEventListener('click', () => { const n = savedName(); if (n) sessionLink.href = linkTo(n); });
  // A session another module flagged as orphaned (its annotation or prompt cell is gone) can be deleted here.
  const dropBtn = html`<button title="Delete this session: its annotation or prompt cell no longer exists" style="display:none;background:none;border:1px solid ${ C.err };color:${ C.err };border-radius:6px;cursor:pointer;font:inherit;padding:0 6px">delete orphan</button>`;
  sessBar.append(unsnapshotted(picker, 'flex:1;min-width:0;display:flex'), sessionLink, dropBtn, saveLabel);
  if (!compact) root.append(sessBar);
  const renderBar = () => {
    picker.replaceChildren(...ctl.entries.map((e, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = (e.orphaned ? '\u26A0 orphaned \u00B7 ' : '') + (e.saved ? '\u25CF ' : '\u25CB ') + (e.group === group ? '' : e.group + ': ') + e.title + (e.busy ? '  \u2026' : '');
      o.selected = e === entry;
      return o;
    }));
    saveBox.checked = !!entry.saved;
    dropBtn.style.display = entry.orphaned ? '' : 'none';
    headTitle.textContent = entry.title;
    const n = entry.saved && savedName();
    sessionLink.style.display = n ? '' : 'none';
    if (n) sessionLink.href = linkTo(n);
  };
  // ── transcript ───────────────────────────────────────────────────────────
  // flex:1 + min-height:0 scrolls when the pane bounds us; max-height is a fallback so the log
  // scrolls (and the input bar stays reachable) even when lopepage gives the cell an unbounded height.
  const log = html`<div style="flex:1 1 0;min-height:0;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px"></div>`;
  // ── compact header, badge and fold ─────────────────────────────────────────
  const headTitle = html`<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>`;
  const hbtn = (label, title) => html`<button title="${ title }" style="background:none;border:0;color:inherit;cursor:pointer;font:inherit;padding:0 3px">${ label }</button>`;
  const resolveBtn = hbtn('\u2713 resolve', 'Mark this thread resolved (its annotation dims)');
  resolveBtn.style.display = 'none';
  const fullLink = html`<a title="Continue in the full chat" style="color:inherit;text-decoration:none">\u2922 full chat</a>`;
  fullLink.href = linkTo('@tomlarkworthy/robocoop-5');
  const foldBtn = hbtn('\u25BE', 'Fold to a badge');
  const head = html`<div style="display:flex;gap:6px;align-items:center;padding:3px 8px;border-bottom:1px solid ${ C.border };font-size:11px;color:${ C.muted }"><span>\u{1F4AC}</span></div>`;
  head.append(headTitle, resolveBtn, fullLink, foldBtn);
  const badge = html`<button data-rc5-badge title="Open the thread" style="display:none;align-self:flex-start;background:${ C.bg };color:${ C.fg };border:1px solid ${ C.border };border-radius:12px;cursor:pointer;font:12px/1.4 system-ui,sans-serif;padding:2px 9px;box-shadow:0 1px 4px rgba(0,0,0,.18)"></button>`;
  const count = () => (session?.messages ?? []).filter(m => m.role === 'user' || (m.role === 'assistant' && m.content)).length;
  // The annotation box around this chat, when there is one (annotate's DOM, not an import).
  const annBox = () => root.closest?.('[data-ann-id]') ?? null;
  const isResolved = () => annBox()?.dataset.a2State === 'resolved';
  const syncResolved = rc5_ui_syncResolved({ root, resolveBtn, badge, count, annBox, isResolved });
  const tell = (type, detail) => root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  const foldKey = sid ?? group;
  const foldChosen = rc5_folds.has(foldKey);
  let folded = compact && (rc5_folds.get(foldKey) ?? true);
  const setFolded = f => {
    folded = !!f;
    rc5_folds.set(foldKey, folded);
    shell.style.display = folded ? 'none' : 'flex';
    badge.style.display = folded ? '' : 'none';
    root.style.height = folded ? 'auto' : cssHeight;
    root.style.minHeight = folded ? '0' : '160px';
    root.style.background = folded ? 'transparent' : C.bg;
    root.dataset.rc5Folded = String(folded);
    syncResolved();
    tell('a2-fold', { folded });
    if (!folded) whenShown(() => { ta.focus(); log.scrollTop = log.scrollHeight; });
  };
  // Runs `f` once the chat is in the document (an annotation box adopts it after the cell computes).
  const whenShown = (f, tries = 120) => root.isConnected ? f() : tries > 0 && window.requestAnimationFrame(() => whenShown(f, tries - 1));
  let stateObs = null;
  whenShown(() => {
    const box = annBox();
    if (box && compact) {
      stateObs = new MutationObserver(syncResolved);
      stateObs.observe(box, { attributes: true, attributeFilter: ['data-a2-state'] });
      tell('a2-fold', { folded });
    }
    syncResolved();
  });
  if (compact) {
    resolveBtn.addEventListener('click', () => {
      const next = isResolved() ? 'open' : 'resolved';
      tell('a2-state', { state: next });
      if (next === 'resolved') setFolded(true);
    });
    fullLink.addEventListener('click', () => {
      rc5_lastShown.set(DEFAULT_GROUP, entry);
      fullLink.href = linkTo('@tomlarkworthy/robocoop-5');
      ctl.touch?.();
    });
    foldBtn.addEventListener('click', () => setFolded(true));
    badge.addEventListener('click', () => setFolded(false));
    shell.append(head);
    root.append(badge, shell);
  }
  shell.append(unsnapshotted(log, 'flex:1 1 0;min-height:0;display:flex;flex-direction:column', pageSheets()));
  const bubble = rc5_ui_bubble({ C });
  // A user message is a string, or OpenAI content parts (text + image_url) when images were attached.
  const renderContent = rc5_ui_renderContent();
  // A re-run of the calling cell rebuilds this UI; a turn running in the controller survives it.
  let busy = !!entry.busy;
  // true from Send until the controller marks the entry busy; ready() can emit in between (first send on a
  // session with no agent yet), and the settle check below must not end a turn that has not started
  let starting = false;
  const errors = [];
  // surfaced agent failures (e.g. OpenRouter 402); part of render state so they persist
  let lastOutcome = null;
  // a turn-end summary shown when the agent stops WITHOUT a final reply (so it's never silent)
  // Live per-step status — a cheap, persistent line so a running turn is never silent. Updated directly
  // (textContent), NOT through the heavy render() that wipes+re-parses every bubble.
  let stepN = 0;
  const statusEl = document.createElement('div');
  statusEl.style.cssText = 'display:none;color:' + C.accent + ';font-size:12px;font-style:italic;padding:4px 10px;border-top:1px solid ' + C.border;
  const setStatus = txt => {
    statusEl.textContent = txt || '';
    statusEl.style.display = txt ? 'block' : 'none';
  };
  // ── live reasoning ────────────────────────────────────────────────────────
  // A thinking model streams its reasoning for seconds before its first visible token (measured on
  // mimo-v2.5-pro: 0.7–5.9s to the first reasoning delta, 9.0–40.3s to the first content/tool-call
  // delta), so the transcript used to sit blank for that whole window. ONE persistent <details> holds
  // it: chunks are appended to a single text node (appendData, O(1)) — never a re-render per token,
  // which would re-parse and relayout every bubble in the log on every chunk. render() is called
  // exactly once per step, when the block first appears.
  const thinkEl = document.createElement('details');
  thinkEl.style.cssText = 'display:none;color:' + C.muted + ';font-size:11.5px;padding:0 4px;opacity:.85';
  const thinkSum = document.createElement('summary');
  thinkSum.style.cssText = 'cursor:pointer;list-style-position:inside;font-style:italic';
  const thinkPre = document.createElement('pre');
  thinkPre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 0;max-height:9em;overflow-y:auto;color:' + C.muted + ';font-size:11px';
  const thinkText = document.createTextNode('');
  thinkPre.append(thinkText);
  thinkEl.append(thinkSum, thinkPre);
  let thinkChars = 0;    // characters streamed for the CURRENT step (0 ⇒ block is not in the transcript)
  let thinkAnchor = -1;  // messages.length when this step's thinking began → keeps it ABOVE the reply it produced
  const thinkReset = () => {
    thinkText.data = '';
    thinkChars = 0;
    thinkAnchor = -1;
    thinkEl.style.display = 'none';
  };
  const thinkAppend = chunk => {
    const first = thinkChars === 0;
    thinkChars += chunk.length;
    thinkText.appendData(chunk);
    thinkSum.textContent = '\u{1F4AD} thinking… ' + thinkChars + ' chars';
    if (first) {
      thinkAnchor = session?.messages.length ?? 0;
      thinkEl.open = true;
      thinkEl.style.display = '';
      render();  // once, to place the block; every later chunk is appendData only
    }
    log.scrollTop = log.scrollHeight;
  };
  // The moment real output lands, the thinking is history: collapse it (kept, subdued, expandable) so a
  // wall of deliberation never pushes the actual answer off-screen.
  const thinkSettle = () => {
    if (!thinkChars)
      return;
    thinkEl.open = false;
    thinkSum.textContent = '\u{1F4AD} thought ' + thinkChars + ' chars';
  };
  // Memoized render: md-parse each message bubble ONCE per content change (cached by message identity in a
  // WeakMap), reuse the node otherwise, then reconcile with replaceChildren. With no terminal pane, an
  // assistant message's tool_calls render as a compact muted activity line so the agent's work is visible
  // in place (the transcript is the ONLY surface).
  const msgCache = new WeakMap();
  const activityLine = rc5_ui_activityLine({ C });
  const cacheKey = m => m.role === 'user'
    ? 'u|' + ctl.nodeOf(m) + '|' + ctl.siblings(entry, ctl.nodeOf(m)).join(',')
    : String(m.content ?? '') + '|' + (Array.isArray(m.tool_calls) ? m.tool_calls.length : 0);
  // Turns form a tree: a committed user message can be edited (a new sibling branch) or its siblings shown.
  const afterCheckout = () => {
    thinkReset();
    errors.length = 0;
    lastOutcome = null;
    renderBar();
    render();
  };
  const branchControls = m => {
    const id = ctl.nodeOf(m);
    if (!id) return null;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:flex-end;gap:6px;align-items:center;color:' + C.muted + ';font-size:11px;padding:0 4px';
    const btn = (label, title, f) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      b.style.cssText = 'background:none;border:0;color:inherit;cursor:pointer;font:inherit;padding:0 2px';
      b.addEventListener('click', async () => {
        if (busy) return;
        await f();
        afterCheckout();
      });
      return b;
    };
    const sibs = ctl.siblings(entry, id);
    if (sibs.length > 1) {
      const k = sibs.indexOf(id);
      const pos = document.createElement('span');
      pos.textContent = (k + 1) + '/' + sibs.length;
      row.append(
        btn('\u2039', 'Previous branch', () => k > 0 && ctl.showBranch(entry, sibs[k - 1])),
        pos,
        btn('\u203A', 'Next branch', () => k < sibs.length - 1 && ctl.showBranch(entry, sibs[k + 1])));
    }
    row.append(btn('\u270E edit', 'Edit and resend: a new branch from here, the original stays in the session', async () => {
      await ctl.forkBefore(entry, m);
      const parts = Array.isArray(m.content) ? m.content : [{ type: 'text', text: String(m.content ?? '') }];
      ta.value = parts.filter(p => p?.type === 'text').map(p => p.text).join('\n');
      pendingImages.push(...parts.filter(p => p?.type === 'image_url').map(p => p.image_url.url));
      renderThumbs();
      ta.focus();
    }));
    return row;
  };
  const renderMsg = rc5_ui_renderMsg({ C, bubble, renderContent, activityLine, branchControls });
  const render = () => {
    const desired = [];
    for (const m of session?.messages ?? []) {
      const c = msgCache.get(m);
      let wrap;
      if (c && c.key === cacheKey(m))
        wrap = c.wrap;  // unchanged → reuse
      else {
        wrap = renderMsg(m);
        msgCache.set(m, {
          key: cacheKey(m),
          wrap
        });
      }
      if (wrap)
        desired.push(wrap);
    }
    // In flight only: once the step's message lands it carries its own reasoning block.
    if (thinkChars && thinkAnchor >= (session?.messages.length ?? 0))
      desired.push(thinkEl);
    for (const er of errors) {
      const d = document.createElement('div');
      d.style.cssText = 'color:' + C.err + ';background:' + C.errBg + ';border:1px solid ' + C.err + ';border-radius:8px;padding:6px 10px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere';
      d.textContent = '\u26A0 agent error \u2014 ' + er;
      desired.push(d);
    }
    if (lastOutcome) {
      const d = document.createElement('div');
      d.style.cssText = 'color:' + C.muted + ';font-size:12px;font-style:italic;text-align:center;padding:4px 10px';
      d.textContent = lastOutcome;
      desired.push(d);
    }
    log.replaceChildren(...desired);
    log.scrollTop = log.scrollHeight;
    if (compact) syncResolved();
  };
  render();
  // ── input (with image attachments — paste, drop, or 📎) ─────────────────────
  const pendingImages = [];
  // data URLs staged for the next send; shown as removable thumbnails
  const thumbs = html`<div style="display:none;gap:6px;flex-wrap:wrap;padding:8px 10px 0"></div>`;
  const renderThumbs = rc5_ui_renderThumbs({ C, pendingImages, thumbs });
  const addImageFile = f => new Promise(res => {
    if (!f || !/^image\//.test(f.type || ''))
      return res();
    const fr = new FileReader();
    fr.onload = () => {
      pendingImages.push(fr.result);
      renderThumbs();
      res();
    };
    fr.onerror = () => res();
    fr.readAsDataURL(f);
  });
  const ta = html`<textarea rows="2" placeholder="Message robocoop-5…  (Enter to send · paste or drop an image)" style="flex:1;resize:none;background:${ C.input };color:${ C.fg };border:1px solid ${ C.border };border-radius:8px;padding:8px;font:inherit"></textarea>`;
  const fileInput = html`<input type="file" accept="image/*" multiple style="display:none">`;
  const attach = html`<button title="Attach image" style="background:${ C.tool };color:${ C.fg };border:1px solid ${ C.border };border-radius:8px;padding:0 12px;cursor:pointer">📎</button>`;
  const send = html`<button style="background:${ C.user };color:#fff;border:0;border-radius:8px;padding:0 14px;cursor:pointer">Send</button>`;
  const stop = html`<button title="Stop the agent (end this turn)" style="display:none;background:${ C.err };color:#fff;border:0;border-radius:8px;padding:0 14px;cursor:pointer">Stop</button>`;
  const newchat = html`<button title="New session (the current one stays in the session list; your built modules are untouched)" style="background:${ C.tool };color:${ C.fg };border:1px solid ${ C.border };border-radius:8px;padding:0 10px;cursor:pointer">⟲</button>`;
  const bar = html`<div style="display:flex;gap:8px;padding:10px;border-top:1px solid ${ C.border }"></div>`;
  bar.append(newchat, attach, ta, send, stop, fileInput);
  // Active-model line: makes a mid-conversation model switch visibly take effect.
  const modelEl = document.createElement('div');
  modelEl.style.cssText = 'color:' + C.muted + ';font-size:11px;padding:0 10px 4px;text-align:right';
  const refreshModel = () => {
    const sel = modelView.querySelector?.('select');
    const label = read(model) || sel?.selectedOptions?.[0]?.textContent?.trim() || modelView.value || '\u2014';
    modelEl.textContent = 'model: ' + label;
  };
  refreshModel();
  // Switching the picker mid-turn interrupts the in-flight call so the new model drives the very next step.
  const onModelInput = () => {
    refreshModel();
    if (busy && model == null) {
      session?.interrupt?.();
      setStatus('\u21AA switching model \u2192 ' + (modelView.value || '') + ' \xB7 step ' + stepN);
    }
  };
  modelView.addEventListener('input', onModelInput);
  // Drag to resize; the size outlives a re-run of the calling cell.
  const grip = html`<div title="Drag to resize" style="flex:none;height:8px;cursor:ns-resize;border-top:1px solid ${ C.border };background:linear-gradient(${ C.border },${ C.border }) center/40px 2px no-repeat;touch-action:none"></div>`;
  grip.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    grip.setPointerCapture(ev.pointerId);
    const y0 = ev.clientY, h0 = root.getBoundingClientRect().height;
    const move = e => {
      const px = Math.max(200, Math.round(h0 + e.clientY - y0));
      root.style.height = px + 'px';
      rc5_heights.set(group, { param: cssHeight, px });
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  });
  // request_files: a tool's question to the human, answered here with files or a URL (or skipped).
  const askEl = document.createElement('div');
  askEl.style.cssText = 'display:none;margin:6px 10px;padding:10px;border:1px solid ' + C.accent + ';border-radius:8px;background:' + C.tool;
  let askBus = null, askOff = null;
  const isUrls = t => t && t.split(/\s+/).every(w => /^https?:\/\/\S+$/.test(w));
  const renderAsk = () => {
    const req = askBus?.pending;
    askEl.replaceChildren();
    askEl.style.display = req ? 'block' : 'none';
    if (!req) return;
    const pick = html`<input type="file" style="display:none">`;
    if (req.accept) pick.accept = req.accept;
    pick.multiple = !!req.multiple;
    pick.addEventListener('change', () => { if (pick.files.length) askBus.respond([...pick.files]); });
    const url = html`<input type="url" placeholder="…or paste a URL" style="flex:1;min-width:0;background:${ C.input };color:${ C.fg };border:1px solid ${ C.border };border-radius:6px;padding:4px 8px;font:inherit">`;
    const btn = (label, bg) => html`<button style="background:${ bg };color:#fff;border:0;border-radius:6px;padding:4px 12px;cursor:pointer">${ label }</button>`;
    const choose = btn(req.multiple ? 'Choose files' : 'Choose file', C.user), fetchB = btn('Use URL', C.user), skip = btn('Skip', C.muted);
    choose.addEventListener('click', () => pick.click());
    const useUrl = () => { const t = url.value.trim(); if (isUrls(t)) askBus.respond(t.split(/\s+/)); };
    fetchB.addEventListener('click', useUrl);
    url.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); useUrl(); } });
    skip.addEventListener('click', () => askBus.skip());
    const row = html`<div style="display:flex;gap:6px;align-items:center"></div>`;
    row.append(choose, url, fetchB, skip, pick);
    askEl.append(
      html`<div style="color:${ C.fg };margin-bottom:8px">📎 <b>The agent is asking for ${ req.multiple ? 'files' : 'a file' }</b>${ req.accept ? ' (' + req.accept + ')' : '' }: ${ req.prompt }<div style="color:${ C.muted };font-size:11px">drop it on this panel, choose it, or paste a URL · it is attached to ${ req.module }</div></div>`,
      row);
    setStatus('\u23F8 waiting for your file' + (req.multiple ? 's' : '') + ' \xB7 step ' + stepN);
  };
  const bindAsk = () => {
    const bus = entry.session?.askBus ?? null;
    if (bus === askBus) return renderAsk();
    askOff?.();
    askBus = bus;
    askOff = bus?.onChange(renderAsk) ?? null;
    renderAsk();
  };
  if (compact) {
    newchat.style.display = 'none';
    attach.style.display = 'none';
    ta.placeholder = 'Ask robocoop-5 about this\u2026  (Enter to send)';
    shell.append(thumbs, askEl, statusEl, bar);
  } else root.append(thumbs, askEl, statusEl, modelEl, bar, grip);
  if (busy) {
    send.textContent = 'Steer';
    stop.style.display = '';
    setStatus('\u25CF working\u2026');
  }
  attach.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    for (const f of fileInput.files)
      await addImageFile(f);
    fileInput.value = '';
  });
  ta.addEventListener('paste', async ev => {
    const items = ev.clipboardData?.items || [];
    let had = false;
    for (const it of items)
      if (it.type && it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) {
          had = true;
          await addImageFile(f);
        }
      }
    if (had)
      ev.preventDefault();
  });
  root.addEventListener('dragover', ev => {
    ev.preventDefault();
    root.style.outline = '2px dashed ' + C.accent;
    root.style.outlineOffset = '-2px';
  });
  root.addEventListener('dragleave', ev => {
    if (ev.target === root)
      root.style.outline = '';
  });
  root.addEventListener('drop', async ev => {
    ev.preventDefault();
    root.style.outline = '';
    if (askBus?.pending && ev.dataTransfer?.files?.length)
      return askBus.respond([...ev.dataTransfer.files]);
    for (const f of ev.dataTransfer?.files || [])
      await addImageFile(f);
  });
  const submit = async () => {
    const text = ta.value.trim();
    if (!text && !pendingImages.length)
      return;
    const images = pendingImages.splice(0);
    // take and clear the staged images
    const input = images.length ? {
      text: text || null,
      images
    } : text;
    // STEERING: if a turn is already running, inject this as a redirect into the live conversation (aborts the
    // in-flight model call so the agent reads it on the next step) rather than blocking.
    if (busy && askBus?.pending && !images.length) {
      ta.value = '';
      if (isUrls(text)) { askBus.respond(text.split(/\s+/)); ta.focus(); return; }
      askBus.skip();
    }
    if (busy) {
      session.steer?.(input);
      ta.value = '';
      renderThumbs();
      setStatus('\u21AA steering\u2026 \xB7 step ' + stepN);
      ta.focus();
      return;
    }
    busy = true;
    starting = true;
    ta.value = '';
    try { await ready(entry); } finally { starting = false; }
    session = entry.session;
    bindAsk();
    send.textContent = 'Steer';
    stop.style.display = '';
    errors.length = 0;
    lastOutcome = null;
    stepN = 0;
    renderThumbs();
    setStatus('\u25CF thinking\u2026');
    const mine = entry;
    // Callbacks from a turn whose session is no longer shown must not touch the visible transcript.
    const shown = f => (...a) => { if (entry === mine) return f(...a); };
    try {
      // send() pushes the user message synchronously before its first await, so kicking it off and rendering
      // immediately shows the user's bubble right away. Tool calls land in the transcript as activity lines
      // (render on each tool call), and the cheap statusEl carries the live signal. The controller commits
      // the finished turn to the session log.
      const p = ctl.send(mine, input, {
        onStep: shown(i => {
          stepN = (i | 0) + 1;
          thinkReset();  // each step thinks afresh; the previous step's deliberation is spent
          setStatus('\u25CF thinking\u2026 \xB7 step ' + stepN);
        }),
        // Streamed reasoning — the only thing arriving during the long silence before the first visible token.
        onReasoningToken: shown(thinkAppend),
        onToolCall: shown((callId, name, args) => {
          thinkSettle();
          setStatus('\u2699 ' + toolLabel(name, args) + ' \xB7 step ' + stepN);
          render();
        }),
        onToolResult: shown(() => setStatus('\u25CF thinking\u2026 \xB7 step ' + stepN)),
        onSteer: shown(render),
        // a steered user message was injected into the running turn → show its bubble
        onInterrupt: shown(() => {
          thinkReset();  // the interrupted call's partial reasoning dies with the call
          setStatus('\u21AA redirecting\u2026 \xB7 step ' + stepN);
          render();
        }),
        onText: shown(() => {
          thinkSettle();
          render();
        }),
        onFinish: shown(render)
      });
      render();
      const result = await p;
      if (entry !== mine) return;
      // If the turn produced no closing assistant text, show why it ended so the user is never left guessing.
      const last = session.messages[session.messages.length - 1];
      if (!(last && last.role === 'assistant' && last.content))
        lastOutcome = summarizeTurn(result);
    } catch (err) {
      if (entry === mine) errors.push(err && err.message ? err.message : String(err));
    } finally {
      // the turn is committed once send() settles, so the log exists to save
      if (persist && mine.log && !mine.saved) await ctl.setSaved(mine, true);
      if (entry !== mine) return;
      busy = false;
      send.textContent = 'Send';
      stop.style.display = 'none';
      thinkSettle();  // collapse whatever the last step thought (incl. an aborted one) — it stays readable
                      // above the reply it produced until the next step starts thinking afresh
      setStatus('');
      render();
      ta.focus();
    }
  };
  send.addEventListener('click', submit);
  stop.addEventListener('click', () => {
    if (busy) {
      session?.abort?.();
      setStatus('\u23F9 stopping\u2026');
    }
  });
  // Show another session. A turn still running in the old one carries on and commits when it settles.
  const switchTo = e => {
    entry = e;
    if (sid == null) shown.set(group, e);
    session = e.session;
    busy = !!e.busy;
    send.textContent = busy ? 'Steer' : 'Send';
    stop.style.display = busy ? '' : 'none';
    thinkReset();
    errors.length = 0;
    lastOutcome = null;
    stepN = 0;
    setStatus(busy ? '\u25CF working in the background\u2026' : '');
    renderBar();
    bindAsk();
    render();
    ta.focus();
  };
  // New chat = a new session; the old one stays in the picker (and in the notebook if saved).
  newchat.addEventListener('click', () => switchTo(ctl.create({ group })));
  picker.addEventListener('change', async () => {
    const e = ctl.entries[Number(picker.value)];
    if (e && e !== entry) switchTo(await ready(e));
  });
  saveBox.addEventListener('change', () => ctl.setSaved(entry, saveBox.checked));
  dropBtn.addEventListener('click', () => {
    if (busy || !entry.orphaned) return;
    ctl.remove(entry);
    const next = ctl.entries.find(x => x.group === group && !x.orphaned) ?? ctl.create({ group });
    ready(next).then(switchTo);
  });
  // A UI rebuilt mid-turn gets none of that turn's callbacks; catch up when the controller says it settled.
  const off = ctl.onChange(() => {
    session = entry.session;
    bindAsk();
    renderBar();
    if (busy && !starting && !entry.busy) {
      busy = false;
      send.textContent = 'Send';
      stop.style.display = 'none';
      setStatus('');
      render();
    } else if (!busy) render();  // refresh can adopt a saved log into the shown entry
    // A compact chat's "full chat" link asks the group's full chat to show its session.
    const want = sid == null ? shown.get(group) : null;
    if (want && want !== entry && !busy) ready(want).then(switchTo);
  });
  invalidation?.then(() => {
    off();
    stateObs?.disconnect();
    askOff?.();
    modelView.removeEventListener('input', onModelInput);
  });
  renderBar();
  ctl.refresh();
  // A thread's first message (or focus request) is handed over once per page life through rc5_pendingStarts,
  // so re-running the cell that holds the chat never re-sends it.
  const pend = sid != null ? rc5_pendingStarts.get(sid) : null;
  if (pend) rc5_pendingStarts.delete(sid);
  if (compact) setFolded(pend ? false : folded);
  // A saved or earlier session opens at its latest turn.
  ready(entry).then(() => {
    session = entry.session;
    bindAsk();
    render();
    const text = pend?.text ?? (start && !count() ? start : null);
    if (compact && !foldChosen && !pend && !count()) setFolded(false);  // nothing to fold yet
    if (text && !busy) { ta.value = text; submit(); }
    else if (pend?.focus) whenShown(() => ta.focus());
  });
  ta.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      submit();
    }
  });
  root.controller = ctl;
  root.fold = setFolded;
  Object.defineProperty(root, 'active', { get: () => entry });
  return root;
}
)};
const _rc5ui_doc = function _rc5_ui_doc(md){return(
md`### Parts of the chat panel

\`robocoop5\` builds one panel and holds its state (the session, whether a turn is running, what is folded). The functions below are the parts of it that keep no state of their own. Each cell is a factory: \`robocoop5\` calls it once with the panel's nodes and palette and gets back the function it used to define inline.

| cell | returns |
|---|---|
| \`rc5_ui_renderContent\` | message content (text and image parts) as DOM |
| \`rc5_ui_bubble\` | one speech bubble |
| \`rc5_ui_activityLine\` | the one-line summary of a tool call |
| \`rc5_ui_renderMsg\` | one message of the transcript, with its branch controls |
| \`rc5_ui_renderThumbs\` | the strip of images waiting to be sent |
| \`rc5_ui_syncResolved\` | the resolved state of a thread, read from its annotation |

Lifted out of \`robocoop5\` on 2026-10-04 without retyping. What is still inline shares mutable state (\`busy\`, \`session\`, \`entry\`, \`folded\`, …) and was left there.`
)};
const _rc5ui_renderContent = function _rc5_ui_renderContent(){return(
() => content => {
    const frag = document.createDocumentFragment();
    if (Array.isArray(content)) {
      for (const p of content) {
        if (p?.type === 'image_url' && p.image_url?.url) {
          const im = document.createElement('img');
          im.src = p.image_url.url;
          im.style.cssText = 'max-width:220px;max-height:160px;border-radius:6px;margin-top:4px;display:block';
          frag.append(im);
        } else if (p?.type === 'text' && p.text) {
          const d = document.createElement('div');
          d.textContent = p.text;
          frag.append(d);
        }
      }
    } else {
      frag.append(document.createTextNode(String(content ?? '')));
    }
    return frag;
  }
)};
const _rc5ui_bubble = function _rc5_ui_bubble(){return(
({ C }) => (side, bgc, node) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;justify-content:' + (side === 'right' ? 'flex-end' : 'flex-start');
    const b = document.createElement('div');
    b.style.cssText = 'max-width:85%;padding:6px 10px;border-radius:10px;background:' + bgc + ';border:1px solid ' + C.border + ';white-space:normal;overflow-wrap:anywhere';
    b.append(node);
    wrap.append(b);
    return wrap;
  }
)};
const _rc5ui_activityLine = function _rc5_ui_activityLine(toolLabel){return(
({ C }) => calls => {
    const d = document.createElement('div');
    d.style.cssText = 'color:' + C.muted + ';font-size:11.5px;padding:0 4px';
    d.textContent = '\u2699 ' + calls.map(c => {
      let args = c?.function?.arguments;
      try {
        if (typeof args === 'string')
          args = JSON.parse(args);
      } catch {
        args = {};
      }
      return toolLabel(c?.function?.name || 'tool', args);
    }).join('  \xB7  ');
    return d;
  }
)};
const _rc5ui_renderThumbs = function _rc5_ui_renderThumbs(){return(
({ C, pendingImages, thumbs }) => {
  // named, because removing a thumbnail redraws the strip
  const renderThumbs = () => {
    thumbs.innerHTML = '';
    thumbs.style.display = pendingImages.length ? 'flex' : 'none';
    pendingImages.forEach((url, i) => {
      const w = document.createElement('div');
      w.style.cssText = 'position:relative';
      const im = document.createElement('img');
      im.src = url;
      im.style.cssText = 'width:48px;height:48px;object-fit:cover;border-radius:6px;border:1px solid ' + C.border;
      const x = document.createElement('button');
      x.textContent = '\xD7';
      x.title = 'remove';
      x.style.cssText = 'position:absolute;top:-6px;right:-6px;width:18px;height:18px;line-height:15px;border-radius:50%;border:0;background:' + C.err + ';color:#fff;cursor:pointer;font-size:12px;padding:0';
      x.addEventListener('click', () => {
        pendingImages.splice(i, 1);
        renderThumbs();
      });
      w.append(im, x);
      thumbs.append(w);
    });
  };
  return renderThumbs;
}
)};
const _rc5ui_syncResolved = function _rc5_ui_syncResolved(){return(
({ root, resolveBtn, badge, count, annBox, isResolved }) => () => {
    const box = annBox();
    resolveBtn.style.display = box ? '' : 'none';
    resolveBtn.textContent = isResolved() ? '\u21BA reopen' : '\u2713 resolve';
    badge.style.opacity = isResolved() ? '0.5' : '1';
    badge.textContent = (isResolved() ? '\u2713 ' : '\u{1F4AC} ') + count();
    root.dataset.rc5Resolved = String(isResolved());
  }
)};
const _rc5ui_renderMsg = function _rc5_ui_renderMsg(md){return(
({ C, bubble, renderContent, activityLine, branchControls }) => m => {
    // Injected situational context: shown as a muted collapsible line so the human can audit exactly
    // what the agent was told. Other system messages (nudges, watch updates) stay hidden.
    if (m.role === 'system' && typeof m.content === 'string' && m.content.startsWith('<environment')) {
      const det = document.createElement('details');
      det.style.cssText = 'color:' + C.muted + ';font-size:11.5px;padding:0 4px';
      const sum = document.createElement('summary');
      sum.style.cssText = 'cursor:pointer;list-style-position:inside';
      const scope = /scope="([^"]*)"/.exec(m.content)?.[1] || '';
      sum.textContent = '\u{1F310} context' + (scope ? ' (' + scope + ')' : '');
      const pre = document.createElement('pre');
      pre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 0;color:' + C.muted + ';font-size:11px';
      pre.textContent = m.content;
      det.append(sum, pre);
      return det;
    }
    if (m.role === 'user') {
      const b = bubble('right', C.userMsg, renderContent(m.content));
      const row = branchControls(m);
      if (!row) return b;
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px';
      wrap.append(b, row);
      return wrap;
    }
    if (m.role === 'assistant') {
      const parts = [];
      // The step's reasoning, kept on the message (non-enumerable, so never re-sent) and in the turn cell.
      if (typeof m.reasoning === 'string' && m.reasoning) {
        const det = document.createElement('details');
        det.style.cssText = 'color:' + C.muted + ';font-size:11.5px;padding:0 4px;opacity:.85';
        const sum = document.createElement('summary');
        sum.style.cssText = 'cursor:pointer;list-style-position:inside;font-style:italic';
        sum.textContent = '\u{1F4AD} thought ' + m.reasoning.length + ' chars';
        const pre = document.createElement('pre');
        pre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 0;max-height:18em;overflow-y:auto;color:' + C.muted + ';font-size:11px';
        pre.textContent = m.reasoning;
        det.append(sum, pre);
        parts.push(det);
      }
      if (m.content) {
        let node;
        try {
          node = md`${ String(m.content) }`;
        } catch {
          node = document.createTextNode(String(m.content));
        }
        parts.push(bubble('left', C.asst, node));
      }
      if (Array.isArray(m.tool_calls) && m.tool_calls.length)
        parts.push(activityLine(m.tool_calls));
      if (!parts.length)
        return null;
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:4px';
      wrap.append(...parts);
      return wrap;
    }
    return null;  // tool result messages don't show (their effect is the next assistant step)
  }
)};
const _rc5test_thread = async function _test_robocoop5_session_thread(robocoop5,createSessionController,disposeSession,rc5_pendingStarts,runtime,expect){
  // Model-free: a fake agent stands in for makeSession, and a private controller keeps the page's picker clean.
  const sent = [];
  const agent = () => {
    const messages = [];
    return { messages, async send(input) { sent.push(input); messages.push({ role: "user", content: input }, { role: "assistant", content: "re: " + input }); } };
  };
  const sleep = ms => new Promise(r => window.setTimeout(r, ms));
  const until = async (f, what, ms = 5000) => {
    for (const t0 = Date.now(); !f(); await sleep(20)) if (Date.now() - t0 > ms) throw new Error("timed out waiting for " + what);
  };
  const group = "rc5-thread-test", rnd = () => "t" + Math.random().toString(36).slice(2, 8);
  const id = rnd(), id2 = rnd();
  const ctl = createSessionController({ runtime });
  const stops = [];
  const inv = () => new Promise(r => stops.push(r));
  const opts = { group, session: id, compact: true, persist: true, height: 280, controller: ctl, agent };
  const box = document.createElement("div");
  const logs = [];
  try {
    rc5_pendingStarts.set(id, { text: "hello" });
    const a = robocoop5({ ...opts, invalidation: inv() });
    await until(() => a.active.saved, "the first turn to save");
    logs.push(a.active.log);
    expect(sent).toEqual(["hello"]);
    expect(a.dataset.rc5Session).toBe(id);
    expect(a.active.log.meta.id).toBe(id);
    expect(runtime.mains.get("@" + group + "/" + id)).toBe(a.active.log.module);
    expect(rc5_pendingStarts.has(id)).toBe(false);
    // compact: no session bar, model line or new-chat button in the chat
    expect([...a.querySelectorAll("button")].filter(b => b.textContent === "\u27F2" && b.style.display !== "none").length).toBe(0);
    expect(a.textContent).not.toContain("model:");
    expect(a.dataset.rc5Folded).toBe("false");
    // a re-run of the cell holding the chat shows the same entry and sends nothing
    const b = robocoop5({ ...opts, invalidation: inv() });
    await sleep(50);
    expect(b.active).toBe(a.active);
    expect(sent.length).toBe(1);
    b.fold(true);
    expect(b.dataset.rc5Folded).toBe("true");
    expect(b.querySelector("[data-rc5-badge]").textContent).toBe("\u{1F4AC} 2");
    // another id is another entry
    const c = robocoop5({ ...opts, session: id2, invalidation: inv() });
    expect(c.active).not.toBe(a.active);
    expect(ctl.entries.filter(e => e.group === group).length).toBe(2);
    // a reload: a fresh controller, the chat built before refresh has run; one entry, the turn shown, nothing sent
    const ctl2 = createSessionController({ runtime });
    const d = robocoop5({ ...opts, controller: ctl2, invalidation: inv() });
    await until(() => d.active.session?.messages.length === 2, "the saved turn to load");
    expect(ctl2.entries.filter(e => e.group === group && (e.id ?? e.log?.meta.id) === id).length).toBe(1);
    expect(d.dataset.rc5Folded).toBe("true");
    expect(sent.length).toBe(1);
    // inside an annotation box: resolve asks the box to set its state, and the chat follows the box
    box.style.cssText = "position:fixed;left:-10000px;top:0;width:400px";  // off screen: this runs at every boot
    box.dataset.annId = "x";
    box.dataset.a2State = "open";
    const events = [];
    box.addEventListener("a2-state", ev => { events.push(ev.detail.state); box.dataset.a2State = ev.detail.state; });
    box.addEventListener("a2-fold", ev => events.push("fold:" + ev.detail.folded));
    box.append(d);
    document.body.append(box);
    d.fold(false);
    const resolveBtn = [...d.querySelectorAll("button")].find(x => /resolve/.test(x.textContent));
    await until(() => resolveBtn.style.display !== "none", "the resolve button");
    resolveBtn.click();
    await until(() => d.dataset.rc5Resolved === "true", "the resolved state");
    expect(events).toContain("resolved");
    expect(d.dataset.rc5Folded).toBe("true");
    expect(d.querySelector("[data-rc5-badge]").textContent).toBe("\u2713 2");
    return "session by id, compact, start sent once, re-run sends nothing, reload adopts the saved log, fold badge, resolve via the box";
  } finally {
    box.remove();
    for (const s of stops) s();
    for (const l of logs) disposeSession(l);
  }
};
const _rc5ctl = function _rc5_controller(createSessionController,runtime,rc5_agents){return(
// One controller per page, kept in rc5_agents (a cell with no inputs) like makeSession: a write to this
// module can recompute createSessionController, and a chat rebuilt mid-turn on a NEW controller never
// hears the running turn settle (busy forever, reply not shown).
rc5_agents.controller ??= createSessionController({ runtime })
)};
const _rc5agents = function _rc5_agents()
{
  let resolve;
  const ready = new Promise(r => resolve = r);
  return { makeSession: null, ready, resolve };
};
const _rc5boot = function _rc5_boot(hostSetup,contextSetup,sessionRules,makeSession,rc5_agents)
{
  // Registers the tools (hostSetup), the context providers and the self-edit refusal (sessionRules); re-runs
  // on every module write, which is why no chat depends on it. A chat reads the current makeSession from rc5_agents.
  hostSetup;
  contextSetup;
  sessionRules;
  rc5_agents.makeSession = makeSession;
  rc5_agents.resolve();
  return makeSession;
};
const _rc5mod = function _rc5_module(thisModule){return(
thisModule()
)};
const _rc5modv = (G, _) => G.input(_);
const _rc5heights = function _rc5_heights(){return(
new Map()
)};
const _rc5starts = function _rc5_pendingStarts(){return(
// session id -> {text} or {focus: true}: what a new thread's chat does when it first opens. Taken on first
// use, so a reload (or a re-run of the cell holding the chat) finds nothing and sends nothing.
new Map()
)};
const _rc5folds = function _rc5_folds(){return(
// session id -> folded, for the page's life; a compact chat re-run keeps its fold.
new Map()
)};
const _rc5last = function _rc5_lastShown(){return(
new Map()
)};
const _rc5pal = function _rc5_palette(){return(
// The notebook theme's custom properties (@tomlarkworthy/themes); the fallbacks are the dark defaults.
{
  bg: 'var(--theme-background, #0d1117)',
  fg: 'var(--theme-foreground, #c9d1d9)',
  muted: 'var(--theme-foreground-muted, #8b949e)',
  border: 'var(--theme-foreground-faintest, #30363d)',
  user: 'var(--theme-foreground-focus, #1f6feb)',
  userMsg: 'color-mix(in srgb, var(--theme-foreground-focus, #1f6feb) 30%, var(--theme-background, #0d1117))',
  asst: 'var(--theme-background-alt, #161b22)',
  tool: 'color-mix(in srgb, var(--theme-foreground, #c9d1d9) 8%, var(--theme-background, #0d1117))',
  input: 'var(--theme-background-alt, #010409)',
  accent: 'var(--syntax-string, #7ee787)',
  err: 'var(--theme-error, #ff7b72)',
  errBg: 'color-mix(in srgb, var(--theme-error, #ff7b72) 15%, var(--theme-background, #0d1117))'
}
)};
const _rc5uns = function _rc5_unsnapshotted(){return(
// Session content (titles, transcript) renders in shadow roots: exporter-3's prerender clones
// #lopepage-2 with cloneNode, which does not copy them, so an unsaved chat never lands in the file.
(el, hostStyle, sheets = []) => {
  const host = document.createElement('div');
  host.style.cssText = hostStyle;
  const sr = host.attachShadow({ mode: 'open' });
  sr.adoptedStyleSheets = sheets;
  sr.append(el);
  return host;
}
)};
const _rc5sheets = function _rc5_pageSheets(){return(
// md replies are styled by the page's sheets, which do not cross a shadow boundary. The theme is in
// document.adoptedStyleSheets (shared as-is, so theme changes follow); <style> sheets are copied.
() => [...[...document.styleSheets].flatMap(s => {
  try {
    const c = new window.CSSStyleSheet();
    c.replaceSync([...s.cssRules].map(r => r.cssText).join('\n'));
    return [c];
  } catch {
    return [];
  }
}), ...document.adoptedStyleSheets]
)};
const _rc5cfg = function _rc5_settingsPanel(html,rc5_palette,endpointView,keyView,modelView,promptView,contextToggle,reasoningToggle){return(
// The key/model/prompt views are single DOM nodes, so only one chat on a page can host them.
() => {
  const C = rc5_palette;
  const cfg = html`<details style="border-bottom:1px solid ${ C.border };padding:8px 10px">
    <summary style="cursor:pointer;color:${ C.muted }">⚙ settings — endpoint, key, model, system prompt</summary>
  </details>`;
  const cfgBody = html`<div class="rc5-settings" style="display:flex;flex-direction:column;gap:8px;margin-top:8px"></div>`;
  // Observable Inputs render with a light-theme palette (near-invisible on the dark UI). Force legible colors
  // on the form controls + labels; scoped to .rc5-settings so it can't leak into the agent's own rendered cells.
  cfgBody.append(html`<style>
    .rc5-settings label { color:${ C.muted } !important; }
    .rc5-settings input, .rc5-settings select, .rc5-settings textarea {
      background:${ C.input } !important; color:${ C.fg } !important; border:1px solid ${ C.border } !important;
      border-radius:6px; font:13px/1.5 ui-monospace,Menlo,monospace !important; }
    .rc5-settings input::placeholder, .rc5-settings textarea::placeholder { color:${ C.muted } !important; opacity:.7; }
    .rc5-settings option { background:${ C.input }; color:${ C.fg }; }
  </style>`);
  cfgBody.append(endpointView, keyView, modelView, promptView, contextToggle, reasoningToggle);
  cfg.append(cfgBody);
  return cfg;
}
)};

const _rc5tgroup = function _rc5_threadGroup(){return(
"rc5-threads"
)};
const _rc5tctx = function _rc5_threadContext(runtime){return(
// What the agent is told about where the thread sits: the context baked into the cell at creation, plus the
// anchored cell's definition as it is now (a read, not a copy taken when the thread started).
ctx => {
  const out = { ...ctx };
  if (ctx?.module && ctx?.cell) {
    const mod = runtime.mains?.get(ctx.module);
    const v = mod && [...runtime._variables].find(x => x._module === mod && x._name === ctx.cell && x._type === 1);
    if (v) out.cellDefinition = String(v._definition).slice(0, 2000);
  }
  return out;
}
)};
const _rc5thread = function _rc5Thread(robocoop5,defaultWatches,rc5_threadContext,rc5_threadGroup){return(
// A switchboard thread on robocoop-5: the chat in compact mode on session @rc5-threads/<id>. Other options
// pass through to robocoop5. The agent may not edit the cell holding its own thread (annotation_<id>… or
// prompt_<id>).
({ id, context = {}, invalidation = null, ...rest } = {}) => robocoop5({
  group: rc5_threadGroup,
  session: id,
  compact: true,
  persist: true,
  height: 280,
  watches: () => [...defaultWatches(), { label: "thread", read: () => rc5_threadContext(context) }],
  hooks: {
    beforeTool: ({ name, args }) => name === "edit_file" && String(args?.old_string ?? "").includes("_" + id)
      ? "that cell holds this conversation (" + id + "); leave it as it is and put your cells after it"
      : null
  },
  invalidation,
  ...rest
})
)};
const _rc5listener = function _rc5_switchboardListener(plugins,rc5Thread,rc5_pendingStarts,invalidation)
{
  // robocoop-5 as a switchboard destination (@tomlarkworthy/switchboard, plan/switchboard.md §7.1). It draws
  // its own thread; a pending prompt is handed to the chat through rc5_pendingStarts.
  plugins.add("switchboard_listeners", {
    id: "robocoop-5",
    label: "robocoop",
    icon: "\u{1F4AC}",
    order: 10,
    open: ({ id, context, pending, invalidation }) => {
      if (pending) rc5_pendingStarts.set(id, pending);
      return rc5Thread({ id, context, invalidation });
    }
  }, { invalidation });
  return "switchboard listener robocoop-5";
};
const _rc5thome = function _rc5_threadHasHome(runtime){return(
// A thread lives in an annotation (annotation_<id>) or a prompt cell (prompt_<id>), in any module.
id => {
  const names = new Set(["annotation_" + id, "prompt_" + id]);
  for (const v of runtime._variables) if (v._type === 1 && names.has(v._name)) return true;
  return false;
}
)};
const _rc5tmark = function _rc5_markOrphans(rc5_threadHasHome,rc5_threadGroup){return(
// Flags each thread session of `ctl` whose cell is gone; returns whether any flag changed.
ctl => {
  let changed = false;
  for (const e of ctl.entries) {
    const id = e.group === rc5_threadGroup ? e.id ?? e.log?.meta.id : null;
    if (!id) continue;
    const o = !rc5_threadHasHome(id);
    if (!!e.orphaned !== o) { e.orphaned = o; changed = true; }
  }
  return changed;
}
)};
const _rc5torph = function _rc5_threadOrphans(rc5_controller,rc5_markOrphans,onCodeChange,invalidation){
  // Re-checked when code changes (a cell deleted) or the session list changes; touch() repaints the pickers.
  let t = null;
  const check = () => { if (rc5_markOrphans(rc5_controller)) rc5_controller.touch(); };
  const soon = () => { if (!t) t = window.setTimeout(() => { t = null; check(); }, 300); };
  const offCode = onCodeChange(soon);
  const offCtl = rc5_controller.onChange(soon);
  invalidation.then(() => { offCode(); offCtl(); window.clearTimeout(t); });
  check();
  return "watching " + rc5_controller.entries.length + " sessions for orphaned threads";
};
const _rc5ttest = async function _test_rc5Thread(rc5Thread,createSessionController,runtime,rc5_threadGroup,expect){
  const ctl = createSessionController({ runtime });
  const agent = () => ({ messages: [], async send() {} });
  let stop;
  const chat = rc5Thread({ id: "tt1", context: { module: "@x/y", cell: "c" }, controller: ctl, agent, invalidation: new Promise(r => stop = r) });
  try {
    expect(chat.dataset.rc5Session).toBe("tt1");
    expect(chat.dataset.rc5Group).toBe(rc5_threadGroup);
    expect(chat.querySelector("[data-rc5-badge]")).toBeTruthy();
    expect(chat.active.group).toBe(rc5_threadGroup);
    return "compact chat on session tt1 in " + rc5_threadGroup;
  } finally { stop(); }
};
const _rc5tmtest = function _test_rc5_markOrphans(rc5_markOrphans,createSessionController,runtime,rc5_threadGroup,expect){
  const ctl = createSessionController({ runtime });
  const id = "o" + Math.random().toString(36).slice(2, 8);
  const e = ctl.open({ group: rc5_threadGroup, id });
  const other = ctl.open({ group: "not-threads", id });
  const m = runtime.module();
  try {
    expect(rc5_markOrphans(ctl)).toBe(true);
    expect(e.orphaned).toBe(true);
    expect(other.orphaned).toBe(undefined);
    m.variable().define("prompt_" + id, [], () => 1);
    expect(rc5_markOrphans(ctl)).toBe(true);
    expect(e.orphaned).toBe(false);
    expect(rc5_markOrphans(ctl)).toBe(false);
    return "flagged without a cell, cleared by prompt_<id>, other groups untouched";
  } finally {
    for (const v of [...runtime._variables]) if (v._module === m) v.delete();
  }
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/robocoop-5-engine", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-engine.js?v=4")).default));  
  main.define("module @tomlarkworthy/robocoop-5-core", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-core.js?v=4")).default));  
  main.define("module @tomlarkworthy/robocoop-5-srctools", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-srctools.js?v=4")).default));
  main.define("module @tomlarkworthy/robocoop-5-sessions", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-sessions.js?v=4")).default));
  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));
  main.define("module @tomlarkworthy/lopepage-urls", async () => runtime.module((await import("/@tomlarkworthy/lopepage-urls.js?v=4")).default));
  main.define("module @tomlarkworthy/robocoop-5-context", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-context.js?v=4")).default));
  $def("_ka663b", "robocoop_5", ["robocoop5","invalidation"], _ka663b);
  $def("_rc5doc", null, ["md"], _rc5doc);
  $def("_rc5build", "robocoop5", ["html","modelView","toolLabel","summarizeTurn","rc5_controller","rc5_agents","rc5_lastShown","rc5_module","keepalive","guardTools","DEFAULT_GROUP","runtime","linkTo","rc5_palette","rc5_unsnapshotted","rc5_pageSheets","rc5_settingsPanel","rc5_heights","defaultWatches","rc5_pendingStarts","rc5_folds","rc5_ui_renderContent","rc5_ui_bubble","rc5_ui_activityLine","rc5_ui_renderThumbs","rc5_ui_syncResolved","rc5_ui_renderMsg"], _rc5build);
  $def("_rc5ui_doc", null, ["md"], _rc5ui_doc);
  $def("_rc5ui_renderContent", "rc5_ui_renderContent", [], _rc5ui_renderContent);
  $def("_rc5ui_bubble", "rc5_ui_bubble", [], _rc5ui_bubble);
  $def("_rc5ui_activityLine", "rc5_ui_activityLine", ["toolLabel"], _rc5ui_activityLine);
  $def("_rc5ui_renderThumbs", "rc5_ui_renderThumbs", [], _rc5ui_renderThumbs);
  $def("_rc5ui_syncResolved", "rc5_ui_syncResolved", [], _rc5ui_syncResolved);
  $def("_rc5ui_renderMsg", "rc5_ui_renderMsg", ["md"], _rc5ui_renderMsg);
  $def("_rc5starts", "rc5_pendingStarts", [], _rc5starts);
  $def("_rc5folds", "rc5_folds", [], _rc5folds);
  $def("_rc5test_thread", "test_robocoop5_session_thread", ["robocoop5","createSessionController","disposeSession","rc5_pendingStarts","runtime","expect"], _rc5test_thread);
  $def("_rc5tgroup", "rc5_threadGroup", [], _rc5tgroup);
  $def("_rc5tctx", "rc5_threadContext", ["runtime"], _rc5tctx);
  $def("_rc5thread", "rc5Thread", ["robocoop5","defaultWatches","rc5_threadContext","rc5_threadGroup"], _rc5thread);
  $def("_rc5listener", "rc5_switchboardListener", ["plugins","rc5Thread","rc5_pendingStarts","invalidation"], _rc5listener);
  $def("_rc5thome", "rc5_threadHasHome", ["runtime"], _rc5thome);
  $def("_rc5tmark", "rc5_markOrphans", ["rc5_threadHasHome","rc5_threadGroup"], _rc5tmark);
  $def("_rc5torph", "rc5_threadOrphans", ["rc5_controller","rc5_markOrphans","onCodeChange","invalidation"], _rc5torph);
  $def("_rc5ttest", "test_rc5Thread", ["rc5Thread","createSessionController","runtime","rc5_threadGroup","expect"], _rc5ttest);
  $def("_rc5tmtest", "test_rc5_markOrphans", ["rc5_markOrphans","createSessionController","runtime","rc5_threadGroup","expect"], _rc5tmtest);
  $def("_rc5ctl", "rc5_controller", ["createSessionController","runtime","rc5_agents"], _rc5ctl);
  $def("_rc5agents", "rc5_agents", [], _rc5agents);
  $def("_rc5boot", "rc5_boot", ["hostSetup","contextSetup","sessionRules","makeSession","rc5_agents"], _rc5boot);
  $def("_rc5mod", "viewof rc5_module", ["thisModule"], _rc5mod);
  $def("_rc5modv", "rc5_module", ["Generators", "viewof rc5_module"], _rc5modv);
  $def("_rc5last", "rc5_lastShown", [], _rc5last);
  $def("_rc5heights", "rc5_heights", [], _rc5heights);
  $def("_rc5pal", "rc5_palette", [], _rc5pal);
  $def("_rc5uns", "rc5_unsnapshotted", [], _rc5uns);
  $def("_rc5sheets", "rc5_pageSheets", [], _rc5sheets);
  $def("_rc5cfg", "rc5_settingsPanel", ["html","rc5_palette","endpointView","keyView","modelView","promptView","contextToggle","reasoningToggle"], _rc5cfg);
  main.define("makeSession", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("makeSession", _));
  main.define("guardTools", ["module @tomlarkworthy/robocoop-5-sessions", "@variable"], (_, v) => v.import("guardTools", _));
  main.define("sessionRules", ["module @tomlarkworthy/robocoop-5-sessions", "@variable"], (_, v) => v.import("sessionRules", _));
  main.define("createSessionController", ["module @tomlarkworthy/robocoop-5-sessions", "@variable"], (_, v) => v.import("createSessionController", _));
  main.define("DEFAULT_GROUP", ["module @tomlarkworthy/robocoop-5-sessions", "@variable"], (_, v) => v.import("DEFAULT_GROUP", _));
  main.define("disposeSession", ["module @tomlarkworthy/robocoop-5-sessions", "@variable"], (_, v) => v.import("disposeSession", _));
  main.define("module @tomlarkworthy/jest-expect-standalone", async () => runtime.module((await import("/@tomlarkworthy/jest-expect-standalone.js?v=4")).default));
  main.define("expect", ["module @tomlarkworthy/jest-expect-standalone", "@variable"], (_, v) => v.import("expect", _));
  main.define("keepalive", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("keepalive", _));
  main.define("thisModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("thisModule", _));
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));
  main.define("onCodeChange", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("onCodeChange", _));
  main.define("module @tomlarkworthy/plugin-registry", async () => runtime.module((await import("/@tomlarkworthy/plugin-registry.js?v=4")).default));
  main.define("plugins", ["module @tomlarkworthy/plugin-registry", "@variable"], (_, v) => v.import("plugins", _));
  main.define("linkTo", ["module @tomlarkworthy/lopepage-urls", "@variable"], (_, v) => v.import("linkTo", _));
  main.define("contextToggle", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("contextToggle", _));
  main.define("keyView", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("keyView", _));
  main.define("endpointView", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("endpointView", _));  
  main.define("modelView", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("modelView", _));  
  main.define("promptView", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("promptView", _));  
  main.define("summarizeTurn", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("summarizeTurn", _));  
  main.define("toolLabel", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("toolLabel", _));  
  main.define("hostSetup", ["module @tomlarkworthy/robocoop-5-srctools", "@variable"], (_, v) => v.import("hostSetup", _));
  main.define("contextSetup", ["module @tomlarkworthy/robocoop-5-context", "@variable"], (_, v) => v.import("contextSetup", _));
  main.define("defaultWatches", ["module @tomlarkworthy/robocoop-5-context", "@variable"], (_, v) => v.import("defaultWatches", _));
  main.define("reasoningToggle", ["module @tomlarkworthy/robocoop-5-engine", "@variable"], (_, v) => v.import("reasoningToggle", _));
  return main;
}
