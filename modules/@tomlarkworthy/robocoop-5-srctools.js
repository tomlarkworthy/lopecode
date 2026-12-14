const _yyrxg4 = function _1(md){return(
md`# robocoop-5 srctools
File tools over a virtual /src (byte-stable, stored on each module's compiled define function as \`.src\`),
/notebook (canonical decompile, synthesized per read), /content (raw blocks + attachments, read direct) and
/local-disk (a folder on the user's machine mounted through \`@tomlarkworthy/local-disk\`, real files read and written in place).
No shell, no filesystem, no sync loop. Tools register through \`@tomlarkworthy/robocoop-5-tools\`.`
)};
const _76otvk = function _cellHelpers(currentModules,runtime)
{
  const resolveModule = id => {
    for (const [, info] of currentModules)
      if (info && info.name === id)
        return info.module;
    if (runtime.mains && runtime.mains.has(id))
      return runtime.mains.get(id);
    return null;
  };
  const varsOf = mod => [...runtime._variables].filter(v => v._module === mod);
  // A cell someone wrote, as opposed to what the runtime or a tool adds on its own after a write: an import's
  // variables, a module loader, @variable, a shadowed builtin (FileAttachment after attach_file), an implicit global.
  // An import binding is (module loader, @variable) until it runs, then (remote variable); both forms are plumbing.
  const authoredOf = mod => varsOf(mod).filter(v => v.pid && v._type === 1 && !/^module /.test(v._name || '') && v._name !== '@variable' &&
    !(v._name && runtime._builtin && runtime._builtin._scope && runtime._builtin._scope.has(v._name)) &&
    !(v._inputs || []).some(i => i && (i._name === '@variable' || i._module !== mod && i._module !== runtime._builtin)));
  const isStructural = v => !v.pid && (!v._name || String(v._name).startsWith('module ') || v._name === '@variable' || String(v._name).startsWith('initial '));
  const label = v => (v.pid ? v.pid : '(derived)') + (v._name ? ' ' + v._name : ' (anonymous)');
  const oneLine = s => String(s).replace(/\s+/g, ' ').trim();
  const watchKey = (module, pid, name) => module + ':' + (pid || name);
  // A canvas summarises to its surrounding text only ("" alone); a text-only model then reads that as
  // "rendering" (rc5-train w5 2026-09-27). Say what the pixels hold.
  const canvasNote = val => {
    if (typeof Element === 'undefined' || !(val instanceof Element))
      return '';
    const cs = (val.tagName === 'CANVAS' ? [val] : [...val.querySelectorAll('canvas')]).slice(0, 3);
    return cs.map(c => {
      const w = c.width, h = c.height, dims = 'canvas ' + w + '\u00D7' + h;
      if (!w || !h)
        return ' [' + dims + ': empty]';
      try {
        let ctx = c.getContext('2d');
        if (!ctx) {
          const t = document.createElement('canvas');
          t.width = w;
          t.height = h;
          ctx = t.getContext('2d');
          ctx.drawImage(c, 0, 0);
        }
        const d = ctx.getImageData(0, 0, w, h).data, hist = new Map();
        let n = 0;
        for (let i = 0; i < d.length; i += 4 * 3, n++) {
          const k = d[i + 3] === 0 ? -1 : d[i] << 16 | d[i + 1] << 8 | d[i + 2];
          hist.set(k, (hist.get(k) || 0) + 1);
        }
        let top = -1, cnt = 0;
        for (const [k, v] of hist)
          if (v > cnt) {
            top = k;
            cnt = v;
          }
        const hex = top < 0 ? 'transparent' : '#' + top.toString(16).padStart(6, '0');
        const pct = Math.round(100 * cnt / n);
        return ' [' + dims + ': ' + hist.size + ' colour' + (hist.size === 1 ? '' : 's') + ', commonest ' + hex + ' ' + pct + '%' + (hist.size <= 2 ? ' \u2014 nothing drawn, or every pixel took one branch' : '') + ']';
      } catch (e) {
        return ' [' + dims + ': pixels unreadable (' + (e && e.name || 'error') + ')]';
      }
    }).join('');
  };
  return {
    resolveModule,
    varsOf,
    authoredOf,
    isStructural,
    label,
    oneLine,
    watchKey,
    canvasNote
  };
};
const _19x8b93 = function _rc5_store(){return(
{
  srcFns: new Map(),
  scratch: new Map(),
  seen: new Map()
}
)};
const _o37ix1 = function _pathLib(currentModules, runtime, rc5_store, all_module_files, exportModuleJS, importShim, localDisk, cellHelpers) {
    // pid -> definition text of a module's cells as the runtime holds them now
    const liveDefs = id => {
        const mod = cellHelpers.resolveModule(id);
        if (!mod)
            return null;
        const m = new Map();
        for (const v of cellHelpers.authoredOf(mod))
            m.set(v.pid, String(v._definition));
        return m;
    };
    const sameDefs = (a, b) => !!a && !!b && a.size === b.size && [...a].every(([k, d]) => b.get(k) === d);
    const isStyle = id => /^https?:\/\//.test(id) || /\.css$/.test(id);
    // all_module_files names a module only through a `module <id>` loader; one created on the page has none and comes back "main"
    const files = all_module_files.map(f => {
        try {
            if (f.module === 'main' && runtime.mains)
                for (const [k, m] of runtime.mains)
                    if (m === f._module)
                        return { ...f, module: k };
        } catch (e) {
        }
        return f;
    });
    const isAttachment = id => /^@?[^/]+\/[^/]+\/.+/.test(id) || /^file:/.test(id);
    const moduleIds = () => {
        const ids = new Set();
        try {
            for (const [, info] of currentModules)
                if (info && info.name)
                    ids.add(info.name);
        } catch (e) {
        }
        try {
            if (runtime.mains)
                for (const k of runtime.mains.keys())
                    ids.add(k);
        } catch (e) {
        }
        for (const k of rc5_store.srcFns.keys())
            ids.add(k);
        return [...ids];
    };
    const blockIds = () => {
        const live = new Set(moduleIds());
        const out = [];
        for (const el of document.querySelectorAll('script[type="text/plain"][id]')) {
            const id = el.id;
            if (isStyle(id) || isAttachment(id) || live.has(id))
                continue;
            out.push(id);
        }
        return out;
    };
    const listPaths = () => {
        const out = [...rc5_store.scratch.keys()];
        for (const id of moduleIds()) {
            out.push('/src/' + id + '.js');
            out.push('/notebook/' + id + '.js');
        }
        for (const id of blockIds())
            out.push('/content/' + id);
        for (const f of files)
            out.push('/content/' + f.module + '/' + f.name);
        return out.sort();
    };
    const b64ToBytes = b64 => {
        const bin = atob(String(b64).replace(/\s+/g, ''));
        const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++)
            u[i] = bin.charCodeAt(i);
        return u;
    };
    const seedSrc = async id => {
        const ex = await exportModuleJS(id);
        let fn = function pendingDefine() {
        };
        try {
            const url = URL.createObjectURL(new Blob([ex.source], { type: 'text/javascript' }));
            try {
                const mod = await import(url);
                if (typeof mod.default === 'function')
                    fn = mod.default;
            } finally {
                URL.revokeObjectURL(url);
            }
        } catch (e) {
        }
        fn.src = ex.source;
        fn.live = liveDefs(id);
        rc5_store.srcFns.set(id, fn);
        return ex.source;
    };
    // /local-disk/** is the mounted folder (@tomlarkworthy/local-disk); listed on demand, never cached
    const isDisk = path => path === '/local-disk' || String(path).startsWith('/local-disk/');
    const listPathsAsync = async () => {
        const out = listPaths();
        if (localDisk.mounted) {
            try { out.push(...await localDisk.walk()); } catch (e) { }
        }
        return out.sort();
    };
    const readPath = async path => {
        if (isDisk(path))
            return localDisk.mounted ? localDisk.readText(path) : null;
        if (rc5_store.scratch.has(path))
            return rc5_store.scratch.get(path);
        let m = /^\/src\/(.+)\.js$/.exec(path);
        if (m) {
            const ent = rc5_store.srcFns.get(m[1]);
            // The kept text is the agent's last write. A cell the user added or edited in the notebook since is only in
            // the runtime, and an edit made from the kept text deleted it (pairing 2026-09-28: the user's drumPad display cell).
            // Re-read from the runtime when it moved; an unapplied draft is kept, it is the agent's work in progress.
            if (ent && typeof ent.src === 'string' && (ent.draft || !ent.live || sameDefs(ent.live, liveDefs(m[1]))))
                return ent.src;
            if (ent && ent.live)
                try {
                    return (await exportModuleJS(m[1])).source;
                } catch (e) {
                    return ent.src;
                }
            try {
                return await seedSrc(m[1]);
            } catch (e) {
                return null;
            }
        }
        m = /^\/notebook\/(.+)\.js$/.exec(path);
        if (m) {
            try {
                return (await exportModuleJS(m[1])).source;
            } catch (e) {
                return null;
            }
        }
        m = /^\/content\/(.+)$/.exec(path);
        if (m) {
            const rest = m[1];
            const att = files.find(f => f.module + '/' + f.name === rest);
            if (att) {
                try {
                    return new TextDecoder().decode(new Uint8Array(await (await fetch(att.url)).arrayBuffer()));
                } catch (e) {
                    return null;
                }
            }
            const el = document.getElementById(rest);
            if (el && el.tagName === 'SCRIPT') {
                const enc = (el.getAttribute('data-encoding') || 'text').toLowerCase();
                const raw = el.textContent || '';
                if (enc === 'text')
                    return raw;
                try {
                    return new TextDecoder().decode(b64ToBytes(raw));
                } catch (e) {
                    return null;
                }
            }
            return null;
        }
        return null;
    };
    const globToRe = pat => {
        let s = String(pat).replace(/[.+^${}()|[\]\\]/g, '\\$&');
        s = s.replace(/\*\*\//g, '\x01').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
        s = s.replace(/\u0001/g, '(?:[^/]*/)*').replace(/\u0000/g, '.*');
        return new RegExp('^' + s + '$');
    };
    return {
        moduleIds,
        listPaths,
        listPathsAsync,
        isDisk,
        readPath,
        seedSrc,
        liveDefs,
        globToRe,
        files
    };
};
const _1e7rc5x = function _srcContext(rc5_store, cellHelpers) {
    const {oneLine} = cellHelpers;
    const MAX_LINES = 40, HEAD = 15, TAIL = 15;
    const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const clip = (s, n) => {
        const t = oneLine(String(s));
        return t.length > n ? t.slice(0, n) + '…' : t;
    };
    const elide = src => {
        const lines = String(src).split('\n');
        if (lines.length <= MAX_LINES)
            return lines.join('\n');
        return [
            ...lines.slice(0, HEAD),
            '… ' + (lines.length - HEAD - TAIL) + ' lines elided …',
            ...lines.slice(-TAIL)
        ].join('\n');
    };
    const moduleSrc = id => {
        const ent = rc5_store.srcFns.get(id);
        return ent && typeof ent.src === 'string' ? ent.src : null;
    };
    const pidFor = (src, name) => {
        if (!name)
            return null;
        let m = new RegExp('\\$def\\(\\s*["\']([\\w$]+)["\']\\s*,\\s*["\']' + esc(name) + '["\']').exec(src);
        if (m)
            return m[1];
        m = new RegExp('\\.define\\(\\s*["\']' + esc(name) + '["\'][^;]{0,400}?(_[\\w$]+)\\s*\\)').exec(src);
        return m ? m[1] : null;
    };
    // Whole-cell granularity: notebook cells are small, so the unit of blame is the top-level
    // `const _pid = ...` declaration, ending where the next one (or the define footer) begins.
    const sliceDecl = (src, pid) => {
        const m = new RegExp('^(?:const|let|var)\\s+' + esc(pid) + '\\s*=', 'm').exec(src);
        if (!m)
            return null;
        const from = m.index + m[0].length;
        const nxt = /^(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=|^export\s+default\b/m.exec(src.slice(from));
        return src.slice(m.index, nxt ? from + nxt.index : src.length).replace(/\s+$/, '');
    };
    const cellSource = (id, name, pid, variable) => {
        try {
            const src = moduleSrc(id);
            if (src) {
                const p = pid || pidFor(src, name);
                const d = p && sliceDecl(src, p);
                if (d)
                    return {
                        src: elide(d),
                        pid: p
                    };
            }
        } catch (e) {
        }
        try {
            const fn = variable && variable._definition;
            if (typeof fn === 'function') {
                const t = String(fn);
                if (!/\[native code\]/.test(t))
                    return {
                        src: elide(t),
                        pid: variable.pid || pid || null
                    };
            }
        } catch (e) {
        }
        return null;
    };
    // jest-expect (what @tomlarkworthy/testing's `expect` is) hangs .matcherResult on the thrown
    // error; node:assert and chai put .expected/.actual on the error itself. Both give a real diff.
    const diffOf = err => {
        try {
            const mr = err && err.matcherResult;
            const src = mr && ('expected' in mr || 'actual' in mr) ? mr : err && ('expected' in err || 'actual' in err) ? err : null;
            if (!src)
                return '';
            const show = v => {
                let t;
                try {
                    t = JSON.stringify(v);
                } catch (e) {
                }
                return clip(t === undefined ? String(v) : t, 200);
            };
            const nm = mr && mr.name || err && err.operator;
            const got = 'actual' in src ? src.actual : src.received;
            return ' \xB7 expected ' + show(src.expected) + ', received ' + show(got) + (nm ? ' (' + nm + ')' : '');
        } catch (e) {
            return '';
        }
    };
    const fence = (id, name, pid, body) => '\n```js\n// ' + id + ' \xB7 cell ' + (name ? '`' + name + '`' : '(anonymous)') + (pid ? ' (pid ' + pid + ')' : '') + '\n' + body + '\n```';
    // Every entry point is total: enriched feedback must never be the thing that throws.
    const sourcesFor = (id, cells) => {
        try {
            const blocks = [];
            const seen = new Set();
            for (const c of cells || []) {
                if (blocks.length >= 3 || seen.has(c.name))
                    continue;
                seen.add(c.name);
                const got = cellSource(id, c.name, c.pid, c.variable);
                if (got)
                    blocks.push(fence(id, c.name, got.pid, got.src));
            }
            if (!blocks.length)
                return '';
            return ' \xB7 source of the failing cell' + (blocks.length === 1 ? '' : 's') + ':' + blocks.join('');
        } catch (e) {
            return '';
        }
    };
    // eval_js: the snippet is already in the agent's context, so only surface a CELL it leaned on.
    // Two signals — the stack names the cell's function, or a cell the code references is in error.
    const blamedCells = (vars, code, err) => {
        const out = [];
        const push = v => {
            if (v && !out.some(o => o.variable === v))
                out.push({
                    name: v._name,
                    pid: v.pid,
                    variable: v
                });
        };
        try {
            const byFn = new Map();
            for (const v of vars || []) {
                if (v._name)
                    byFn.set(v._name, v);
                try {
                    const fn = v._definition;
                    if (typeof fn === 'function' && fn.name)
                        byFn.set(fn.name, v);
                } catch (e) {
                }
            }
            const stack = err && err.stack ? String(err.stack) : '';
            const re = /\bat\s+(?:async\s+)?(?:new\s+)?([A-Za-z_$][\w$]*)/g;
            let m;
            while (out.length < 2 && (m = re.exec(stack)))
                push(byFn.get(m[1]));
        } catch (e) {
        }
        try {
            for (const v of vars || []) {
                if (out.length >= 2)
                    break;
                if (v._error == null || !v._name || !/^[A-Za-z_$][\w$]*$/.test(v._name))
                    continue;
                if (new RegExp('\\b' + esc(v._name) + '\\b').test(String(code || '')))
                    push(v);
            }
        } catch (e) {
        }
        return out;
    };
    // Named cells the snippet mentions — candidates to re-read when the thrown error is the
    // runtime's wrapper rather than the original.
    const referencedCells = (vars, code) => {
        const out = [];
        try {
            for (const v of vars || []) {
                if (!v._name || !/^[A-Za-z_$][\w$]*$/.test(v._name))
                    continue;
                if (new RegExp('\\b' + esc(v._name) + '\\b').test(String(code || '')))
                    out.push(v);
            }
        } catch (e) {
        }
        return out;
    };
    return {
        cellSource,
        diffOf,
        sourcesFor,
        blamedCells,
        referencedCells,
        elide
    };
};
const _rc5uncaught = function _uncaughtLog(invalidation,runtime)
{
    // What a module's code sends to the browser console that no cell value shows: exceptions thrown in a timer,
    // an event handler or an unawaited promise (rc5-train 20260928-0205-w14), console.warn/console.error calls
    // (a library warning such as Plot's) and failed fetches (rc5-train 20260928-0847-m33: all three reached the
    // console and none reached the agent). Each write is imported from its own blob: URL, and that URL is in the
    // stack, so an entry is charged to the module whose code made it; entries with no tracked URL (the notebook's
    // own code) are ignored. A write redefines only the cells it changed, so the others keep running code from
    // an earlier write's URL: every URL a module was written from is charged to it.
    // A module booted from the notebook file runs from the bootloader's file://<id> URL (rc5-train
    // 20260928-0847-m36): charged when <id> is one of the user's mains (ctx_notebook's notion).
    const urls = new Map();
    const host = m => /^@tomlarkworthy\/(robocoop-5|lopepage|save-in-place$|inputs-reference$)/.test(m);
    const userMain = id => {
        try {
            return !host(id) && runtime.mains.has(id);
        } catch (e) {
            return false;
        }
    };
    const hasUserMain = () => {
        try {
            for (const id of runtime.mains.keys())
                if (!host(id))
                    return true;
        } catch (e) {
        }
        return false;
    };
    const bootSrc = new Map();
    const bootSource = id => {
        if (!bootSrc.has(id))
            try {
                const r = window.lopecode.contentSync(id);
                bootSrc.set(id, r.status === 200 ? new TextDecoder().decode(r.bytes) : '');
            } catch (e) {
                bootSrc.set(id, '');
            }
        return bootSrc.get(id);
    };
    const seen = new Map();
    const subs = new Map();
    const cellAt = (src, line) => {
        const lines = String(src || '').split('\n');
        for (let i = Math.min(line, lines.length) - 1; i >= 0; i--) {
            const m = /^const\s+[\w$]+\s*=\s*(?:async\s+)?function\s*\*?\s*([\w$]+)/.exec(lines[i]);
            if (m)
                return m[1];
            if (/^export\s+default/.test(lines[i]))
                return null;
        }
        return null;
    };
    const charge = stack => {
        for (const [url, rec] of urls) {
            if (stack.indexOf(url) < 0)
                continue;
            const lm = new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':(\\d+)').exec(stack);
            return { id: rec.id, cell: lm ? cellAt(rec.src, +lm[1]) : null };
        }
        for (const [, id, line] of stack.matchAll(/file:\/\/([^\s():]+):(\d+):\d+/g))
            if (userMain(id))
                return { id, cell: cellAt(bootSource(id), +line) };
        return null;
    };
    const note = (kind, msg, stack) => {
        const rec = charge(String(stack || ''));
        if (!rec)
            return;
        const shown = (rec.cell ? rec.cell + ': ' : '') + String(msg).replace(/\s+/g, ' ').slice(0, 200);
        const key = kind + '|' + shown.replace(/\d+/g, '#');
        const m = seen.get(rec.id) || new Map();
        seen.set(rec.id, m);
        const e = m.get(key) || { kind, shown, n: 0 };
        e.n++;
        e.at = performance.now();
        m.set(key, e);
        for (const f of subs.get(rec.id) || [])
            try {
                f();
            } catch (e) {
            }
    };
    const errText = err => (err && (err.name ? err.name + ': ' : '') + (err.message || '')) || String(err);
    const onError = e => {
        const t = e.target;
        if (t && t !== window && t.tagName)
            return;  // a resource load error has no stack to charge
        const err = e.error || { message: e.message };
        note('uncaught', errText(err), (err && err.stack || '') + '\n' + (e.filename ? e.filename + ':' + e.lineno : ''));
    };
    const onRejection = e => note('uncaught', errText(e.reason), e.reason && e.reason.stack);
    window.addEventListener('error', onError, true);
    window.addEventListener('unhandledrejection', onRejection);
    const str = x => x instanceof Error ? errText(x) : typeof x === 'string' ? x : (() => {
        try {
            return JSON.stringify(x);
        } catch (e) {
            return String(x);
        }
    })();
    const orig = { warn: console.warn, error: console.error, fetch: window.fetch };
    const wrapped = {};
    for (const k of ['warn', 'error']) {
        wrapped[k] = function (...a) {
            try {
                if (urls.size || hasUserMain())
                    note('console', 'console.' + k + ': ' + a.map(str).join(' '), new Error().stack);
            } catch (e) {
            }
            return orig[k].apply(this, a);
        };
        console[k] = wrapped[k];
    }
    if (typeof orig.fetch === 'function') {
        wrapped.fetch = function (input) {
            const p = orig.fetch.apply(this, arguments);
            if (urls.size || hasUserMain()) {
                const stack = new Error().stack, url = String(input && input.url || input).slice(0, 120);
                p.then(r => {
                    if (!r.ok)
                        note('request', 'fetch ' + url + ' → HTTP ' + r.status, stack);
                }, e => note('request', 'fetch ' + url + ' failed: ' + (e && e.message || e), stack));
            }
            return p;
        };
        window.fetch = wrapped.fetch;
    }
    invalidation.then(() => {
        window.removeEventListener('error', onError, true);
        window.removeEventListener('unhandledrejection', onRejection);
        for (const k of ['warn', 'error'])
            if (console[k] === wrapped[k])
                console[k] = orig[k];
        if (wrapped.fetch && window.fetch === wrapped.fetch)
            window.fetch = orig.fetch;
    });
    const LEAD = {
        uncaught: '⚠ uncaught, outside any cell\'s value (a timer, event handler or unawaited promise; the runtime does not see it): ',
        console: '⚠ browser console output from this module\'s code (the user sees it in devtools; no cell shows it): ',
        request: '⚠ failed network request from this module\'s code (logged in the browser console): '
    };
    const render = (entries, counted) => Object.keys(LEAD).map(kind => {
        const es = entries.filter(e => e.kind === kind);
        if (!es.length)
            return '';
        return LEAD[kind] + es.slice(0, 3).map(({shown, n}) => shown + (n > 1 ? counted ? ' (\xD7' + n + ')' : ' (repeating)' : '')).join('; ') + (es.length > 3 ? '; +' + (es.length - 3) + ' more' : '');
    }).filter(Boolean).join(' \xB7 ');
    // counted: the write result, read once. Not counted: the watch stream, so a repeating error streams once
    // (and once more as "repeating"), not on every step
    const text = (id, counted = true) => {
        const m = seen.get(id);
        return m && m.size ? render([...m.values()], counted) : '';
    };
    return {
        // a new write of `id`: its changed cells run from `url`; earlier counts belong to the replaced code
        track(url, id, src) {
            urls.set(url, { id, src });
            seen.delete(id);
            if (urls.size > 200)
                urls.delete(urls.keys().next().value);
        },
        text,
        // what was logged for `id` after performance.now() == t (a control the agent just used)
        since(id, t) {
            const m = seen.get(id);
            return m ? render([...m.values()].filter(e => e.at > t), true) : '';
        },
        // uncaught only: the write result says "FIX before task_complete" for these
        hasUncaught(id) {
            const m = seen.get(id);
            return !!m && [...m.values()].some(e => e.kind === 'uncaught');
        },
        subscribe(id, f) {
            const s = subs.get(id) || new Set();
            subs.set(id, s);
            s.add(f);
            return () => s.delete(f);
        }
    };
};
const _190yjiu = function _applyLib(jbApply,currentModules,runtime,probeDefine,createModule,cellHelpers,summarizeJS,rc5_watchBus,observe,srcContext,descendants,location,navigate,rc5_store,uncaughtLog,acorn,rulesView,runHook,hook_afterModuleWrite)
{
    const apply = jbApply({
        currentModules,
        runtime,
        probeDefine,
        createModule
    });
    const {resolveModule, varsOf, isStructural, oneLine, watchKey, canvasNote} = cellHelpers;
    const summ = val => {
        if (typeof val === 'string')
            return oneLine(val.length > 200 ? val.slice(0, 200) + ' \u2026(+' + (val.length - 200) + ' chars)' : val);
        try {
            return oneLine(summarizeJS(val, { max_size: 200 }) + canvasNote(val));
        } catch (e) {
            return oneLine(String(val));
        }
    };
    // the runtime rejects a superseded computation with its variable_stale sentinel: a newer value is coming, not an
    // error (rc5-train 20260928-0847-m34: every correct write reported "ERRORING … function variable_stale()").
    const isStale = e => typeof e === 'function' && e.name === 'variable_stale';
    const readVar = (mod, v, tries = 5) => new Promise(resolve => {
        let done = false;
        const finish = r => {
            if (done)
                return;
            done = true;
            if (tries > 0 && isStale(r.errObj))
                setTimeout(() => readVar(mod, v, tries - 1).then(resolve), 150);
            else
                resolve(r);
        };
        if (v._error != null)
            return finish({
                error: v._error && v._error.message || String(v._error),
                errObj: v._error
            });
        if (v._name)
            Promise.resolve().then(() => mod.value(v._name)).then(value => finish({ value }), error => finish({
                error: error && error.message || String(error),
                errObj: error
            }));
        else
            readAnon(v).then(finish);
        setTimeout(() => finish(v._value !== undefined ? { value: v._value } : { pending: true }), 4000);
    });
    // An anonymous cell has no name for mod.value, and this runtime keeps no _error: observe it so it is reachable,
    // let the runtime compute, then settle on its current promise (rc5-train 20260928-0847-m14: an anonymous chart
    // errored while the write said "✓ all cells compute").
    const readAnon = async (v, ms = 2000) => {
        let stop;
        const inv = new Promise(r => {
            stop = r;
        });
        try {
            observe(v, {
                fulfilled() {
                },
                rejected() {
                },
                pending() {
                }
            }, { invalidation: inv });
        } catch (e) {
        }
        const deadline = Date.now() + ms;
        try {
            await Promise.race([
                Promise.resolve(runtime._compute && runtime._compute()),
                new Promise(r => setTimeout(r, ms))
            ]);
            for (let i = 0; i < 4; i++) {
                const p = v._promise;
                const r = await Promise.race([
                    Promise.resolve(p).then(value => ({ value }), error => ({
                        error: error && error.message || String(error),
                        errObj: error
                    })),
                    new Promise(res => setTimeout(() => res({ pending: true }), Math.max(0, deadline - Date.now())))
                ]);
                // redefined or recomputed while we waited: read the newer promise
                if (v._promise !== p && !r.pending)
                    continue;
                return r;
            }
            return { pending: true };
        } finally {
            stop();
        }
    };
    // Markup that computes but does not render (rc5-train 20260928-0040-w9, SVG clocks):
    //   text   a string interpolated into htl.html/htl.svg is inserted as a text node (`<line x1=…>` as text)
    //   ns     an htl.html`<line …>` fragment inside <svg> is an HTML element, which SVG does not draw
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const markupDefect = val => {
        try {
            if (!val || typeof val !== 'object' || typeof val.nodeType !== 'number' || !val.ownerDocument)
                return null;
            const walker = val.ownerDocument.createTreeWalker(val, 1 | 4);
            for (let n = walker.nextNode() || null, first = true; n; n = walker.nextNode()) {
                if (n.nodeType === 3) {
                    if (n.parentElement && n.parentElement.closest('code,pre,textarea,script,style,kbd,samp,[contenteditable],.cm-editor'))
                        continue;
                    const m = /<\/?[a-zA-Z][\w:-]*(\s+[\w:-]+\s*=\s*["'][^"'<>]*["'])+\s*\/?>/.exec(n.data);
                    if (m)
                        return { kind: 'text', what: m[0].replace(/\s+/g, ' ').slice(0, 60) };
                    // rc5-train 20260928-0847-w14: Inputs.input(v) (a bare EventTarget) interpolated as a form field
                    const o = /\[object [A-Z]\w*\]/.exec(n.data);
                    if (o)
                        return { kind: 'object', what: o[0] };
                } else if (n.namespaceURI !== SVG_NS && n.parentElement && n.parentElement.namespaceURI === SVG_NS && n.parentElement.localName !== 'foreignObject') {
                    return { kind: 'ns', what: '<' + n.localName + '>' };
                } else if (n.namespaceURI === SVG_NS) {
                    // an invalid attribute is only a browser console message ("<path> attribute d: Expected …"),
                    // which page code cannot read, so validate the values here (rc5-train 20260928-0235-w17)
                    for (const a of n.attributes) {
                        const bad = a.name === 'd' ? typeof CSS !== 'undefined' && CSS.supports && CSS.supports('d', 'path("' + a.value.replace(/["\\]/g, '').replace(/\s+/g, ' ') + '")') === false && CSS.supports('d', 'path("M0,0")') : /[^/]\/$/.test(a.value) && !/href$|^src$|^data-/.test(a.name) || /^([xy][12]?|c[xy]|r[xy]?|width|height|points|transform)$/.test(a.name) && /(^|[^\w])(NaN|undefined)([^\w]|$)/.test(a.value);
                        if (bad)
                            return { kind: 'attr', what: '<' + n.localName + ' ' + a.name + '="' + (a.value.length > 24 ? '…' + a.value.slice(-24) : a.value) + '">' };
                    }
                }
            }
            if (val.nodeType === 1 && val.namespaceURI !== SVG_NS && /^(line|circle|path|rect|polygon|polyline|ellipse|g|text)$/.test(val.localName))
                return { kind: 'ns', what: '<' + val.localName + '>' };
        } catch (e) {
        }
        return null;
    };
    // Displayed text that shows NaN/undefined/Infinity (rc5-train 20260928-0847-m35: after a library changed its return
    // shape, md prose showed "(NaN× the mean)" under "✓ all cells compute"). A token the cell's own string or template
    // literals contain is prose (a notebook explaining JavaScript), not a defect.
    const placeholderDefect = (val, def) => {
        try {
            if (!val || typeof val !== 'object' || typeof val.nodeType !== 'number' || !val.ownerDocument)
                return null;
            const walker = val.ownerDocument.createTreeWalker(val, 4);
            const parts = [];
            for (let n = walker.nextNode(); n; n = walker.nextNode())
                // an Inspector's rendering of a value (a page or pane holding other cells) prints undefined as a value
                if (!(n.parentElement && n.parentElement.closest('code,pre,textarea,script,style,kbd,samp,[contenteditable],.cm-editor,[class*="observablehq--"]')))
                    parts.push(n.data);
            const text = parts.join(' ').replace(/\s+/g, ' ');
            const re = /(?:^|[^\w$.'"`])(-?Infinity|NaN|undefined)(?![\w$'"`])/g;
            let lits = null;
            for (let m; m = re.exec(text);) {
                if (lits == null) {
                    lits = '';
                    const walk = x => {
                        if (!x || typeof x !== 'object')
                            return;
                        if (Array.isArray(x))
                            return x.forEach(walk);
                        if (x.type === 'Literal' && typeof x.value === 'string')
                            lits += x.value + '\n';
                        else if (x.type === 'TemplateElement')
                            lits += (x.value.cooked ?? x.value.raw) + '\n';
                        for (const k in x)
                            if (k !== 'type' && x[k] && typeof x[k] === 'object')
                                walk(x[k]);
                    };
                    try {
                        walk(acorn.parse('(' + String(def) + ')', { ecmaVersion: 'latest' }));
                    } catch (e) {
                        lits = String(def);
                    }
                }
                const tok = m[1].replace(/^-/, '');
                if (new RegExp('(^|[^\\w$])' + tok + '([^\\w$]|$)').test(lits))
                    continue;
                const at = m.index + m[0].indexOf(m[1]);
                return { kind: 'placeholder', what: (at > 40 ? '…' : '') + text.slice(Math.max(0, at - 40), at + m[1].length + 30).trim() + (at + m[1].length + 30 < text.length ? '…' : '') };
            }
        } catch (e) {
        }
        return null;
    };
    // A chart that computes but draws no data (rc5-train 20260928-0610-w31: Plot.barY given y as an array of
    // functions drew 0 bars; the agent told the user it showed coloured segments). Plot omits a mark whose every
    // datum has a missing or non-numeric channel, leaving only axes; a d3 join over [] leaves an empty <svg>.
    // An area path that encloses nothing: stackY/stackX count a missing field as 0, so Plot draws a path along the
    // baseline (m10: `M40,95L98.111,95…`). Read from `d`, not getBBox, which is 0 for a chart not in the document.
    // Only absolute commands (what d3-shape emits) are parsed; anything else counts as drawn.
    const flatPath = p => {
        const d = p.getAttribute('d') || '';
        if (!d || /[^MLCQZ\d\s,.eE+-]/.test(d))
            return !d;
        const n = d.match(/-?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || [];
        const xs = n.filter((_, i) => i % 2 === 0).map(Number), ys = n.filter((_, i) => i % 2 === 1).map(Number);
        return Math.max(...ys) - Math.min(...ys) < 0.5 || Math.max(...xs) - Math.min(...xs) < 0.5;
    };
    const chartDefect = val => {
        try {
            if (!val || typeof val.querySelectorAll !== 'function')
                return null;
            const svgs = (val.localName === 'svg' ? [val] : []).concat([...val.querySelectorAll('svg')]);
            for (const s of svgs) {
                if (s.parentElement && s.parentElement.closest('svg'))
                    continue;
                if (/(^|\s)plot(-[0-9a-f]+)?(\s|$)/.test(s.getAttribute('class') || '')) {
                    const marks = [...s.querySelectorAll('g[aria-label]')].filter(g => !/axis|grid|frame|facet|tip/.test(g.getAttribute('aria-label')));
                    const drawn = g => g.getAttribute('aria-label') === 'area' ? [...g.children].some(p => !flatPath(p)) : g.childElementCount > (/^(rule|text)$/.test(g.getAttribute('aria-label')) ? 2 : 0);
                    if (!marks.some(drawn))
                        return { kind: 'plot', what: 'axes' + marks.slice(0, 4).map(g => ', ' + g.getAttribute('aria-label') + ' \u00D7' + g.childElementCount + (g.getAttribute('aria-label') === 'area' && g.childElementCount ? ' (every path has zero height or width: a stacked y or x that names a missing field counts as 0, so the area lies flat on the baseline)' : '')).join('') };
                    continue;
                }
                const w = parseFloat(s.getAttribute('width')), h = parseFloat(s.getAttribute('height')), vb = (s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
                if (!(w >= 100 && h >= 60 || vb[2] >= 100 && vb[3] >= 60) || s.querySelector('foreignObject') || !s.querySelector('.tick') && s.querySelector('text'))
                    continue;
                const shapes = [...s.querySelectorAll('rect,circle,ellipse,line,polyline,polygon,path,image,use')].filter(e => !e.closest('defs,clipPath,marker,mask,pattern,symbol,.tick') && !e.classList.contains('domain'));
                if (!shapes.length)
                    return { kind: 'svg', what: '<svg ' + (w >= 100 ? w + '\u00D7' + h : 'viewBox ' + vb.join(' ')) + '>' };
            }
        } catch (e) {
        }
        return null;
    };
    const probeAndWatch = async (id, bus = rc5_watchBus) => {
        const mod = resolveModule(id);
        if (!mod)
            return null;
        const cells = varsOf(mod).filter(v => v._name && v.pid && !isStructural(v)).slice(0, 24);
        const uwid = watchKey(id, '(uncaught)');
        // re-registered on every write, so the same error from the rewritten code streams again
        bus.register(uwid, id + ' (uncaught)', uncaughtLog.subscribe(id, () => bus.record(uwid, uncaughtLog.text(id, false))), '');
        // anonymous cells (md, charts: 42 of 85 corpus Plot cells) are checked but not watched, and are named in the
        // result only when something is wrong with them (rc5-train 20260928-0847-m14)
        const anon = varsOf(mod).filter(v => !v._name && v.pid).slice(0, 80);
        const anonRows = Promise.all(anon.map(async v => {
            const base = await readVar(mod, v);
            return {
                name: null,
                anon: true,
                label: 'anonymous cell ' + v.pid,
                pid: v.pid,
                variable: v,
                error: base.error,
                errObj: base.errObj,
                pending: !!base.pending,
                markup: base.error || base.pending ? null : markupDefect(base.value),
                el: base.error ? null : base.value
            };
        }));
        const rows = await Promise.all(cells.map(async v => {
            const base = await readVar(mod, v);
            const baseText = base.error ? '\u26A0 ' + base.error : summ(base.value);
            const wid = watchKey(id, v.pid, v._name);
            if (!bus.has(wid)) {
                let stop;
                const inv = new Promise(r => {
                    stop = r;
                });
                try {
                    observe(v, {
                        fulfilled: val => bus.record(wid, summ(val), val),
                        rejected: err => bus.record(wid, '\u26A0 ' + (err && err.message || String(err)) + srcContext.diffOf(err)),
                        pending: () => {
                        }
                    }, { invalidation: inv });
                    bus.register(wid, id + ':' + v._name, stop, baseText);
                } catch (e) {
                }
            }
            return {
                name: v._name,
                pid: v.pid,
                variable: v,
                error: base.error,
                errObj: base.errObj,
                value: base.error ? undefined : baseText,
                markup: base.error ? null : markupDefect(base.value),
                el: base.error ? null : base.value
            };
        }));
        rows.push(...await anonRows);
        // after every cell has run: a chart filled by a later cell is not empty
        for (const r of rows)
            if (!r.markup && r.el)
                r.markup = chartDefect(r.el) || placeholderDefect(r.el, r.variable && r.variable._definition);
        return rows;
    };
    // an anonymous cell is found in the source by its pid; the start of its body tells it apart from its neighbours
    const excerpt = v => {
        const t = oneLine(String(v && v._definition || '').replace(/^[^{]*?\{\s*return\s*\(/, '').replace(/^(async\s*)?\([^)]*\)\s*=>/, '').replace(/\)\s*\}\s*;?\s*$/, ''));
        return t.length > 70 ? t.slice(0, 70) + '\u2026' : t;
    };
    const who = r => r.anon ? r.label + ' (' + excerpt(r.variable) + ')' : r.name;
    const paramsOf = fn => {
        const t = String(fn);
        const m = /^(?:async\s*)?(?:function\s*\*?\s*[\w$]*\s*)?\(([^)]*)\)/.exec(t) || /^(?:async\s+)?([\w$]+)\s*=>/.exec(t);
        const p = m ? m[1].trim() : null;
        return p == null || /[=.{[]/.test(p) ? null : p ? p.split(',').map(x => x.trim()) : [];
    };
    // A parameter with no $def input is undefined and need not throw (rc5-train 20260928-0847-w17: `submit` added to
    // the parameters only; the write said "✓ all 7 cells compute"). The reverse (trailing inputs no parameter reads)
    // occurs in hand-written corpus cells, so only this direction is reported.
    const arityNotes = probe => probe.filter(r => !r.error).map(r => {
        const v = r.variable, fn = v && v._definition, ins = v && v._inputs;
        const ps = typeof fn === 'function' && ins ? paramsOf(fn) : null;
        if (!ps || ps.length <= ins.length)
            return null;
        const extra = ps.slice(ins.length);
        return who(r) + ': its function takes ' + ps.length + ' parameters (' + ps.join(', ') + ') but $def lists ' + ins.length + ' input' + (ins.length === 1 ? '' : 's') + ' (' + ins.map(i => i && i._name).join(', ') + '), so ' + extra.join(', ') + (extra.length === 1 ? ' is' : ' are') + ' always undefined';
    }).filter(Boolean);
    // A parameter named after another cell but bound, by position, to a different input: the cell silently reads the
    // wrong value (rc5-train 20260928-0847-m16: `data` renamed to `filteredData` in the parameters only). 0 of 7384
    // distinct corpus cells have a parameter that names another cell of the module and is not among its inputs.
    const bindingNotes = (probe, src) => {
        const cells = new Set();
        for (const r of probe)
            if (r.name)
                cells.add(r.name);
        for (const m of String(src || '').matchAll(/\$def\(\s*["'][^"']*["']\s*,\s*["']([^"']+)["']/g))
            cells.add(m[1]);
        for (const m of String(src || '').matchAll(/^const [\w$]+ = (?:async )?function\s*\*?\s*_?([\w$]+)\s*\(/gm))
            cells.add(m[1]);
        cells.delete('_');
        return probe.filter(r => !r.error).map(r => {
            const v = r.variable, fn = v && v._definition, ins = (v && v._inputs || []).map(i => i && i._name);
            const ps = typeof fn === 'function' ? paramsOf(fn) : null;
            if (!ps)
                return null;
            // `viewof x` / `mutable x` reach the function as viewof_x / mutable_x (the compiled form, rc5-train m62)
            const js = n => String(n).replace(/^(viewof|mutable) /, '$1_');
            const bad = ps.map((p, i) => i < ins.length && p !== ins[i] && p !== js(ins[i]) && cells.has(p) && !ins.some(n => n === p || js(n) === p) ? 'parameter ' + p + ' is bound to input ' + ins[i] + ' (position ' + (i + 1) + '), not to the cell ' + p : null).filter(Boolean);
            return bad.length ? who(r) + ': ' + bad.join(', ') : null;
        }).filter(Boolean);
    };
    // A cell function no $def registers never runs (m16: three cells added, "0 cells changed · ✓ all 3 cells compute").
    const orphanFns = src => {
        let ast;
        try {
            ast = acorn.parse(src, {
                ecmaVersion: 'latest',
                sourceType: 'module'
            });
        } catch (e) {
            return [];
        }
        const decls = ast.body.filter(n => n.type === 'VariableDeclaration').flatMap(n => n.declarations).filter(d => d.id && d.id.type === 'Identifier' && d.init && /FunctionExpression$/.test(d.init.type));
        // `const _x = function _x(…)` names _x twice in its own declaration
        return decls.filter(d => (src.match(new RegExp('(^|[^\\w$])' + d.id.name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g')) || []).length < 2 + (d.init.id && d.init.id.name === d.id.name ? 1 : 0)).map(d => d.id.name);
    };
    const probeStatus = (probe, id, src) => {
        const uncaught = id ? uncaughtLog.text(id) : '';
        let st = probeStatus1(probe, id);
        let arity = [], binding = [], orphans = [];
        try {
            arity = arityNotes(probe || []);
            binding = src ? bindingNotes(probe || [], src) : [];
            orphans = src ? orphanFns(src) : [];
        } catch (e) {
        }
        if (arity.length || binding.length || orphans.length)
            st = st.replace(' \xB7 \u2713 all ', ' \xB7 all ');
        if (arity.length)
            st += ' \xB7 \u26A0 ' + arity.slice(0, 3).join('; ') + '. Parameters and $def inputs pair up by position: add each missing name to the $def inputs list at the same position \u2014 FIX before task_complete';
        if (binding.length)
            st += ' \xB7 \u26A0 ' + binding.slice(0, 3).join('; ') + '. Inputs reach the function BY POSITION, not by name: put the same name in the $def inputs list at that position \u2014 FIX before task_complete';
        if (orphans.length)
            st += ' \xB7 \u26A0 ' + orphans.length + ' cell function' + (orphans.length === 1 ? ' is' : 's are') + ' defined but no $def in define() registers ' + (orphans.length === 1 ? 'it' : 'them') + ', so ' + (orphans.length === 1 ? 'it never runs' : 'they never run') + ' and no cell can read ' + (orphans.length === 1 ? 'it' : 'them') + ': ' + orphans.slice(0, 6).join(', ') + (orphans.length > 6 ? ', \u2026' : '') + '. The declaration' + (orphans.length === 1 ? ' is' : 's are') + ' kept in the file, so an edit_file that adds ' + (orphans.length === 1 ? 'its $def line' : 'their $def lines') + ' applies on top of this write. Add a $def line for each, or delete ' + (orphans.length === 1 ? 'it' : 'them') + ' \u2014 FIX before task_complete';
        if (!uncaught)
            return st;
        if (!uncaughtLog.hasUncaught(id))
            return st + ' \xB7 ' + uncaught;
        return st.replace(' \xB7 \u2713 all ', ' \xB7 all ').replace(' compute with no runtime error', ' return a value') + ' \xB7 ' + uncaught + ' \u2014 FIX before task_complete';
    };
    const probeStatus1 = (probe, id) => {
        if (!probe || !probe.length)
            return '';
        const errored = probe.filter(r => r.error);
        const okCount = probe.length - errored.length;
        if (errored.length) {
            // a renamed column breaks cells two ways at once: one throws, a chart over it draws nothing (rc5-train 20260928-0847-m30)
            const empty = probe.filter(r => r.markup && (r.markup.kind === 'plot' || r.markup.kind === 'svg'));
            const emptyNote = empty.length ? ' \xB7 \u26A0 ' + empty.map(who).join(', ') + ' compute' + (empty.length === 1 ? 's' : '') + ' but draw' + (empty.length === 1 ? 's' : '') + ' NO DATA (' + (empty[0].markup.kind === 'plot' ? 'the Plot drew ' : 'an empty ') + empty[0].markup.what + '): Plot skips every datum whose channel names a missing or non-numeric field, so a renamed or misspelled column draws nothing and throws nothing \u2014 FIX before task_complete' : '';
            let sources = '';
            try {
                sources = id ? srcContext.sourcesFor(id, errored) : '';
            } catch (e) {
            }
            const details = errored.map(e => {
                let d = '';
                try {
                    d = srcContext.diffOf(e.errObj);
                } catch (x) {
                }
                // Inputs reach the function BY POSITION: adding a name to only one of the two lists is the
                // usual cause (rc5-train w2: 11 edits, each fixing params then the $def list separately).
                try {
                    const fn = e.variable && e.variable._definition, ins = e.variable && e.variable._inputs;
                    const undef = /^(\S+) is not defined$/.exec(e.error || '');
                    if (typeof fn === 'function' && ins && fn.length !== ins.length)
                        d += ' [its function takes ' + fn.length + ' parameter(s) but $def lists ' + ins.length + ' input(s); they pair up by position, so every name must be in BOTH lists]';
                    else if (undef && typeof fn === 'function' && new RegExp('(^|[^\\w$.])' + undef[1].replace(/\$/g, '\\$') + '([^\\w$]|$)').test(fn.toString().replace(/(["'])(?:\\[\s\S]|(?!\1)[^\\\n])*\1/g, '""')))
                        d += ' [declare ' + undef[1] + ' in BOTH places: the function\'s parameters and the $def inputs list, same position]';
                    else if (undef)
                        d += ' [' + undef[1] + ' is not in this cell\'s source: it is referenced by code the cell runs (a function from another cell, or code built with new Function / eval); fix it where it is referenced, not by adding a cell input]';
                } catch (x) {
                }
                return who(e) + ': ' + e.error + d;
            });
            // a test_* cell that throws its own assertion is a finding to report, not a cell to fix (rc5-train 20260928-0847-m1:
            // asked only for tests, the agent "fixed" the function under test because this line said FIX)
            const isFailedTest = e => /^test_/.test(e.name || '') && !/ is not defined$/.test(e.error || '');
            const failedTests = errored.filter(isFailedTest);
            const testNote = failedTests.length ? ' \xB7 \u26A0 ' + failedTests.length + ' test_* cell' + (failedTests.length === 1 ? '' : 's') + ' FAILING \u2014 ' + failedTests.map(e => e.name + ': ' + e.error).join('; ') + '. A failing test_* cell is a test result, not a broken cell. Check its expected value against what the function is documented to do: if the expectation is wrong, fix the test; if it is right, the function under test has a bug. Tell the user which function fails, on which input, expected and actual value. If you wrote that function in this session, fix it. If it was already in the user\'s notebook, change it only if the user asked for a fix; if they asked for tests or a review, leave it as it is and report it. A test failing on a bug in the user\'s existing code does not block task_complete' : '';
            if (failedTests.length === errored.length)
                return testNote + emptyNote + sources;
            const broken = errored.filter(e => !isFailedTest(e));
            const brokenDetail = details.filter((d, i) => !isFailedTest(errored[i])).join('; ');
            return ' \xB7 \u26A0 ' + broken.length + ' cell' + (broken.length === 1 ? '' : 's') + ' ERRORING at runtime \u2014 ' + brokenDetail + ' \u2014 FIX before task_complete (a compile-clean cell can still error when observed)' + testNote + emptyNote + sources;
        }
        const named = probe.filter(r => !r.anon);
        const vals = named.filter(r => r.value !== undefined).slice(0, 8).map(r => r.name + '=' + r.value).join(', ');
        const broken = probe.filter(r => r.markup && r.markup.kind !== 'placeholder');
        if (broken.length) {
            const b = broken[0].markup;
            if (b.kind === 'plot' || b.kind === 'svg')
                return ' \xB7 \u26A0 ' + broken.map(who).join(', ') + ' compute' + (broken.length === 1 ? 's' : '') + ' but draw' + (broken.length === 1 ? 's' : '') + ' NO DATA: ' + (b.kind === 'plot' ? 'the Plot drew ' + b.what + ' and no data shapes. Plot silently skips every datum whose channel value is missing or not a number, so an empty array, a misspelled field, or a channel that is not a field name, a function of one datum or an array with one value per datum draws nothing and throws nothing. For stacked or grouped parts pass long rows, one per part: Plot.barY(rows, {x: "month", y: "amount", fill: "category"})' : 'the ' + b.what + ' has no shapes outside its axes: the data join got an empty array, or its data arrived after it ran') + '. Do not describe it to the user as showing data. If its data is empty on purpose until the user acts (an event log), say it starts empty; otherwise FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
            if (b.kind === 'attr')
                return ' \xB7 \u26A0 ' + broken.map(who).join(', ') + ' render' + (broken.length === 1 ? 's' : '') + ' an SVG attribute the browser rejects: ' + b.what + ' (it logs "attribute \u2026: Expected \u2026" to the console, which you cannot see, and draws it wrong or not at all).' + (/NaN|undefined/.test(b.what) ? ' NaN/undefined comes from an accessor or scale given a missing or non-numeric value (a misspelled field, a string such as "$1,450", a value outside the scale domain).' : '') + (/\/"?>$/.test(b.what) ? ' A trailing "/" comes from an unquoted hole before a self-closing tag: in htl, <path d=${p}/> reads the "/" into the value; quote it: d="${p}" />.' : '') + ' \u2014 FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
            if (b.kind === 'object')
                return ' \xB7 \u26A0 ' + broken.map(who).join(', ') + ' show' + (broken.length === 1 ? 's' : '') + ' the text "' + b.what + '" to the user: a value interpolated into htl.html`\u2026` that is not a DOM node, string or number is converted with String(). ' + (/EventTarget/.test(b.what) ? 'Inputs.input(v) is an invisible state holder (an EventTarget), not a control: nothing is drawn and the user cannot type into it. For a field the user fills in use Inputs.text / Inputs.number / Inputs.date / Inputs.select (each is an element with .value and an input event). ' : 'Interpolate an element, or format the object\'s fields into text. ') + 'Do not tell the user it works \u2014 FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
            const why = b.kind === 'text' ? ' render' + (broken.length === 1 ? 's' : '') + ' markup as literal TEXT (' + b.what + ' is a text node, not an element): a string interpolated into htl.html`\u2026` or htl.svg`\u2026` is inserted as text, never parsed' : ' put' + (broken.length === 1 ? 's' : '') + ' an HTML ' + b.what + ' inside <svg>, which the browser does not draw: it was built with htl.html`\u2026`; SVG child elements need htl.svg`\u2026`';
            return ' \xB7 \u26A0 ' + broken.map(who).join(', ') + why + '. Build each SVG part with htl.svg`<line \u2026/>` (HTML parts with htl.html`\u2026`) and interpolate those elements (an array of them works) \u2014 FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
        }
        const shown = probe.filter(r => r.markup && r.markup.kind === 'placeholder');
        if (shown.length)
            return ' \xB7 \u26A0 ' + shown.slice(0, 4).map(r => who(r) + ' shows "' + r.markup.what + '"').join('; ') + (shown.length > 4 ? '; \u2026' : '') + ' to the user. NaN, undefined or Infinity in displayed text comes from reading a field the value does not have (a renamed property, an array read as an object, a changed return shape) or from arithmetic on one; inspect_value the cells it reads. Do not tell the user it works \u2014 FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
        const bare = bareControls(probe);
        if (bare.length)
            return ' \xB7 \u26a0 ' + bare.map(b => b.name + ' is an input CONTROL (a <' + b.tag + '> element), not its value, and ' + b.readers.join(', ') + ' list' + (b.readers.length === 1 ? 's' : '') + ' it as an input').join('; ') + ': those cells get the element, so a colour or size set from it is ignored and arithmetic gives NaN, and they never see the control change. Name the control cell "viewof ' + bare[0].name + '" and add its value cell $def("_pid","' + bare[0].name + '",["Generators","viewof ' + bare[0].name + '"],(G, v) => G.input(v)); readers keep listing "' + bare[0].name + '" (or list "viewof ' + bare[0].name + '" and read .value inside an event handler, at the time of the event) \u2014 FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
        // rc5-train w11 (org chart): Inputs.table(rows, {editable: true}) computed, drew a read-only table, and the
        // agent told the user it was editable (2 of 2 runs, both after reading important-modules.md, which says so).
        const tableEdit = probe.filter(r => {
            const f = r.variable && r.variable._definition;
            return typeof f === 'function' && /Inputs\.table\([^;]*?\bedit(able)?\s*:/.test(f.toString());
        });
        if (tableEdit.length)
            return ' \xB7 \u26a0 ' + tableEdit.map(who).join(', ') + ': Inputs.table has no edit or editable option. The key is ignored without an error and the table is READ-ONLY: its only inputs are the row-selection checkboxes, so the user cannot change a value in it. Do not tell the user it is editable. For rows the user types into use @tomlarkworthy/sheet; for text the user edits use Inputs.textarea (wrapped in sticky to keep edits in the saved file) and parse its value in a cell (important-modules.md, sections sheet and Diagrams) \u2014 FIX before task_complete' + (vals ? ' \xB7 values: ' + vals : '');
        const pending = probe.filter(r => r.pending);
        const head = pending.length ? ' \xB7 \u2713 ' + (okCount - pending.length) + ' of ' + okCount + ' cells compute with no runtime error; ' + pending.slice(0, 3).map(who).join(', ') + (pending.length > 3 ? ' and ' + (pending.length - 3) + ' more' : '') + ' had no value after 2s (still computing, or waiting for an input or event)' : ' \xB7 \u2713 all ' + okCount + ' cell' + (okCount === 1 ? '' : 's') + ' compute with no runtime error';
        return head + ' (auto-watched; changes stream to you)' + (vals ? ' \xB7 values: ' + vals + (named.length > 8 ? ' \u2026(+' + (named.length - 8) + ' more)' : '') : '');
    };
    // rc5-train w32 (drawing pad): `penColour = Inputs.color(\u2026)` with no viewof; the canvas cell set
    // strokeStyle to the <form> and drew black, and the result said "all compute".
    const bareControls = probe => {
        const out = [];
        for (const r of probe) {
            try {
                const el = r.el, v = r.variable;
                if (r.anon || !el || typeof Element === 'undefined' || !(el instanceof Element) || !v || /^viewof /.test(r.name))
                    continue;
                const tag = el.tagName.toLowerCase();
                const control = /^(input|select|textarea)$/.test(tag) || tag === 'form' && 'value' in el && el.querySelector('input,select,textarea');
                if (!control)
                    continue;
                const esc = r.name.replace(/[$]/g, '\\$');
                const readers = [...(v._outputs || [])].filter(o => {
                    if (!o._name || o._module !== v._module)
                        return false;
                    // body only: drop the parameter list and every `${name}` hole (placing the element in a layout)
                    const body = (typeof o._definition === 'function' ? o._definition.toString() : '').replace(/^[^)]*\)/, '').replace(new RegExp('\\$\\{\\s*' + esc + '\\s*\\}', 'g'), '');
                    // reading .value or listening at event time uses the element on purpose
                    if (new RegExp('(^|[^\\w$.])' + esc + '\\s*\\??\\.\\s*(value|addEventListener|oninput)\\b').test(body))
                        return false;
                    return new RegExp('(^|[^\\w$.])' + esc + '([^\\w$]|$)').test(body);
                }).map(o => o._name);
                if (readers.length)
                    out.push({ name: r.name, tag, readers });
            } catch (e) {
            }
        }
        return out;
    };
    const downstreamStatus = async id => {
        const mod = resolveModule(id);
        if (!mod)
            return '';
        const inSeedModule = new Set(varsOf(mod));
        const seeds = varsOf(mod).filter(v => v._name && !isStructural(v));
        if (!seeds.length)
            return '';
        const dependents = [...descendants(...seeds)].filter(v => !inSeedModule.has(v) && v._name && !isStructural(v));
        if (!dependents.length)
            return '';
        await new Promise(r => setTimeout(r, 150));
        const parts = await Promise.all(dependents.slice(0, 12).map(async v => {
            const label = (v._module && v._module._name ? v._module._name + ':' : '') + v._name;
            const r = await readVar(v._module, v);
            let d = '';
            try {
                d = r.error ? srcContext.diffOf(r.errObj) : '';
            } catch (e) {
            }
            return label + '=' + (r.error ? '\u26A0 ' + r.error + d : r.pending ? '\u23F3 still computing' : summ(r.value));
        }));
        return ' \xB7 downstream recomputed: ' + parts.join(', ') + (dependents.length > 12 ? ' \u2026(+' + (dependents.length - 12) + ' more)' : '');
    };
    let cmModPromise = null;
    const getCmMod = () => {
        if (!cmModPromise)
            cmModPromise = (async () => {
                const mod = await import('/@tomlarkworthy/code-metrics.js?v=4');
                return runtime.module(mod.default);
            })().catch(e => {
                cmModPromise = null;
                throw e;
            });
        return cmModPromise;
    };
    const metricsFor = async id => {
        let mod = resolveModule(id);
        if (!mod) {
            const owner = [...runtime._variables].find(v => v._module && v._module._name === id);
            mod = owner && owner._module;
        }
        if (!mod)
            return null;
        const cells = varsOf(mod).filter(v => v._name && typeof v._definition === 'function' && !v._name.startsWith('module ')).map(v => ({
            variable: v,
            module: id,
            name: v._name
        }));
        if (!cells.length)
            return null;
        const cm = await getCmMod();
        cm.redefine('allCells', [], () => cells);
        return await cm.value('metricsRows');
    };
    // `changed`: the names of the cells this write changed, or null for all of them (a new module). A low-MI cell
    // that was already there is counted and not complained about: the agent meets large cells it did not write.
    const structureStatus = async (id, changed = null) => {
        let rows;
        try {
            rows = await metricsFor(id);
        } catch (e) {
            return '';
        }
        if (!rows || !rows.length)
            return '';
        const worst = rows[0];
        // a cell that is one literal (inline CSV or JSON text, prose) has nothing to split out (m16: "SPLIT data" on every write)
        const mod = resolveModule(id);
        const literal = name => {
            try {
                const v = mod && varsOf(mod).find(x => x._name === name);
                const body = String(v && v._definition || '').replace(/^[^{]*?\{\s*return\s*\(/, '');
                return body.replace(/`[^`$]*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""').replace(/\s+/g, '').length < 120 && body.length > 400;
            } catch (e) {
                return false;
            }
        };
        const lowAll = rows.filter(r => r.mi < 65 && !literal(r.name));
        const low = changed ? lowAll.filter(r => changed.has(r.name)) : lowAll;
        const head = ' \xB7 metrics: ' + rows.length + ' cell' + (rows.length === 1 ? '' : 's') + ', worst ' + worst.name + ' MI=' + worst.mi + ' (loc ' + worst.loc + ', cc ' + worst.cyclomatic + ')';
        if (!lowAll.length)
            return head + ' \xB7 all cells MI\u226565 \u2713 (well-decomposed)';
        if (!low.length)
            return head + ' \xB7 no cell this write changed is below MI 65 \u2713 (' + lowAll.length + ' already ' + (lowAll.length === 1 ? 'was' : 'were') + ': ' + lowAll.slice(0, 4).map(r => r.name + ' ' + r.mi).join(', ') + ')';
        return head + ' \xB7 \u26A0 ' + low.length + ' cell' + (low.length === 1 ? '' : 's') + ' below MI 65 (' + low.slice(0, 4).map(r => r.name + ' ' + r.mi).join(', ') + ') \u2014 SPLIT each low-MI cell into smaller ' + 'named per-concern cells (one panel/view/derivation each); do NOT consolidate cells into one big one ' + '(task-required/contractual cell names must stay: split helpers OUT of them, never rename them); split out pure functions and data, but keep an element and the addEventListener calls on it in ONE cell with invalidation cleanup: a cell that adds listeners to another cell\'s element adds another set each time it re-runs, and the old handlers keep firing with stale values)';
    };
    const moduleExists = id => {
        try {
            const cm = currentModules && (typeof currentModules.values === 'function' ? currentModules : currentModules.value);
            return !!(cm && typeof cm.values === 'function' && [...cm.values()].some(e => e && e.name === id));
        } catch (e) {
            return false;
        }
    };
    const surfaceInView = id => {
        try {
            if (typeof location === 'undefined')
                return false;
            let h = (location.hash || '').replace(/^#/, '');
            const intent = 'open=' + id;
            h = /(^|&)open=/.test(h) ? h.replace(/(^|&)open=[^&]*/, '$1' + intent) : h + (h ? '&' : '') + intent;
            if ('#' + h === location.hash)
                return false;
            navigate('#' + h);
            return true;
        } catch (e) {
            return false;
        }
    };
    // A write to an existing module reports which cells kept by name now show something different
    // (rc5-train 20260928-0847-m2: a refactor turned 60 SVG paths into ",<path" and the result said only "all compute").
    const fingerprint = val => {
        if (val === undefined || typeof val === 'function' || val && typeof val.then === 'function')
            return null;
        try {
            if (typeof Node !== 'undefined' && val instanceof Node) {
                const s = (val.outerHTML != null ? val.outerHTML : new XMLSerializer().serializeToString(val)).replace(/\b(id|for|name|href|clip-path|mask|filter|aria-labelledby|aria-describedby)="([^"]*?)-\d+(\)?)"/g, '$1="$2$3"').replace(/>\s+</g, '><').replace(/\s*,\s*/g, ',').replace(/\s+/g, ' ');
                const ins = val.querySelectorAll ? [...val.querySelectorAll('input,select,textarea')].map(i => i.value).join('|') : '';
                return s + (ins ? ' [inputs: ' + ins + ']' : '');
            }
            const j = JSON.stringify(val);
            return j === undefined ? String(val) : j;
        } catch (e) {
            return summ(val);
        }
    };
    // Keyed by pid, so a renamed cell is still compared and anonymous cells (md, charts) count too
    // (rc5-train 20260928-0847-m12: a rename re-bound a chart's inputs and the report said "✓ values unchanged").
    const snapshotValues = async id => {
        const mod = resolveModule(id);
        if (!mod)
            return null;
        const m = new Map();
        // let the runtime recompute cells whose inputs this write re-pointed, so a cached _value is not stale
        try {
            const any = varsOf(mod).find(x => x._name && !isStructural(x));
            if (any)
                await Promise.race([mod.value(any._name).catch(() => {}), new Promise(r => setTimeout(r, 500))]);
            await new Promise(r => setTimeout(r, 0));
        } catch (e) {
        }
        // a cell that reads the clock or Math.random differs on every run; skip it rather than cry wolf
        const unstable = v => /Math\.random|Date\.now|new Date\(|performance\.now/.test(String(v._definition)) || (v._inputs || []).some(i => i && i._name === 'now');
        await Promise.all(varsOf(mod).filter(v => (v.pid || v._name) && !isStructural(v) && !unstable(v)).map(async v => {
            // a cached value is current only while the cell is observed (valueTools readVar, rc5-train w3)
            const r = v._reachable && v._value !== undefined && v._error == null ? { value: v._value } : await Promise.race([
                readVar(mod, v),
                new Promise(res => setTimeout(() => res({ pending: true }), 500))
            ]);
            // still computing is not compared (the probe line names a cell with no value after 2s); an error is a value
            const f = r.pending ? null : r.error ? 'ERROR ' + oneLine(r.error && r.error.message || r.error) : fingerprint(r.value);
            if (f != null)
                m.set(v.pid || v._name, { name: v._name || 'anonymous cell ' + v.pid, f, inputs: (v._inputs || []).map(i => i && i._name) });
        }));
        return m;
    };
    // A write that deletes cells names them, and flags the two kinds "no cell lists it as an input" does not make unused
    // (rc5-train 20260928-0847-m20: a tidy-up deleted test_breakpoints as "nothing depended on it" under "✓ values unchanged").
    // Keyed by pid so a rename is not a removal.
    const cellsByPid = id => {
        const mod = resolveModule(id);
        const m = new Map();
        if (mod)
            for (const v of varsOf(mod))
                if (v._name ? !isStructural(v) && !/^(mutable|initial) /.test(v._name) : v.pid)
                    m.set(v.pid || v._name, { label: v._name || v.pid, value: v._value, anon: !v._name, def: String(v._definition) });
        return m;
    };
    const removedStatus = (before, after) => {
        if (!before || !after)
            return '';
        // gone by pid AND by name: a redefined builtin (FileAttachment after an attach) or a cell given a new pid is not removed
        const namesAfter = new Set([...after.values()].filter(c => !c.anon).map(c => c.label));
        const removed = [...before.keys()].filter(k => !after.has(k)).map(k => before.get(k)).filter(c => c.anon || !namesAfter.has(c.label));
        if (!removed.length)
            return '';
        const isNode = x => typeof Node !== 'undefined' && x instanceof Node;
        const tests = removed.filter(c => /^test_/.test(c.label));
        // an anonymous cell cannot be read by name, so it exists to be shown (pairing 2026-09-28: `drumPad` under the pad)
        const shown = removed.filter(c => !tests.includes(c) && (isNode(c.value) || c.anon));
        const lbl = c => c.anon ? c.label + ' (anonymous)' : c.label;
        const what = c => { if (!isNode(c.value)) return '= ' + oneLine(String(c.value)).slice(0, 40); const t = oneLine(String(c.value.textContent || '')).slice(0, 40); return '<' + String(c.value.nodeName).toLowerCase() + '>' + (t ? ' "' + t + '"' : ''); };
        let msg = ' \xB7 removed ' + removed.length + ' cell' + (removed.length === 1 ? '' : 's') + ': ' + removed.slice(0, 12).map(lbl).join(', ') + (removed.length > 12 ? ' …' : '');
        if (tests.length)
            msg += ' \xB7 ⚠ ' + tests.map(c => c.label).join(', ') + (tests.length === 1 ? ' is a TEST cell' : ' are TEST cells') + ': the tests runner runs every test_* cell, and no cell ever lists a test as an input, so having no dependents does not make it unused';
        if (shown.length)
            msg += ' \xB7 ⚠ ' + shown.map(c => lbl(c) + ' ' + what(c)).join(', ') + ' DISPLAYED output or a control: a display cell never has dependents, so having none does not make it unused; it is what the reader sees';
        if (tests.length || shown.length)
            msg += '. "Unused" means a cell nobody reads AND nobody sees. Unless the user asked for these to go, or this write replaced them with cells showing the same thing, restore them before task_complete';
        return msg;
    };
    const valueDiffStatus = (before, after) => {
        if (!before || !after)
            return '';
        // a cell with no value before this write is not compared (it was pending, or its value is a function)
        const kept = [...before.keys()].filter(k => after.has(k));
        if (!kept.length)
            return '';
        const renamed = kept.filter(k => before.get(k).name !== after.get(k).name).map(k => before.get(k).name + ' → ' + after.get(k).name);
        const renames = renamed.length ? ' (' + renamed.length + ' renamed: ' + renamed.slice(0, 6).join(', ') + (renamed.length > 6 ? ', …' : '') + ')' : '';
        const changed = kept.filter(k => before.get(k).f !== after.get(k).f);
        if (!changed.length)
            return ' \xB7 ✓ values unchanged at the current control settings: the ' + kept.length + ' cell' + (kept.length === 1 ? '' : 's') + ' kept (matched by pid)' + renames + ' show the same value as before this write (other settings were not tried)';
        const detail = changed.slice(0, 4).map(k => {
            const a = before.get(k).f, b = after.get(k).f;
            if (/^ERROR /.test(b) && !/^ERROR /.test(a))
                return after.get(k).name + ' now shows NOTHING (it errors: ' + b.slice(6, 160) + '; its inputs: ' + after.get(k).inputs.join(', ') + ')';
            let i = 0;
            while (i < a.length && a[i] === b[i])
                i++;
            const s = Math.max(0, i - 40);
            return after.get(k).name + ' (' + a.length + '→' + b.length + ' chars, first difference at ' + i + ': was …' + oneLine(a.slice(s, i + 40)) + '… now …' + oneLine(b.slice(s, i + 40)) + '…)';
        }).join('; ');
        return ' \xB7 ⚠ this write CHANGED what ' + changed.length + ' of ' + kept.length + ' kept cells (matched by pid)' + renames + ' show at the current control settings: ' + detail + (changed.length > 4 ? '; …' : '') + '. If you meant to change them (a new feature, a fix), this is expected: tell the user what changed. If the task was a refactor, cleanup or documentation, which must not change what cells show, FIX before task_complete';
    };
    // A cell is its `const _x = function…` AND its $def line; removing one of the two in an edit throws
    // "_x is not defined" at define time and names only the first (rc5-train m20: 5-9 failed edits a run, 2 read_files to find the lines).
    const defHolderGap = (src, missing) => {
        let ast;
        try {
            ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
        } catch (e) {
            return '';
        }
        const declared = new Set(), refs = [];
        const walk = n => {
            if (!n || typeof n.type !== 'string')
                return;
            if (n.type === 'VariableDeclarator' && n.id && n.id.type === 'Identifier')
                declared.add(n.id.name);
            if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id)
                declared.add(n.id.name);
            if (/^Import(Default|Namespace)?Specifier$/.test(n.type) && n.local)
                declared.add(n.local.name);
            if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === '$def') {
                const last = n.arguments[n.arguments.length - 1];
                if (last && last.type === 'Identifier')
                    refs.push({ name: last.name, line: n.loc.start.line });
            }
            for (const k in n)
                if (k !== 'loc') {
                    const c = n[k];
                    if (Array.isArray(c))
                        c.forEach(walk);
                    else if (c && typeof c.type === 'string')
                        walk(c);
                }
        };
        walk(ast);
        const gaps = refs.filter(r => !declared.has(r.name));
        if (!gaps.some(r => r.name === missing))
            return '';
        const lines = src.split('\n');
        return ' \xB7 ⚠ ' + gaps.length + ' $def line' + (gaps.length === 1 ? ' names a cell function' : 's name cell functions') + ' that no `const _x = function…` declares: ' + gaps.slice(0, 8).map(r => 'line ' + r.line + ' `' + lines[r.line - 1].trim().slice(0, 120) + '`').join(', ') + (gaps.length > 8 ? ', …' : '') + '. A cell is its declaration AND its $def line: to remove a cell delete both, to add one write both. Delete ' + (gaps.length === 1 ? 'this $def line, or write its declaration' : 'these $def lines, or write their declarations') + '; this draft is kept, so your next edit_file applies on top of it';
    };
    // A module the written source imports that the page does not run yet joins runtime.mains under its own name, so it
    // saves with the notebook and is a notebook module (live session 2026-09-29: an import of @tomlarkworthy/annotate
    // loaded outside mains and was lost on save). createModule makes it a main before its first variable; a module
    // added to mains later stays named "main" in module-map. The imported define runs into it through a runtime whose
    // first module() returns it; every other call goes to the real runtime.
    const frameworkModule = m => /^@tomlarkworthy\/(robocoop-5|lopepage|save-in-place$|inputs-reference$)/.test(m);
    const joinImportedModules = async (id, src) => {
        const loaders = new Map();
        const walk = n => {
            if (!n || typeof n.type !== 'string')
                return;
            if (n.type === 'CallExpression' && n.callee && n.callee.type === 'MemberExpression' && n.callee.property && n.callee.property.name === 'define') {
                const a0 = n.arguments[0];
                const spec = a0 && a0.type === 'Literal' && typeof a0.value === 'string' && /^module (@[\w.-]+\/[\w.-]+)$/.exec(a0.value);
                if (spec && !loaders.has(spec[1])) {
                    const m = /import(?:Shim)?\(\s*["'`]([^"'`]+)["'`]/.exec(src.slice(n.start, n.end));
                    loaders.set(spec[1], m ? m[1] : '/' + spec[1] + '.js?v=4');
                }
            }
            for (const k in n) {
                const c = n[k];
                if (Array.isArray(c))
                    c.forEach(walk);
                else if (c && typeof c.type === 'string')
                    walk(c);
            }
        };
        walk(acorn.parse(src, {
            ecmaVersion: 'latest',
            sourceType: 'module'
        }));
        const joined = [];
        for (const [spec, path] of loaders) {
            if (spec === id || frameworkModule(spec) || resolveModule(spec))
                continue;
            let define;
            try {
                define = (await import(path)).default;
            } catch (e) {
                continue;
            }
            if (typeof define !== 'function' || resolveModule(spec))
                continue;
            const m = createModule(spec, runtime);
            let first = true;
            const rt = new Proxy(runtime, {
                get(t, k) {
                    if (k === 'module')
                        return (d, o) => d === undefined && first ? (first = false, m) : t.module(d, o);
                    const v = Reflect.get(t, k);
                    return typeof v === 'function' ? v.bind(t) : v;
                }
            });
            try {
                define(rt, () => ({}));
                joined.push(spec);
            } catch (e) {
                for (const v of [...runtime._variables])
                    if (v._module === m)
                        v.delete();
                runtime.mains.delete(spec);
            }
        }
        return joined;
    };
    const applyModuleSrc = async (id, src, { watchBus } = {}) => {
        const keepDraft = () => {
            const prev = rc5_store.srcFns.get(id);
            const holder = prev || function pendingDefine() {
            };
            holder.src = src;
            holder.draft = true;
            rc5_store.srcFns.set(id, holder);
        };
        if (!/export\s+default/.test(src)) {
            keepDraft();
            return {
                ok: false,
                msg: 'written, but not an importable module (no `export default`) \u2014 not applied'
            };
        }
        const wasNew = !moduleExists(id);
        const liveNow = () => {
            const mod = resolveModule(id);
            const m = new Map();
            if (mod)
                for (const v of cellHelpers.authoredOf(mod))
                    m.set(v.pid, { d: String(v._definition), name: v._name });
            return m;
        };
        // A cell added in the notebook since the agent's copy (by the user) that this text does not carry would be deleted.
        // The edit tools re-read from the runtime first; a whole-file write from memory does not, so refuse it.
        const prev = rc5_store.srcFns.get(id);
        if (!wasNew && prev && prev.live && !prev.draft) {
            const seen = rc5_store.seen.get(id) || new Set();
            const lost = [...liveNow()].filter(([k]) => !prev.live.has(k) && !seen.has(k) && !src.includes('"' + k + '"') && !src.includes("'" + k + "'"));
            if (lost.length)
                return {
                    ok: false,
                    msg: 'not applied: this would delete ' + lost.length + ' cell' + (lost.length === 1 ? '' : 's') + ' added to ' + id + ' outside your writes (by the user, in the notebook): ' + lost.slice(0, 8).map(([k, c]) => c.name ? c.name : k + ' (anonymous)').join(', ') + '. read_file /src/' + id + '.js again (it now includes them) and make your change on that text, keeping their cells'
                };
        }
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        uncaughtLog.track(url, id, src);
        try {
            const mod = await import(url);
            if (typeof mod.default !== 'function') {
                keepDraft();
                return {
                    ok: false,
                    msg: 'written, but no default export define() \u2014 not applied'
                };
            }
            let joined = [];
            try {
                joined = await joinImportedModules(id, src);
            } catch (e) {
            }
            let before = null, beforeCells = null;
            try {
                beforeCells = wasNew ? null : cellsByPid(id);
            } catch (e) {
            }
            try {
                before = await snapshotValues(id);
            } catch (e) {
            }
            const r = apply(id, mod.default);
            if (!r.applied) {
                keepDraft();
                return {
                    ok: false,
                    msg: 'written, but not applied: ' + (r.reason || 'unknown')
                };
            }
            mod.default.src = src;
            mod.default.live = new Map([...liveNow()].map(([k, c]) => [k, c.d]));
            rc5_store.seen.delete(id);
            rc5_store.srcFns.set(id, mod.default);
            const n = r.changes || 0;
            const surfaced = wasNew && /\bviewof\s|\bmd`|\bhtml`/.test(src) && surfaceInView(id);
            // What the write did, told by the afterModuleWrite rules (rule_afterModuleWrite_* below), in their order.
            let report = '';
            try {
                report = await runHook(hook_afterModuleWrite, Array.isArray(rulesView.value) ? rulesView.value : [],
                    { id, src, wasNew, changes: n, before, beforeCells, watchBus });
            } catch (e) {
            }
            return {
                ok: true,
                msg: 'applied live (' + n + ' cell' + (n === 1 ? '' : 's') + ' changed)' + (surfaced ? ' \xB7 opened in the shared view so the human can see it' : '') + (joined.length ? ' \xB7 ' + joined.join(', ') + ' (imported) joined the notebook as ' + (joined.length === 1 ? 'a module' : 'modules') + ' of its own: it saves with the notebook, and its cells are at /src/' + joined[0] + '.js' : '') + report
            };
        } catch (e) {
            keepDraft();
            // import() of a blob reports a SyntaxError with no position; acorn gives line:column
            let where = '';
            try {
                acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
            } catch (pe) {
                if (pe && pe.loc)
                    where = ' at line ' + pe.loc.line + ':' + (pe.loc.column + 1) + ' (' + String(pe.message).replace(/\s*\(\d+:\d+\)$/, '') + '): `' + src.split('\n')[pe.loc.line - 1].trim().slice(0, 160) + '`';
            }
            let gap = '';
            try {
                const undef = !where && /^(\S+) is not defined$/.exec(String(e && e.message || ''));
                gap = undef ? defHolderGap(src, undef[1]) : '';
            } catch (x) {
            }
            return {
                ok: false,
                msg: 'written, but FAILED TO COMPILE: ' + (e && e.message || e) + where + ' \u2014 live runtime unchanged; fix and re-edit' + gap
            };
        } finally {
            URL.revokeObjectURL(url);
        }
    };
    return {
        applyModuleSrc,
        probeAndWatch,
        probeStatus,
        downstreamStatus,
        structureStatus,
        snapshotValues,
        cellsByPid,
        removedStatus,
        valueDiffStatus,
        moduleExists
    };
};
const _rc5st_doc_valueTools = function _doc_valueTools(md){return(
md`## Tools on live values

Six cells, one per tool: \`tool_inspect_value\`, \`tool_list_values\`, \`tool_eval_js\`, \`tool_try_control\`, \`tool_watch_variable\`, \`tool_unwatch_variable\`. \`valueLib\` holds what they share (reading a variable, evaluating in a module's scope, driving a control). \`valueTools\` is the list, in the order the model is offered them. A tool's \`description\` and parameter text are what the model reads; they are in its cell.`
)};
const _rc5st_valueLib = function _valueLib(cellHelpers,observe,summarizeJS,localDisk,ui_set,ui_settle,uncaughtLog)
{
  const {resolveModule, varsOf, isStructural, label, oneLine, watchKey, canvasNote} = cellHelpers;
  const nudge = mod => {
    const s = varsOf(mod).find(x => x._name && !isStructural(x));
    if (s) {
      try {
        mod.value(s._name).catch(() => {
        });
      } catch (e) {
      }
    }
  };
  const readVar = (mod, v) => new Promise(resolve => {
    let done = false, invalidate;
    const inv = new Promise(r => {
      invalidate = r;
    });
    const finish = res => {
      if (done)
        return;
      done = true;
      try {
        invalidate();
      } catch (e) {
      }
      resolve(res);
    };
    // A cached value is current only while something observes the cell: an unobserved one keeps the value
    // from its last read after its inputs change (inspect_value said ocean-floor 4x after a theme switch).
    if (v._reachable && v._error != null)
      return finish({
        error: v._error && v._error.message || String(v._error),
        errObj: v._error
      });
    if (v._reachable && v._value !== undefined)
      return finish({ value: v._value });
    // a reachable cell whose value is undefined: observe() does not replay it, so settle on its own promise (rc5-train m37)
    if (v._reachable && v._promise)
      Promise.resolve(v._promise).then(value => finish({ value }), error => {
        if (!(typeof error === 'function' && error.name === 'variable_stale'))
          finish({
            error: error && error.message || String(error),
            errObj: error
          });
      });
    if (v._name) {
      Promise.resolve().then(() => mod.value(v._name)).then(value => finish({ value }), error => finish({
        error: error && error.message || String(error),
        errObj: error
      }));
    } else {
      try {
        observe(v, {
          fulfilled: value => finish({ value }),
          rejected: error => finish({
            error: error && error.message || String(error),
            errObj: error
          }),
          pending: () => {
          }
        }, { invalidation: inv });
        nudge(mod);
      } catch (e) {
        return finish({ error: 'observe failed: ' + (e && e.message || e) });
      }
    }
    setTimeout(() => finish({ error: 'timed out after 5s' }), 5000);
  });
  const summary = (value, max) => {
    if (typeof value === 'string') {
      const lim = max || 2000;
      return value.length > lim ? value.slice(0, lim) + ' \u2026(+' + (value.length - lim) + ' chars)' : value;
    }
    try {
      return summarizeJS(value, { max_size: max }) + canvasNote(value);
    } catch (e) {
      return String(value);
    }
  };
  const AsyncFunction = (async () => {
  }).constructor;
  const GLOBALS = new Set([
    'window',
    'document',
    'globalThis',
    'console',
    'Math',
    'JSON',
    'Object',
    'Array',
    'Promise',
    'Response',
    'Blob',
    'Uint8Array',
    'TextDecoder',
    'TextEncoder',
    'DecompressionStream',
    'CompressionStream',
    'fetch',
    'URL',
    'atob',
    'btoa',
    'Date',
    'Map',
    'Set',
    'RegExp',
    'Error'
  ]);
  const esc = n => String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Always in scope for a snippet, unless the module defines the same name: the mounted disk.
  // Observed 2026-09-02: four of five science runs lost 1-6 steps to
  // "localDisk is not defined" because eval_js only sees what the module imports.
  const EXTRAS = { localDisk };
  const evalInModule = (mod, code, timeoutMs = 60000) => new Promise(resolve => {
    const names = new Set();
    // A `viewof x` cell's element is bound to the natural identifier `viewof_x`, so
    // `viewof_x.value = 30; viewof_x.dispatchEvent(new Event('input'))` drives the live control.
    const aliases = [];
    for (const v of varsOf(mod)) {
      if (!v._name)
        continue;
      if (/^[A-Za-z_$][\w$]*$/.test(v._name) && !GLOBALS.has(v._name))
        names.add(v._name);
      const mv = /^viewof\s+([A-Za-z_$][\w$]*)$/.exec(v._name);
      if (mv)
        aliases.push({
          alias: 'viewof_' + mv[1],
          dep: v._name
        });
    }
    [
      'FileAttachment',
      'md',
      'html',
      'Inputs',
      'Plot',
      'd3',
      'Generators'
    ].forEach(n => names.add(n));
    const refs = n => new RegExp('\\b' + esc(n) + '\\b').test(code);
    const inputs = [...names].filter(refs);
    const usedViews = aliases.filter(x => !names.has(x.alias) && refs(x.alias));
    const t = code.trim();
    const extraNames = Object.keys(EXTRAS).filter(n => !names.has(n) && refs(n));
    const params = [
      ...inputs,
      ...usedViews.map(x => x.alias),
      ...extraNames
    ];
    const deps = [
      ...inputs,
      ...usedViews.map(x => x.dep)
    ];
    // One expression (any number of lines) is returned; the parser decides, not a regex for ";"/"\n",
    // which returned a bare undefined for a multi-line IIFE, a chained call or `await x` (s18 probe).
    let fn, asExpr = null, rerun = false;
    try {
      asExpr = t ? new AsyncFunction(...params, 'return (\n' + t + '\n);') : null;
    } catch (e) {
    }
    try {
      const inner = asExpr || new AsyncFunction(...params, code);
      // Run once. A snippet that changes a cell it reads (a click that re-runs the canvas it then samples)
      // would otherwise be re-run by the runtime, act again, and loop until the timeout (w5 after-run, 2026-09-27).
      let first = null;
      fn = (...depVals) => {
        if (first) {
          rerun = true;
          return first;
        }
        return first = inner(...depVals, ...extraNames.map(n => EXTRAS[n]));
      };
    } catch (e) {
      return resolve({ error: 'syntax error: ' + (e && e.message || e) });
    }
    let done = false, v;
    const finish = r => {
      if (done)
        return;
      done = true;
      try {
        v && v.delete();
      } catch (e) {
      }
      resolve(r);
    };
    try {
      v = mod.variable({
        fulfilled: val => finish({
          value: val,
          statements: !asExpr,
          stale: rerun ? inputs.concat(usedViews.map(x => x.alias)) : null
        }),
        rejected: err => finish({
          error: err && err.message || String(err),
          errObj: err
        }),
        pending: () => {
        }
      });
      v.define(null, deps, fn);
    } catch (e) {
      return finish({ error: 'define failed: ' + (e && e.message || e) });
    }
    setTimeout(() => finish({ error: 'timed out after ' + timeoutMs / 1000 + 's' }), timeoutMs);
  });
  // try_control: use a control the way a user does and report what that changed. Observed 2026-09-28
  // (rc5-train m4): driving sliders from eval_js and reading the result in the same snippet gave the
  // OLD values, so the agent checked each slider's own value and reported "all 9 controls update the
  // graphic" while the horizon slider moved nothing.
  const fingerprint = el => {
    const out = new Map();
    const walk = (n, path) => {
      if (out.size > 3000) return;
      const id = n.getAttribute?.('id'), fill = n.getAttribute?.('fill'), cls = n.getAttribute?.('class');
      const tag = '<' + n.tagName.toLowerCase() + (id ? ' id="' + id + '"' : fill ? ' fill="' + fill + '"' : cls ? ' class="' + String(cls).slice(0, 40) + '"' : '') + '>';
      const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('').trim();
      if (own) out.set(path + ' text', { tag, key: 'text', v: own.slice(0, 120) });
      for (const a of n.attributes || []) out.set(path + ' @' + a.name, { tag, key: a.name, v: String(a.value).replace(/\s+/g, ' ').slice(0, 120) });
      if ('value' in n && /^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) out.set(path + ' .value', { tag, key: 'value', v: String(n.value).slice(0, 120) });
      [...n.children].forEach((c, i) => walk(c, path + '/' + i));
    };
    walk(el, '');
    return out;
  };
  const snapshotOf = mod => {
    const snap = new Map();
    for (const v of varsOf(mod)) {
      if (isStructural(v) || (!v._name && !v.pid)) continue;
      const key = v._name || v.pid;
      const val = v._value;
      snap.set(key, v._error != null ? { err: String(v._error?.message ?? v._error) }
        : val instanceof Element ? { el: fingerprint(val), node: val }
        : { s: summary(val, 300), v, x: val });
    }
    return snap;
  };
  const BAD = /NaN|undefined|\[object \w+\]/;
  const diffOf = (a, b) => {
    if (a.err || b.err) return a.err === b.err ? null : ['error: ' + (a.err || 'none') + ' → ' + (b.err || 'none')];
    // rc5-train 20260929-0620-m46: two theme css arrays share their first 300 chars; the switch read as NO VISIBLE EFFECT
    if (a.s !== undefined && a.s === b.s && a.x !== b.x && a.x && b.x && typeof a.x === 'object') {
      const full = x => { try { return JSON.stringify(x, (k, y) => typeof y === 'function' ? String(y) : y instanceof Element ? '<' + y.tagName.toLowerCase() + '>' : y); } catch (e) { return null; } };
      const A = full(a.x), B = full(b.x);
      if (A == null || B == null || A === B) return null;
      let i = 0;
      while (i < A.length && A[i] === B[i]) i++;
      const at = Math.max(0, i - 30);
      return ['(same start, differs at char ' + i + ') …' + oneLine(A.slice(at, i + 60)) + ' → …' + oneLine(B.slice(at, i + 60))];
    }
    if (a.s !== undefined || b.s !== undefined) return a.s === b.s ? null : [oneLine(a.s ?? '(element)').slice(0, 120) + ' → ' + oneLine(b.s ?? '(element)').slice(0, 120)];
    const lines = [];
    for (const [k, x] of b.el) { const y = a.el.get(k); if (!y) lines.push('+ ' + x.tag + ' ' + x.key + '=' + x.v); else if (y.v !== x.v) lines.push(x.tag + ' ' + x.key + ': ' + y.v.slice(0, 60) + ' → ' + x.v.slice(0, 60)); }
    for (const [k, y] of a.el) if (!b.el.has(k)) lines.push('- ' + y.tag + ' ' + y.key);
    return lines.length ? lines : null;
  };
  // The one box a user types into: the view itself, or its single text/number field (Inputs.range's number box).
  const typingBoxOf = el => {
    const ok = n => n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && /^(text|number|search|email|tel|url|)$/.test(n.getAttribute('type') || ''));
    if (ok(el)) return el;
    const all = [...(el.querySelectorAll?.('input, textarea') || [])].filter(ok);
    return all.length === 1 ? all[0] : null;
  };
  const controlsOf = mod => varsOf(mod).filter(v => /^viewof /.test(v._name || '') && v._value instanceof Element).map(v => ({
    v, name: v._name, label: oneLine(v._value.querySelector?.('label')?.textContent || v._value.getAttribute?.('aria-label') || '')
  }));
  // rc5-train 20260929-0620-m49: a Preview button inside a plain DOM cell (fileattachments.file_browser) was out of reach;
  // the sweep skipped the module's 3 viewofs and the completion gate counted that as the controls tried.
  const buttonsOf = mod => {
    const out = [];
    for (const v of varsOf(mod)) {
      if (/^viewof /.test(v._name || '') || !(v._value instanceof Element) || isStructural(v)) continue;
      for (const b of v._value.querySelectorAll('button, [role=button], input[type=button], input[type=submit]')) {
        const text = oneLine(b.textContent || b.value || b.getAttribute('aria-label') || b.getAttribute('title') || '').trim();
        if (text) out.push({ cell: v._name || v.pid, text, el: b });
      }
    }
    return out;
  };
  const listButtons = bs => { const g = new Map(); for (const b of bs) { const k = b.cell + ': ' + JSON.stringify(b.text); g.set(k, (g.get(k) || 0) + 1); } return [...g].map(([k, n]) => k + (n > 1 ? ' \u00d7' + n : '')).join(', '); };
  // A pointer event at viewport point (x, y) of el, sent to the element drawn there when it is el's
  const pointerAt = (el, x, y, type, buttons) => {
    const hit = typeof document !== 'undefined' && document.elementFromPoint(x, y);
    const at = hit && el.contains(hit) ? hit : el;
    const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    const P = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
    at.dispatchEvent(new P('pointer' + type, o));
    at.dispatchEvent(new MouseEvent('mouse' + type, o));
    return at;
  };
  const pointAt = (el, f) => { const r = el.getBoundingClientRect(); return [r.left + r.width * f[0], r.top + r.height * f[1]]; };
  const drag = async (el, from, to) => {
    const [x0, y0] = pointAt(el, from), [x1, y1] = pointAt(el, to);
    const at = pointerAt(el, x0, y0, 'down', 1);
    // moves go to the element the press landed on (as with pointer capture) and bubble to window listeners
    for (let i = 1; i <= 8; i++) {
      const x = x0 + (x1 - x0) * i / 8, y = y0 + (y1 - y0) * i / 8;
      const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true };
      at.dispatchEvent(new (typeof PointerEvent === 'function' ? PointerEvent : MouseEvent)('pointermove', o));
      at.dispatchEvent(new MouseEvent('mousemove', o));
      await new Promise(r => setTimeout(r, 16));
    }
    pointerAt(el, x1, y1, 'up', 0);
  };
  // "ArrowUp ArrowUp Enter", "a", "Shift+Tab", "Meta+k": keydown/keyup on the focused part of the control
  const pressKeys = async (el, keys) => {
    const t = el.matches('input, textarea, select, button, [tabindex], canvas') ? el : el.querySelector('input, textarea, select, button, [tabindex], canvas') || el;
    try { t.focus({ preventScroll: true }); } catch (e) {}
    for (const tok of String(keys).trim().split(/\s+/)) {
      const parts = tok.split('+'), last = parts.pop();
      const mods = { shiftKey: parts.includes('Shift'), ctrlKey: parts.includes('Ctrl') || parts.includes('Control'), altKey: parts.includes('Alt'), metaKey: parts.includes('Meta') || parts.includes('Cmd') };
      // rc5-train 20260929-0620-m56: Chromium sends key "L" for Meta+Shift+L and "l" for Meta+L; sending "l" with Shift
      // confirmed a handler (`e.key === 'l' && e.shiftKey`) that never fires for a user.
      const key = last === 'Space' ? ' ' : /^[a-z]$/i.test(last) ? (mods.shiftKey ? last.toUpperCase() : last.toLowerCase()) : last;
      const code = key.length === 1 ? (/[a-z]/i.test(key) ? 'Key' + key.toUpperCase() : /\d/.test(key) ? 'Digit' + key : key === ' ' ? 'Space' : '') : key;
      const o = { key, code, bubbles: true, cancelable: true, composed: true, ...mods };
      t.dispatchEvent(new KeyboardEvent('keydown', o));
      await new Promise(r => setTimeout(r, 16));
      t.dispatchEvent(new KeyboardEvent('keyup', o));
    }
  };
  const tryOne = async (mod, c, value, id, act = null) => {
    const el = c.v._value;
    const valueName = c.name.startsWith('viewof ') ? c.name.slice(7) : c.name;
    if (act) value = undefined;
    const button = value === undefined && !act ? (el.matches('button') ? el : el.querySelector('button')) : null;
    // A custom view (a pad, a canvas, an svg) has no input to type into: a user presses it (pairing 2026-09-28: a drum pad
    // whose value lagged one press behind, which only pressing it shows).
    const pad = value === undefined && !button && !act && !el.matches('input, select, textarea') && !el.querySelector('input, select, textarea') ? el : null;
    if (value === undefined && !button && !pad && !act) return { out: c.name + ' is not a button; pass `value`. Current value: ' + summary(el.value, 200), dead: false };
    const before = snapshotOf(mod);
    const promisesBefore = new Map(varsOf(mod).map(v => [v, v._promise]));
    const t0 = performance.now();
    const raw = el.value;
    const was = summary(raw, 200);
    await ui_settle();
    // rc5-train 20260928-0847-m26: a typed value goes into the box, not the view's .value setter. The setter
    // coerces ("" -> 0 in Inputs.number), so the tool reported "empty -> 0" where a user sees the old result.
    const box = !button && (typeof value === 'string' || typeof value === 'number') ? typingBoxOf(el) : null;
    // rc5-train 20260929-0620-m46: a select over a Map or objects has values that are not its labels; a user picks the
    // option they see. `value: "solarized-light"` went into the .value setter and set theme_assets to null.
    const sel = !button && !box && typeof value === 'string' ? (el.matches('select') ? el : el.querySelectorAll('select').length === 1 ? el.querySelector('select') : null) : null;
    const opt = sel && !sel.multiple ? [...sel.options].find(o => o.textContent.trim() === value.trim()) || [...sel.options].find(o => o.textContent.trim().toLowerCase() === value.trim().toLowerCase()) : null;
    if (sel && !opt && typeof raw !== 'string') return { out: 'No option ' + JSON.stringify(value) + ' in ' + c.name + '. Options: ' + [...sel.options].map(o => JSON.stringify(o.textContent.trim())).join(', ') + '. Nothing was changed.', dead: false, was: raw, failed: [] };
    if (button) await ui_set(button);
    else if (act && act.keys) await pressKeys(el, act.keys);
    else if (act && act.drag) await drag(el, act.drag.from || [0.25, 0.5], act.drag.to || [0.75, 0.5]);
    else if (pad) {
      const [x, y] = pointAt(pad, [0.5, 0.5]);
      const at = pointerAt(pad, x, y, 'down', 1);
      await new Promise(r => setTimeout(r, 30));
      pointerAt(pad, x, y, 'up', 0);
      at.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0 }));
    }
    else if (opt) { sel.selectedIndex = opt.index; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    else if (box) { box.value = String(value); box.dispatchEvent(new Event('input', { bubbles: true })); box.dispatchEvent(new Event('change', { bubbles: true })); }
    else await ui_set(el, value);
    await ui_settle();
    await new Promise(r => setTimeout(r, 50));
    await ui_settle();
    // rc5-train 20260929-0620-m46: settle() returns while an async cell recomputed by the change (a fetch) is pending; the
    // theme css landed ~700 ms later and a working Theme picker read as NO VISIBLE EFFECT. Cells already pending before are skipped.
    for (let k = 0; k < 3; k++) {
      const fresh = varsOf(mod).filter(v => v._promise && v._promise !== promisesBefore.get(v)).map(v => v._promise);
      if (!fresh.length) break;
      const late = await Promise.race([Promise.allSettled(fresh).then(() => false), new Promise(r => setTimeout(() => r(true), 3000))]);
      await ui_settle();
      if (late) break;
    }
    const after = snapshotOf(mod);
    // rc5-train 20260928-0847-m40: a cell that threw after the change showed as "→ undefined"; read its promise
    for (const b of after.values()) if (b.v && b.v._value === undefined) {
      const e = await Promise.race([Promise.resolve(b.v._promise).then(() => null, e => e ?? 'rejected'), new Promise(r => setTimeout(() => r(null), 50))]);
      if (e) { b.err = e instanceof Error ? e.name + ': ' + e.message : String(e); delete b.s; }
    }
    const changed = [], bad = [], failed = [];
    for (const [k, b] of after) {
      if (k === c.name) continue;
      const a = before.get(k);
      if (!a) { changed.push(k + ': (new)'); continue; }
      const d = diffOf(a, b);
      if (!d) continue;
      changed.push(k + (b.node ? ' (rendered ' + b.node.tagName.toLowerCase() + ')' : '') + ':\n    ' + d.slice(0, 12).join('\n    ') + (d.length > 12 ? '\n    …(+' + (d.length - 12) + ' more)' : ''));
      if (d.some(l => BAD.test(l.split('→').pop()))) bad.push(k);
      if (b.err && !a.err) failed.push(k + ' throws ' + b.err.slice(0, 120));
      else if (!b.err && d.some(l => BAD.test(l.split('→').pop()))) failed.push(k + ' shows ' + (oneLine(b.s ?? '').match(BAD)?.[0] || 'NaN/undefined'));
    }
    const shown = box ? box.value : null;
    const refused = box && String(value) !== String(raw) && summary(el.value, 200) === was;
    const dead = !refused && !changed.some(l => !l.startsWith(valueName + ':'));
    let out = (box ? 'Typed ' + JSON.stringify(String(value)) + ' into ' : 'Set ') + c.name + (c.label ? ' ("' + c.label + '")' : '') + (act && act.keys ? ' by pressing keys ' + JSON.stringify(act.keys) : act && act.drag ? ' by dragging from ' + JSON.stringify(act.drag.from || [0.25, 0.5]) + ' to ' + JSON.stringify(act.drag.to || [0.75, 0.5]) + ' (fractions of its box)' : button ? ' by clicking' : opt ? ' by picking the option ' + JSON.stringify(opt.textContent.trim()) : pad ? ' by pressing it (pointer down, up, click at its centre)' : box ? '' : ' to ' + JSON.stringify(value)) + (c.name.startsWith('viewof ') ? ' (was ' + was + ')' : '') + '.\n';
    if (box && shown !== String(value)) out += 'The box shows ' + JSON.stringify(shown) + ' (a ' + (box.type || 'text') + ' box cannot hold ' + JSON.stringify(String(value)) + ').\n';
    if (refused) out += '⚠ NOT ACCEPTED: the box shows ' + JSON.stringify(shown) + ' but ' + valueName + ' stayed ' + was + ', so every output still shows the previous result and nothing tells the user their input was rejected. If this input is invalid, show a message that names the problem; if it is valid, the control is refusing it (e.g. outside its [min, max] extent).\n';
    out += changed.length ? 'Changed:\n  ' + changed.join('\n  ') : 'Nothing changed, not even ' + valueName + '.';
    if (dead) out += '\n⚠ NO VISIBLE EFFECT: no cell other than ' + valueName + ' changed, so a user using this control sees nothing happen. Look for where ' + valueName + ' should be used: a cell that lists "viewof ' + valueName + '" (the element) where it needs "' + valueName + '", or an output that interpolates a different cell.';
    if (bad.length) out += '\n⚠ NaN/undefined/[object …] appeared in: ' + bad.join(', ') + '.';
    if ((pad || act) && summary(el.value, 200) !== was && !changed.some(l => l.startsWith(valueName + ':')))
      out += '\n⚠ the element\'s .value is now ' + summary(el.value, 80) + ' but ' + valueName + ' still reads ' + was + ': the runtime reads .value when the `input` event fires, so this view dispatched it before setting .value and every press shows the previous one. Set el.value first, then dispatch.';
    const logged = id ? uncaughtLog.since(id, t0) : '';
    if (logged) out += '\n' + logged + '.';
    return { out, dead, was: raw, failed };
  };
  // A value a user might pick that differs from the current one; undefined means "click it".
  const probeValue = el => {
    const input = el.matches('input, select, textarea') ? el : el.querySelector('input, select, textarea');
    // no input: a button is clicked, a custom view pressed (tryOne)
    if (!input) return undefined;
    if (input.type === 'range' || input.type === 'number') {
      const lo = +(input.min || 0), hi = +(input.max || 100), cur = +el.value;
      const step = +(input.step) || 0;
      let x = cur < (lo + hi) / 2 ? lo + (hi - lo) * 0.75 : lo + (hi - lo) * 0.25;
      if (step) x = lo + Math.round((x - lo) / step) * step;
      return x;
    }
    if (input.type === 'checkbox') return Array.isArray(el.value) ? (el.value.length ? [] : null) : !el.value;
    if (input.tagName === 'SELECT') { const o = [...input.options].find(o => !o.selected); return o && !input.multiple ? o.textContent.trim() : null; }
    if (typeof el.value === 'string') return el.value + ' test';
    return null;
  };
  // rc5-train 20260928-0847-m40: a cell that throws only at a slider's max (an empty filter) or at one select
  // option computed at every value the sweep tried (25%/75%, one option); the sweep now also tries these.
  const edgeValues = (el, tried) => {
    const input = el.matches('input, select, textarea') ? el : el.querySelector('input, select, textarea');
    if (!input) return [];
    let xs = [];
    if (input.type === 'range' || input.type === 'number') {
      if (input.min === '' || input.max === '') return [];
      xs = [+input.min, +input.max];
    } else if (input.tagName === 'SELECT' && !input.multiple) xs = [...input.options].filter(o => !o.selected).map(o => o.textContent.trim()).slice(0, 8);
    return xs.filter(x => Number.isFinite(x) || typeof x === 'string').filter(x => x !== tried && String(x) !== String(el.value));
  };
  return {
    resolveModule,
    varsOf,
    isStructural,
    label,
    oneLine,
    watchKey,
    canvasNote,
    nudge,
    readVar,
    summary,
    AsyncFunction,
    GLOBALS,
    esc,
    EXTRAS,
    evalInModule,
    fingerprint,
    snapshotOf,
    BAD,
    diffOf,
    typingBoxOf,
    controlsOf,
    buttonsOf,
    listButtons,
    pointerAt,
    pointAt,
    drag,
    pressKeys,
    tryOne,
    probeValue,
    edgeValues
  };
};
const _rc5st_tool_inspect_value = function _tool_inspect_value(valueLib,defineTool,srcContext)
{
  const {resolveModule, varsOf, readVar, summary} = valueLib;
  const inspect_value = defineTool({
    id: 'inspect_value',
    description: 'Inspect the LIVE computed value of a cell in the running notebook (NOT its source). Returns a readable ' + 'summary of what the cell currently evaluates to, or its runtime error if it is failing. Identify the ' + 'cell by `pid` (the _pid in the source, e.g. "_1noor04" \u2014 works for ANY cell, including anonymous ones) ' + 'or by `name`. Note a `viewof x` cell has two variables: name "viewof x" (the input element) and "x" ' + '(its value); `mutable y` exposes "y". Read source with read_file; read values with this.',
    parameters: {
      type: 'object',
      properties: {
        module: {
          type: 'string',
          description: 'Module id, e.g. "@user/stats" or "@tomlarkworthy/exporter-3".'
        },
        pid: {
          type: 'string',
          description: 'The cell pid (the _pid in the source). Preferred; required for anonymous cells.'
        },
        name: {
          type: 'string',
          description: 'A variable name (e.g. "total", "viewof knob", "x"). Use when the cell has one.'
        }
      },
      required: ['module'],
      additionalProperties: false
    },
    execute: async ({module, pid, name}) => {
      const mod = resolveModule(module);
      if (!mod)
        return {
          title: 'inspect_value',
          output: 'Module not found: ' + module + ' (try list_values or glob /src/**/*.js).'
        };
      if (!pid && !name)
        return {
          title: 'inspect_value',
          output: 'Give a pid or a name. Run list_values ' + module + ' to see the cells.'
        };
      const vs = varsOf(mod);
      const v = pid ? vs.find(x => x.pid === pid) : vs.find(x => x._name === name);
      if (!v)
        return {
          title: 'inspect_value',
          output: (pid ? 'No cell with pid ' + pid : 'No variable named ' + name) + ' in ' + module + '. Run list_values ' + module + '.'
        };
      const r = await readVar(mod, v);
      const tag = module + ':' + (name || pid);
      if (r.error) {
        let extra = '';
        try {
          extra = srcContext.diffOf(r.errObj) + srcContext.sourcesFor(module, [{
            name: v._name,
            pid: v.pid,
            variable: v
          }]);
        } catch (e) {
        }
        return {
          title: 'inspect ' + tag,
          output: '\u26A0 runtime error: ' + r.error + extra,
          metadata: { error: true }
        };
      }
      return {
        title: 'inspect ' + tag,
        output: summary(r.value, 4000)
      };
    }
  });
  return inspect_value;
};
const _rc5st_tool_list_values = function _tool_list_values(valueLib,defineTool)
{
  const {resolveModule, varsOf, isStructural, label, readVar, summary} = valueLib;
  const list_values = defineTool({
    id: 'list_values',
    description: 'List EVERY cell in a module \u2014 including anonymous (unnamed) cells \u2014 with its pid, name (if any) and a ' + 'one-line summary of its LIVE value (or runtime error). Use to survey a module, then drill in with ' + 'inspect_value by pid.',
    parameters: {
      type: 'object',
      properties: {
        module: {
          type: 'string',
          description: 'Module id to survey.'
        }
      },
      required: ['module'],
      additionalProperties: false
    },
    execute: async ({module}) => {
      const mod = resolveModule(module);
      if (!mod)
        return {
          title: 'list_values',
          output: 'Module not found: ' + module
        };
      const vars = varsOf(mod).filter(v => !isStructural(v));
      if (!vars.length)
        return {
          title: 'list_values ' + module,
          output: '(no cells)'
        };
      const shown = vars.slice(0, 40);
      const lines = await Promise.all(shown.map(async v => {
        const r = await readVar(mod, v);
        const s = r.error ? '\u26A0 ' + r.error : summary(r.value, 120);
        return label(v) + ' = ' + String(s).replace(/\s+/g, ' ').trim().slice(0, 120);
      }));
      if (vars.length > 40)
        lines.push('\u2026 ' + (vars.length - 40) + ' more');
      return {
        title: 'list_values ' + module + ' (' + vars.length + ')',
        output: lines.join('\n')
      };
    }
  });
  return list_values;
};
const _rc5st_tool_eval_js = function _tool_eval_js(valueLib,defineTool,srcContext)
{
  const {resolveModule, varsOf, readVar, summary, evalInModule} = valueLib;
  const eval_js = defineTool({
    id: 'eval_js',
    description: 'Run a snippet of native JavaScript in the browser, scoped to a module. The module\'s builtins ' + '(md, html, Inputs, Plot, d3, Generators, and crucially FileAttachment) and its named cells are in ' + 'scope by name, and so are `localDisk` (the mounted /local-disk folder: readText/readBytes/read/write) without any import; 60 s budget per call;  \u2014 a `viewof x` cell\'s live element is in scope as `viewof_x`, so you can DRIVE a ' + 'control without editing it: `viewof_x.value = 30; viewof_x.dispatchEvent(new Event("input"))` (cells downstream still hold their OLD values inside the same snippet; to check what a control changes, use try_control). ' + 'Page globals (window, document, DecompressionStream, \u2026) are available too. A bare ' + 'expression is returned automatically; multi-statement code needs an explicit `return`; top-level await ' + 'works. Use this for computed transforms \u2014 above all, to DECODE a bundled file attachment: ' + 'scope to the module that owns it and do `new Response((await FileAttachment("name.gz").stream())' + '.pipeThrough(new DecompressionStream("gzip"))).text()`. An attachment at /content/@user/mod/name belongs ' + 'to module "@user/mod" with FileAttachment name "name". Also good for computing over live cell values.',
    parameters: {
      type: 'object',
      properties: {
        module: {
          type: 'string',
          description: 'Module id to scope to, e.g. "@user/my-notebook". Sets which FileAttachment/cells are in scope.'
        },
        code: {
          type: 'string',
          description: 'JavaScript. Bare expression is auto-returned; multi-statement needs `return`; await allowed.'
        }
      },
      required: [
        'module',
        'code'
      ],
      additionalProperties: false
    },
    execute: async ({module, code}) => {
      const mod = resolveModule(module);
      if (!mod)
        return {
          title: 'eval_js',
          output: 'Module not found: ' + module + ' (try glob /src/**/*.js).'
        };
      const r = await evalInModule(mod, code);
      // live session 2026-09-29: the agent copied the description's old example and ran 7/7 snippets inside the engine
      const hostNote = /^@tomlarkworthy\/robocoop-5/.test(module) ? '\n(note: this ran inside ' + module + ', part of robocoop-5 itself, not the user\'s notebook. The notebook\'s own modules are listed by glob /src/**/*.js.)' : '';
      if (r.error) {
        let extra = '';
        try {
          let errObj = r.errObj;
          let cells = srcContext.blamedCells(varsOf(mod), code, errObj);
          if (!cells.length) {
            // A dependent gets the runtime's wrapper, not the cell's own error, so re-read the
            // cells the snippet named: the one that rejects is the culprit, with the real error.
            const cands = srcContext.referencedCells(varsOf(mod), code).filter(v => v._value === undefined).slice(0, 3);
            for (const v of cands) {
              const rr = await readVar(mod, v);
              if (!rr.error)
                continue;
              errObj = rr.errObj || errObj;
              cells = [{
                name: v._name,
                pid: v.pid,
                variable: v
              }];
              break;
            }
          }
          extra = srcContext.diffOf(errObj) + srcContext.sourcesFor(module, cells);
        } catch (e) {
        }
        if (/Identifier '[^']+' has already been declared/.test(r.error))
          extra += ' \u2014 that name is already in scope (a builtin or a cell of ' + module + '); use another name.';
        return {
          title: 'eval_js ' + module,
          output: '\u26A0 ' + r.error + extra + hostNote,
          metadata: { error: true }
        };
      }
      // multi-statement code without `return` evaluates to undefined; say so rather than report a bare undefined
      const noReturn = r.value === undefined && r.statements && !/\breturn\b/.test(code);
      return {
        title: 'eval_js ' + module,
        output: (noReturn ? 'undefined \u2014 the code has several statements and no `return`, so nothing was returned. Add `return <value>`.' : summary(r.value, 6000)) + (r.stale ? '\n\u26A0 a cell this snippet reads (' + r.stale.join(', ') + ') changed while it ran; the snippet ran once and saw the values from when it started. Read them again in a new eval_js; an element the cell re-created is a new node (look it up again).' : '') + hostNote
      };
    }
  });
  return eval_js;
};
const _rc5st_tool_watch_variable = function _tool_watch_variable(valueLib,observe,defineTool,rc5_watchBus,srcContext)
{
  const {resolveModule, varsOf, oneLine, watchKey, nudge, readVar, summary} = valueLib;
  const watch_variable = defineTool({
    id: 'watch_variable',
    description: 'Watch a cell\'s LIVE value. After this, whenever the cell recomputes to a NEW value, the change is ' + 'streamed to you automatically on your next step \u2014 you do not call inspect_value again. Identify the cell ' + 'by `pid` (works for any cell, incl. anonymous) or `name`. Returns the current value now; later changes ' + 'arrive as "Watch updates". Especially useful after an edit, to see downstream reactive cells update. ' + 'Use unwatch_variable to stop.',
    parameters: {
      type: 'object',
      properties: {
        module: {
          type: 'string',
          description: 'Module id, e.g. "@user/stats".'
        },
        pid: {
          type: 'string',
          description: 'The cell pid (preferred; required for anonymous cells).'
        },
        name: {
          type: 'string',
          description: 'A variable name (when the cell has one).'
        }
      },
      required: ['module'],
      additionalProperties: false
    },
    execute: async ({module, pid, name}, ctx) => {
      const bus = ctx?.watchBus ?? rc5_watchBus;
      const mod = resolveModule(module);
      if (!mod)
        return {
          title: 'watch_variable',
          output: 'Module not found: ' + module
        };
      if (!pid && !name)
        return {
          title: 'watch_variable',
          output: 'Give a pid or a name (see list_values ' + module + ').'
        };
      const v = varsOf(mod).find(x => pid ? x.pid === pid : x._name === name);
      if (!v)
        return {
          title: 'watch_variable',
          output: (pid ? 'No cell with pid ' + pid : 'No variable named ' + name) + ' in ' + module + '.'
        };
      const id = watchKey(module, pid, name);
      const tag = module + ':' + (name || pid);
      if (bus.has(id))
        return {
          title: 'watch_variable',
          output: 'Already watching ' + tag + '.'
        };
      const base = await readVar(mod, v);
      let baseDiff = '';
      try {
        baseDiff = base.error ? srcContext.diffOf(base.errObj) : '';
      } catch (e) {
      }
      const baseText = base.error ? '\u26A0 ' + base.error + baseDiff : oneLine(summary(base.value, 400));
      let stop;
      const inv = new Promise(r => {
        stop = r;
      });
      try {
        observe(v, {
          fulfilled: val => bus.record(id, oneLine(summary(val, 400)), val),
          rejected: err => bus.record(id, '\u26A0 ' + (err && err.message || String(err)) + srcContext.diffOf(err)),
          pending: () => {
          }
        }, { invalidation: inv });
        nudge(mod);
      } catch (e) {
        return {
          title: 'watch_variable',
          output: 'Could not observe ' + tag + ': ' + (e && e.message || e)
        };
      }
      bus.register(id, tag, stop, baseText);
      return {
        title: 'watch ' + tag,
        output: 'Watching ' + tag + ' \u2014 current value: ' + baseText + '. Changes will stream to you automatically; unwatch_variable to stop.'
      };
    }
  });
  return watch_variable;
};
const _rc5st_tool_unwatch_variable = function _tool_unwatch_variable(valueLib,defineTool,rc5_watchBus)
{
  const {watchKey} = valueLib;
  const unwatch_variable = defineTool({
    id: 'unwatch_variable',
    description: 'Stop watching a cell previously passed to watch_variable (same module + pid/name).',
    parameters: {
      type: 'object',
      properties: {
        module: {
          type: 'string',
          description: 'Module id.'
        },
        pid: {
          type: 'string',
          description: 'The cell pid used when watching.'
        },
        name: {
          type: 'string',
          description: 'The variable name used when watching.'
        }
      },
      required: ['module'],
      additionalProperties: false
    },
    execute: async ({module, pid, name}, ctx) => {
      const tag = module + ':' + (name || pid);
      return {
        title: 'unwatch_variable',
        output: (ctx?.watchBus ?? rc5_watchBus).remove(watchKey(module, pid, name)) ? 'Stopped watching ' + tag + '.' : 'Not watching ' + tag + '.'
      };
    }
  });
  return unwatch_variable;
};
const _rc5st_tool_try_control = function _tool_try_control(valueLib,defineTool,ui_set,ui_settle)
{
  const {resolveModule, summary, controlsOf, buttonsOf, listButtons, drag, tryOne, probeValue, edgeValues} = valueLib;
  const try_control = defineTool({
    id: 'try_control',
    description: 'Use a module\'s controls (`viewof` cells: slider, text box, select, checkbox, button, or a custom pad/canvas/svg view, which is pressed with the pointer) the way a user ' + 'would, wait until the notebook has finished reacting, and report every cell and every rendered element ' + 'attribute/text that changed. Omit `control` to try EVERY control once (each is put back afterwards), plus each slider\'s min and max and each select option, flagging a cell that throws or shows NaN at any of them: do this ' + 'first when asked whether a notebook works or what is wrong with it. A control whose change reaches no other cell is flagged; a change can ' + 'still be the wrong one, so compare each with what the control\'s label promises. Values read in the same eval_js ' + 'snippet that dispatched an event are stale; this tool reads after the runtime settles. With `control`, omit ' + '`value` to click a button or press a custom view; pass `keys` to press keys on it or `drag` to drag across it. A select\'s option is picked by its label (`value: "Large"`), whatever value it stands for. A string or number `value` is typed into the box as a user would (try "", "-1" or "abc" to see how bad input is handled); a value the control refuses is flagged. A value you set is put back afterwards, so the user finds the notebook as they left it; a button\'s effect stays.',
    parameters: {
      type: 'object',
      required: ['module'],
      properties: {
        module: { type: 'string', description: 'Module id, e.g. "@user/stats".' },
        control: { type: 'string', description: 'The viewof cell ("viewof rate" or "rate") or the text of its label ("Rate"). Omit to try every control.' },
        value: { description: 'The new value (number, string, boolean, array for a multi-select). Omit to click a button, or to press a custom control (a pad, canvas or svg with no input) with the pointer.' },
        keys: { type: 'string', description: 'Press keys on the control instead of setting a value, space-separated: "ArrowUp ArrowUp Enter", "a", "Space", "Shift+Tab", "Meta+k". keydown/keyup go to its focusable part and bubble to document/window listeners. A letter is sent as Chromium sends it: "Meta+Shift+l" arrives as key "L", code "KeyL".' },
        drag: { type: 'object', description: 'Drag across the control with the pointer instead: {from: [x, y], to: [x, y]} as fractions of its box (0..1), e.g. {from: [0.1, 0.5], to: [0.9, 0.5]}. Pointer down, 8 moves, up.', properties: { from: { type: 'array', items: { type: 'number' } }, to: { type: 'array', items: { type: 'number' } } } }
      },
      additionalProperties: false
    },
    execute: async ({ module, control, value, keys, drag }, ctx) => {
      const mod = resolveModule(module);
      if (!mod) return { title: 'try_control', output: 'Module not found: ' + module };
      const untried = ctx?.sessionState?.untried;
      // the module counts as tried only once a control was actually used, not when every one was skipped
      const markTried = () => { if (untried) for (const k of [...untried.keys()]) if (resolveModule(k) === mod) untried.delete(k); };
      const all = controlsOf(mod);
      const bs = buttonsOf(mod);
      const unclicked = bs.length ? '\nButtons in rendered cells (not viewof controls, so the sweep does not click them; a click is not put back): ' + listButtons(bs) + '. Click one with `control` set to its text, e.g. ' + JSON.stringify(bs[0].text) + '.' : '';
      const list = () => all.map(x => x.name + (x.label ? ' ("' + x.label + '")' : '')).join(', ') || '(none)';
      if ((keys || drag) && (control == null || control === '')) return { title: 'try_control', output: 'keys and drag need `control`: which control to press keys on or drag across. Controls: ' + list() };
      if (control == null || control === '') {
        if (!all.length) return { title: 'try_control', output: module + ' has no viewof controls.' + unclicked };
        const parts = [], dead = [];
        let tried = 0;
        for (const c of all) {
          const v = probeValue(c.v._value);
          if (v === null) { parts.push(c.name + ': skipped (no value to pick automatically; call with control and value)'); continue; }
          const r = await tryOne(mod, c, v, module);
          tried++;
          let part = r.out.length > 1500 ? r.out.slice(0, 1500) + ' …' : r.out;
          if (r.dead) dead.push(c.label || c.name);
          if (v !== undefined) { try { await ui_set(c.v._value, r.was); await ui_settle(); } catch (e) {} }
          if (v !== undefined) {
            const edges = edgeValues(c.v._value, v), broke = [];
            for (const x of edges) {
              const e = await tryOne(mod, c, x, module);
              try { await ui_set(c.v._value, e.was); await ui_settle(); } catch (err) {}
              if (e.failed.length) broke.push('at ' + JSON.stringify(x) + ': ' + e.failed.join('; '));
            }
            if (edges.length) part += broke.length ? '\n⚠ FAILS AT SOME SETTINGS (' + c.name + '):\n  ' + broke.join('\n  ') : '\nAlso tried ' + edges.map(x => JSON.stringify(x)).join(', ') + ': nothing threw or showed NaN.';
          }
          parts.push(part);
        }
        if (tried) markTried();
        const head = tried === all.length ? 'Tried ' + all.length + ' controls (each put back afterwards).'
          : tried ? 'Tried ' + tried + ' of ' + all.length + ' controls (each put back afterwards); the rest were skipped.'
          : '\u26a0 NOTHING WAS TRIED: all ' + all.length + ' controls were skipped, so this module\'s controls are still untested.';
        return { title: 'try_control ' + module, output: head + unclicked + (dead.length ? ' ⚠ NO VISIBLE EFFECT: ' + dead.join(', ') + '.' : '') + '\n\n' + parts.join('\n\n') };
      }
      const want = String(control).trim().replace(/^viewof\s+/, '');
      const c = all.find(x => x.name === 'viewof ' + want) || all.find(x => x.label && x.label.toLowerCase() === want.toLowerCase()) || all.find(x => x.label && x.label.toLowerCase().includes(want.toLowerCase()));
      const act = keys ? { keys } : drag ? { drag } : null;
      if (!c) {
        const w = want.toLowerCase(), exact = bs.filter(b => b.text.toLowerCase() === w);
        const hit = exact.length ? exact : bs.filter(b => b.text.toLowerCase().includes(w));
        if (hit.length && value === undefined) {
          const b = hit[0];
          const r = await tryOne(mod, { v: { _value: b.el }, name: 'the ' + JSON.stringify(b.text) + ' button in ' + b.cell, label: '' }, undefined, module, act);
          markTried();
          return { title: 'try_control ' + module, output: r.out + (hit.length > 1 ? '\n(Used the first of ' + hit.length + ' matching buttons: ' + listButtons(hit) + '.)' : '') };
        }
        return { title: 'try_control', output: 'No control "' + control + '" in ' + module + '. Controls: ' + list() + (hit.length ? '\nA button matches, but a button takes no `value`: omit it to click.' : unclicked) };
      }
      const r = await tryOne(mod, c, value, module, act);
      markTried();
      // rc5-train 20260928-0847-m7: a test term left in a search box kept the user's list filtered, unmentioned (2 of 2 runs)
      if (value !== undefined) { try { await ui_set(c.v._value, r.was); await ui_settle(); } catch (e) {} }
      return { title: 'try_control ' + module, output: r.out + (value !== undefined ? '\n(' + c.name + ' put back to ' + summary(r.was, 80) + ' afterwards.)' : '') };
    }
  });
  return try_control;
};
const _ual70b = function _valueTools(tool_inspect_value,tool_list_values,tool_eval_js,tool_try_control,tool_watch_variable,tool_unwatch_variable){return(
[tool_inspect_value, tool_list_values, tool_eval_js, tool_try_control, tool_watch_variable, tool_unwatch_variable]
)};
const _rc5newTrigger = function _newTriggerMatch(){return(
(re, before, after) => {
  // The lines of the first match of re in `after` that `before` does not already hold (lines compared
  // trimmed), or null. A match whose construct `before` lacks entirely always counts (rc5-train m28).
  const one = new RegExp(re.source, re.flags.replace('g', ''));
  if (!one.test(after)) return null;
  const norm = s => '\n' + s.split('\n').map(l => l.trim()).join('\n') + '\n';
  const had = before == null || !one.test(before) ? null : norm(before);
  const g = new RegExp(re.source, re.flags.replace('g', '') + 'g');
  for (let m; (m = g.exec(after)); ) {
    if (m[0] === '') g.lastIndex++;
    const s = after.lastIndexOf('\n', m.index - 1) + 1;
    let e = after.indexOf('\n', m.index + m[0].length);
    if (e < 0) e = after.length;
    const span = after.slice(s, Math.max(e, s));
    if (had == null || !had.includes(norm(span))) return span;
  }
  return null;
}
)};
const _rc5punct = function _punctuationMatch(){return(
(text, needle) => {
  // Where needle occurs in text when curly quotes, dashes and no-break spaces read as their ASCII forms.
  // Each fold is one char to one char, so an index in the folded text is an index in the original.
  const fold = s => s.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"')
    .replace(/[‐-―−]/g, '-').replace(/[   ]/g, ' ');
  const t = fold(text), n = fold(needle), at = [];
  if (n) for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) at.push(i);
  const name = c => JSON.stringify(c) + ' (U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + ')';
  const diffs = at.length ? [...new Set([...needle].map((c, k) => text[at[0] + k] !== c ? 'the file has ' + name(text[at[0] + k]) + ' where you wrote ' + name(c) : null).filter(Boolean))] : [];
  return { at, diffs };
}
)};
const _rc5st_doc_fileTools = function _doc_fileTools(md){return(
md`## Tools on files

Eight cells: \`tool_read_file\`, \`tool_write_file\`, \`tool_edit_file\`, \`tool_glob\`, \`tool_grep\`, \`tool_view_image\`, \`tool_attach_file\`, \`tool_request_files\`. A module is a file under \`/src\`; writing one applies it to the live runtime through \`applyLib\`. \`fileLib\` holds what they share, including two refusals that judge text the tool has to compute first and so are not \`beforeTool\` rules: \`wikiGate\` (a write that matches a wiki page the agent has not read) and \`noteWrite\` (the bookkeeping the \`turnEnd\` rules read). \`tool_request_files\` uses \`tool_write_file\`.`
)};
const _rc5st_fileLib = function _fileLib(pathLib,applyLib,rc5_store,cellHelpers,wiki_triggers,newTriggerMatch)
{
  const {listPathsAsync, readPath, globToRe, isDisk} = pathLib;
  const {applyModuleSrc} = applyLib;
  // the cells a read showed the agent: a write may drop those, not ones added since (applyModuleSrc)
  const markSeen = path => {
    const m = /^\/(?:notebook|src)\/(.+)\.js$/.exec(path);
    const live = m && pathLib.liveDefs(m[1]);
    if (live)
      rc5_store.seen.set(m[1], new Set(live.keys()));
  };
  const MODULE_PATH = /^\/(?:notebook|src)\/(.+)\.js$/;
  // A wiki doc's write-triggers name constructs it documents; a module write using one is refused until
  // the session has read that doc. The state is per session (ctx.sessionState); without it, no gate.
  const WIKI = '/content/@tomlarkworthy/markdown-wiki/';
  // `before` is text already in the modules: only text the write adds is tested, so rewriting or moving code
  // that was already there (a translation, a reorder, a cell moved to another module) is not refused (rc5-train m28).
  const wikiGate = (text, ctx, before = null) => {
    const st = ctx?.sessionState;
    if (!st) return null;
    const read = st.wikiRead ??= new Set();
    const due = [];
    for (const d of wiki_triggers || []) {
      if (read.has(d.path)) continue;
      for (const p of d.patterns) {
        const hit = newTriggerMatch(p, before, text);
        if (hit != null) { due.push([d.path, hit.trim()]); break; }
      }
    }
    if (!due.length) return null;
    (st.wikiRefusals ??= []).push(...due.map(d => d[0]));
    return 'REFUSED, nothing was written: this source uses constructs documented in ' + due.map(([p, hit]) => p + ' (`' + (hit.length > 100 ? hit.slice(0, 100) + '\u2026' : hit) + '`)').join(', ') +
      ', which you have not read in this session. read_file it, then write again, changed to follow what it says.';
  };
  // A module write that did not land (refused, not applied, failed to compile) stays listed until a later
  // write to the same path lands; the engine's completion guard reads the list (run 20260928-0847-w9).
  // other modules count only when they are the user's: a line copied from a library module read as a template still gates
  const heldText = (id, current) => [current ?? '', ...[...rc5_store.srcFns].filter(([k, f]) => k !== id && !/^@tomlarkworthy\//.test(k) && typeof f?.src === 'string').map(([, f]) => f.src)].join('\n');
  // rc5-train 20260929-0620-m60: a whole-file rewrite retypes the file's ’ “ ” — as ASCII. Text the rewrite did not
  // change keeps the file's characters (as edit_file does); an ASCII char counts as unchanged only inside a run of 3 aligned chars.
  const keepTypography = (old, neu) => {
    const fold = c => c.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"').replace(/[‐-―−]/g, '-').replace(/[   ]/g, ' ');
    if (old == null || old === neu || fold(old) === old) return { text: neu, n: 0 };
    let n = 0;
    const lcs = (a, b, eq) => {
      if ((a.length + 1) * (b.length + 1) > 4e6) return null;
      const W = b.length + 1, L = new Uint32Array((a.length + 1) * W), pairs = [];
      for (let i = a.length - 1; i >= 0; i--)
        for (let j = b.length - 1; j >= 0; j--)
          L[i * W + j] = eq(a[i], b[j]) ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
      let i = 0, j = 0;
      while (i < a.length && j < b.length) {
        if (eq(a[i], b[j])) { pairs.push([i, j]); i++; j++; }
        else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++;
        else j++;
      }
      return pairs;
    };
    const take = (o, c) => c !== o && c === fold(o) ? (n++, o) : c;
    const hunk = (a, b) => {
      const fa = fold(a).split(''), fb = fold(b).split(''), out = b.split('');
      const pairs = lcs(fa, fb, (x, y) => x === y);
      if (!pairs) return b;
      const at = new Map(pairs.map(([i, j]) => [j, i]));
      for (const [i, j] of pairs) {
        const ok = k => k < 0 || k >= b.length || at.get(k) === i + (k - j);
        if (ok(j - 1) && ok(j + 1)) out[j] = take(a[i], b[j]);
      }
      return out.join('');
    };
    const la = old.split('\n'), lb = neu.split('\n'), fa = la.map(fold), fb = lb.map(fold);
    const pairs = lcs(fa, fb, (x, y) => x === y);
    if (!pairs) return { text: neu, n: 0 };
    const res = [];
    let i = 0, j = 0;
    for (const [pi, pj] of [...pairs, [la.length, lb.length]]) {
      if (pj > j) res.push(...(pi > i ? hunk(la.slice(i, pi).join('\n'), lb.slice(j, pj).join('\n')).split('\n') : lb.slice(j, pj)));
      if (pi < la.length) res.push(lb[pj].split('').map((c, k) => take(la[pi][k], c)).join(''));
      i = pi + 1; j = pj + 1;
    }
    return { text: res.join('\n'), n };
  };
  const typoNote = n => n ? ' \xB7 kept the file\'s typographic punctuation (’ “ ” —) in ' + n + ' place' + (n === 1 ? '' : 's') + ' you retyped as ASCII in text you did not change; text you added is as you wrote it. To change them on purpose, edit_file with the file\'s exact characters in old_string.' : '';
  const noteWrite = (ctx, path, output) => {
    const st = ctx?.sessionState;
    if (!st) return output;
    const u = st.unwritten ??= new Map();
    const miss = /^REFUSED|not applied|FAILED TO COMPILE/.exec(output);
    if (miss) u.set(path, miss[0]); else u.delete(path);
    // rc5-train 20260929-0620-m69: a landed write of a module with controls is untried until try_control uses it;
    // the engine's completion guard reads the list (m52, m55: summaries said what the sliders do, none was moved)
    const m = !miss && /^\/src\/(.+)\.js$/.exec(path), mod = m && cellHelpers.resolveModule(m[1]);
    const names = mod ? cellHelpers.varsOf(mod).map(v => v._name).filter(n => /^viewof /.test(n || '')) : [];
    const t = st.untried ??= new Map();
    if (names.length) t.set(m[1], names); else if (m) t.delete(m[1]);
    return output;
  };
  // an empty search of /src or /content for a name: a published notebook is not there until imported
  const notEmbeddedHint = (pattern) => {
    const m = /@[\w-]+\/[\w.-]+/.exec(String(pattern));
    const id = m ? m[0].replace(/\.js$/, '').replace(/[*.]+$/, '') : '@user/name';
    return '\n/src and /content hold only the modules this page embeds. A notebook published on observablehq.com is not here until imported: write its two import lines ' + '(main.define("module ' + id + '", …import("/' + id + '.js?v=4")…) and a v.import binding per name; see /content/@tomlarkworthy/markdown-wiki/writing-cells-in-module-source.md "import") ' + 'and it is fetched when the write applies. /content/@tomlarkworthy/markdown-wiki/important-modules.md lists published modules (spreadsheet, editable document, slides, drawing, diagrams, saved state, file downloads) with their import lines. ' + 'To read another notebook\'s API first: fetch https://api.observablehq.com/' + id + '.js?v=4. Searching further will not find it.';
  };
  // A search that finds nothing for a misspelled name ends the hunt (live session 2026-09-29: the agent searched a
  // misspelling of annotate, then guessed api.observablehq.com URLs for 5 users; the page's own sources name it).
  // Offer the names the page knows that are close: module ids and file paths, plus every @ns/name the searched
  // files mention, matched on the last path segment by substring, a shared 4-letter prefix, or edit distance.
  const editDistance = (a, b) => {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0];
      d[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const t = d[j];
        d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = t;
      }
    }
    return d[b.length];
  };
  const searchTerm = pattern => String(pattern).split('/').filter(Boolean).pop()?.replace(/\.js$/, '').replace(/[\\^$*+?.()|[\]{}]/g, '').toLowerCase() || '';
  const nearNames = (pattern, paths, mentions = []) => {
    const term = searchTerm(pattern);
    if (term.length < 3)
      return [];
    const names = new Set(mentions);
    for (const p of paths) {
      const m = /^\/(?:src|notebook)\/(.+)\.js$/.exec(p);
      names.add(m ? m[1] : /^\/content\/(@[\w-]+\/[\w.-]+)$/.test(p) ? p.slice(9) : p);
    }
    const scored = [];
    for (const n of names) {
      const seg = n.split('/').pop().replace(/\.[\w]+$/, '').toLowerCase();
      if (!seg || seg === term)
        continue;
      const dist = seg.includes(term) || term.includes(seg) && seg.length >= 3 ? 0 : editDistance(term, seg);
      const prefix = term.length >= 4 && seg.startsWith(term.slice(0, 4));
      if (dist <= Math.max(1, Math.floor(term.length / 3)) || prefix)
        scored.push([n, prefix ? Math.min(dist, 1) : dist]);
    }
    return scored.sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).slice(0, 5).map(([n]) => n);
  };
  const didYouMean = (pattern, near) => near.length ? '\nDid you mean ' + near.join(', ') + '? (names this notebook knows that are close to "' + searchTerm(pattern) + '")' : '';
  const inEmbedded = p => p === '/' || /^\/(src|content)(\/|$)/.test(p) || p.startsWith('**');
  // view_image — load an image FileAttachment into your OWN view. Feeds it to the model via
  // ctx.attachImage so a vision model can SEE it on the next step (tool text can't carry images).
  const IMG_MIME = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    bmp: 'image/bmp'
  };
  // Values a preview hides: in a mostly-numeric column, entries +x cannot read (what .csv({typed: true}) leaves
  // as strings, and d3.sum / Plot then drop); in a text column, spellings that differ only in case or spaces.
  const columnCheck = (all, sep) => {
    const split = line => {
      const out = [];
      let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
        else if (c === '"') q = true;
        else if (c === sep) { out.push(cur); cur = ''; }
        else cur += c;
      }
      out.push(cur.replace(/\r$/, ''));
      return out;
    };
    const header = split(all[0]), rows = all.slice(1).filter(l => l.trim()).map(split);
    const notes = [];
    const ex = (m, k = 3) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([v, n]) => JSON.stringify(v) + (n > 1 ? ' \u00d7' + n : '')).join(', ');
    header.forEach((h, j) => {
      const vals = rows.map(r => (r[j] ?? '').trim());
      const filled = vals.filter(v => v !== '');
      const blank = vals.length - filled.length;
      const bad = new Map();
      let nums = 0, like = 0;
      for (const v of filled) if (!isNaN(+v)) nums++; else { bad.set(v, (bad.get(v) || 0) + 1); if (!isNaN(+v.replace(/[$\u20ac\u00a3,%\s]/g, ''))) like++; }
      if (nums + like >= filled.length / 2 && nums + like > 0) {
        if (bad.size) notes.push(h + ': ' + nums + ' numbers, ' + (filled.length - nums) + ' not numbers as written (' + ex(bad) + ')' + (blank ? ', ' + blank + ' blank' : '') + ' \u2014 .csv({typed: true}) leaves those as strings and d3.sum/Plot skip them');
        else if (blank) notes.push(h + ': ' + blank + ' blank of ' + vals.length + ' (typed: null)');
        return;
      }
      const spell = new Map();
      for (const v of filled) { const k = v.toLowerCase().replace(/\s+/g, ' '); if (!spell.has(k)) spell.set(k, new Map()); const m = spell.get(k); m.set(v, (m.get(v) || 0) + 1); }
      const clash = [...spell.values()].filter(m => m.size > 1);
      if (clash.length && spell.size <= 200) notes.push(h + ': ' + [...spell.values()].reduce((s, m) => s + m.size, 0) + ' spellings of ' + spell.size + ' values that differ only in case or spaces (' + clash.slice(0, 3).map(m => ex(m, 3)).join('; ') + ') \u2014 grouping on the raw value splits them');
    });
    return notes.length ? '\n  column check (all ' + rows.length + ' rows): ' + notes.join('; ') : '';
  };
  return {
    listPathsAsync,
    readPath,
    globToRe,
    isDisk,
    applyModuleSrc,
    markSeen,
    MODULE_PATH,
    WIKI,
    wikiGate,
    heldText,
    keepTypography,
    typoNote,
    noteWrite,
    notEmbeddedHint,
    editDistance,
    searchTerm,
    nearNames,
    didYouMean,
    inEmbedded,
    IMG_MIME,
    columnCheck
  };
};
const _rc5st_tool_read_file = function _tool_read_file(fileLib,defineTool,localDisk,uncaughtLog)
{
  const {readPath, isDisk, markSeen, MODULE_PATH, WIKI} = fileLib;
  const read_file = defineTool({
    id: 'read_file',
    description: 'Read a file from the virtual notebook filesystem, returned with line numbers (cat -n style). ' + 'Use offset/limit for large files. Mirrors Claude Code\'s Read. /src/<id>.js is your byte-stable editable ' + 'copy; /notebook/<id>.js is the canonical live form; /content/<id> are the raw blocks/attachments; ' + '/local-disk/** is the mounted folder on the user\'s machine (real files, read where they are).',
    parameters: {
      type: 'object',
      required: ['file_path'],
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute path, e.g. /src/@user/mod.js or /content/bootconf.json.'
        },
        offset: {
          type: 'number',
          description: '1-based line to start from (optional).'
        },
        limit: {
          type: 'number',
          description: 'Maximum lines to read (optional; default 2000).'
        },
        max_line_chars: {
          type: 'number',
          description: 'Characters shown per line before it is cut (optional; default 2000).'
        },
        max_chars: {
          type: 'number',
          description: 'Size of the whole result before its middle is cut (optional; default 8000).'
        }
      }
    },
    limits: [
      { limit: '2000 lines per call', override: 'limit' },
      { limit: '2000 characters per line', override: 'max_line_chars' },
      { limit: '8000 characters per result (the loop\'s cap)', override: 'max_chars' }
    ],
    execute: async ({file_path, offset, limit, max_line_chars, max_chars}, ctx) => {
      let text;
      try {
        text = await readPath(file_path);
        markSeen(file_path);
      } catch (e) {
        return { output: 'ERROR: cannot read ' + file_path + ': ' + (e && e.message || e) };
      }
      if (text == null)
        return { output: 'ERROR: cannot read ' + file_path + ': not found (glob to see what exists' + (isDisk(file_path) && !localDisk.mounted ? '; no local folder is mounted at /local-disk' : '') + ')' };
      const lines = text.split('\n');
      const start = Math.max(0, offset ? offset - 1 : 0);
      const end = Math.min(lines.length, start + (limit || 2000));
      const lineCap = Number(max_line_chars) > 0 ? Number(max_line_chars) : 2000;
      const body = lines.slice(start, end).map((l, i) => String(start + i + 1).padStart(6) + '\t' + (l.length > lineCap ? l.slice(0, lineCap) + '\u2026 [line truncated at ' + lineCap + ' of ' + l.length + ' chars; pass max_line_chars to read more]' : l)).join('\n');
      if (file_path.startsWith(WIKI) && ctx?.sessionState)
        (ctx.sessionState.wikiRead ??= new Set()).add(file_path);
      // rc5-train 20260928-0847-m33: what the module's code has logged is not in its source
      const mp = MODULE_PATH.exec(file_path);
      const logged = mp ? uncaughtLog.text(mp[1]) : '';
      return { output: (body || '(empty file)') + (logged ? '\n\n' + logged : ''), ...(Number(max_chars) > 0 ? { outputLimit: Number(max_chars) } : {}) };
    }
  });
  return read_file;
};
const _rc5st_tool_write_file = function _tool_write_file(fileLib,pathLib,defineTool,rc5_store,localDisk)
{
  const {readPath, isDisk, applyModuleSrc, MODULE_PATH, wikiGate, heldText, keepTypography, typoNote, noteWrite} = fileLib;
  const write_file = defineTool({
    id: 'write_file',
    description: 'Create or overwrite a file. Mirrors Claude Code\'s Write. Writing a module file under ' + '/src/<id>.js APPLIES it to the live runtime and reports whether it compiled; your file keeps your ' + 'EXACT text (it is never reformatted; only the file\'s ’ “ ” — in text you did not change are kept), so you can keep editing it with edit_file. A path under ' + '/local-disk/ is written to the user\'s mounted folder on disk (directories created as needed); ' + 'for a LARGE computed result, write it from a cell with localDisk.write(path, data) instead of ' + 'pasting it through this tool. To copy a file byte-for-byte, give `from` instead of content.',
    parameters: {
      type: 'object',
      required: [
        'file_path'
      ],
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute path.'
        },
        content: {
          type: 'string',
          description: 'Full file contents.'
        },
        from: {
          type: 'string',
          description: 'Instead of content: the path of a file whose exact text is written, e.g. /content/<id> to boot a module block the file carries but does not boot (write it to /src/<id>.js). Nothing is retyped.'
        }
      }
    },
    execute: async ({file_path, content, from}, ctx) => {
      // rc5-train 20260928-0847-m39: retyping a 200-line block through content changed its formula
      let copied = '';
      if (from != null) {
        let t = null;
        try { t = await readPath(String(from)); } catch (e) {}
        if (t == null) return { output: 'ERROR: cannot read ' + from + ': not found' };
        content = copied = t;
      }
      if (content == null) return { output: 'ERROR: give content (the full text) or from (a path to copy)' };
      let typo = 0;
      const keep = prior => { if (from == null && prior != null) { const k = keepTypography(String(prior), String(content)); content = k.text; typo = k.n; } };
      if (isDisk(file_path)) {
        try {
          try { keep(await readPath(file_path)); } catch (e) {}
          const r = await localDisk.write(file_path, String(content ?? ''));
          return { output: 'Wrote ' + file_path + ' (' + r.size + ' bytes, on disk)' + typoNote(typo) };
        } catch (e) {
          return { output: 'ERROR: cannot write ' + file_path + ': ' + (e && e.message || e) };
        }
      }
      const m = MODULE_PATH.exec(file_path);
      if (!m) {
        keep(rc5_store.scratch.get(file_path));
        rc5_store.scratch.set(file_path, String(content ?? ''));
        return { output: 'Wrote ' + file_path + typoNote(typo) };
      }
      let before = null, saved = null;
      if (pathLib.moduleIds().includes(m[1])) try { before = await readPath(file_path); } catch (e) {}
      // a block the file carries but does not boot is the user's existing code: held for the gate, and compared below
      else try { saved = before = await readPath('/content/' + m[1]); } catch (e) {}
      keep(before);
      // a copy adds no text of its own, except from a library module (a template, gated as when retyped)
      const held = /^\/(?:src|notebook|content)\/@tomlarkworthy\//.test(String(from)) ? '' : copied;
      const refused = wikiGate(String(content ?? ''), ctx, heldText(m[1], before) + '\n' + held);
      if (refused)
        return { output: noteWrite(ctx, file_path, refused) };
      const applied = await applyModuleSrc(m[1], String(content ?? ''), { watchBus: ctx?.watchBus });
      let differs = '';
      if (saved != null && String(content) !== saved) {
        const decls = t => String(t).split(/\n(?=const _)/);
        const had = new Set(decls(saved)), changed = decls(content).filter(d => !had.has(d)).map(d => '`' + d.split('\n')[0].slice(0, 70) + '`');
        differs = ' \u00b7 \u26a0 the file also saves this module at /content/' + m[1] + ', and the BODY of ' + changed.length +
          ' cell' + (changed.length === 1 ? '' : 's') + ' you wrote differs from it (first lines: ' + changed.slice(0, 6).join(', ') + '). To restore the saved module exactly, write_file {file_path: "' + file_path + '", from: "/content/' + m[1] + '"}';
      }
      return { output: noteWrite(ctx, file_path, 'Wrote ' + file_path + ' \u2014 ' + applied.msg + differs + typoNote(typo)) };
    }
  });
  return write_file;
};
const _rc5st_tool_edit_file = function _tool_edit_file(fileLib,defineTool,rc5_store,localDisk,punctuationMatch)
{
  const {readPath, isDisk, applyModuleSrc, markSeen, MODULE_PATH, wikiGate, heldText, noteWrite} = fileLib;
  const edit_file = defineTool({
    id: 'edit_file',
    description: 'Replace an exact, literal string in a file. Mirrors Claude Code\'s Edit: old_string must appear ' + 'exactly once (include surrounding context) unless replace_all is true. Editing a module file under ' + '/src/<id>.js APPLIES the result and reports whether it compiled, in this same turn. /src/ files keep your ' + 'exact bytes, so old_string from your last write/edit always matches \u2014 prefer many small edits over rewrites.',
    parameters: {
      type: 'object',
      required: [
        'file_path',
        'old_string',
        'new_string'
      ],
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute path.'
        },
        old_string: {
          type: 'string',
          description: 'Exact text to replace (include enough context to be unique).'
        },
        new_string: {
          type: 'string',
          description: 'Replacement text.'
        },
        replace_all: {
          type: 'boolean',
          description: 'Replace every occurrence (default false).'
        }
      }
    },
    execute: async ({file_path, old_string, new_string, replace_all}, ctx) => {
      let text;
      try {
        text = await readPath(file_path);
        markSeen(file_path);
      } catch (e) {
        return { output: 'ERROR: cannot read ' + file_path + ': ' + (e && e.message || e) };
      }
      if (text == null)
        return { output: 'ERROR: cannot read ' + file_path + ': not found' };
      if (old_string === new_string)
        return { output: 'ERROR: old_string and new_string are identical.' };
      old_string = String(old_string ?? ''); new_string = String(new_string ?? '');
      const parts = text.split(old_string);
      const count = parts.length - 1;
      let updated, note = '';
      if (count === 0) {
        // rc5-train 20260928-0847-m28: prose holds I\u2019m (U+2019), the model sends I'm
        const pm = punctuationMatch(text, old_string);
        if (!pm.at.length)
          return { output: 'ERROR: old_string not found in ' + file_path + '.' };
        if (pm.at.length > 1)
          return { output: 'ERROR: old_string not found in ' + file_path + ' as written. Read as plain ASCII punctuation it matches ' + pm.at.length +
            ' places (' + pm.diffs.join('; ') + '). Nothing was changed: add surrounding context so it matches one place, or copy the file\'s characters into old_string.' };
        const at = pm.at[0], span = text.slice(at, at + old_string.length);
        // the unchanged ends of the span keep the file's characters; only the part new_string changes is taken from it
        let p = 0, q = 0;
        while (p < old_string.length && p < new_string.length && old_string[p] === new_string[p]) p++;
        while (q < old_string.length - p && q < new_string.length - p && old_string[old_string.length - 1 - q] === new_string[new_string.length - 1 - q]) q++;
        // rc5-train 20260929-0620-m60: between two changes, text new_string carries over from old_string keeps the file's characters too
        const a = old_string.slice(p, old_string.length - q), b = new_string.slice(p, new_string.length - q), s = span.slice(p, span.length - q);
        let mid = b;
        if (a.length && b.length && a.length * b.length <= 4e6) {
          const W = b.length + 1, L = new Uint32Array((a.length + 1) * W);
          for (let i = a.length - 1; i >= 0; i--)
            for (let j = b.length - 1; j >= 0; j--)
              L[i * W + j] = a[i] === b[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
          mid = '';
          let i = 0, j = 0;
          while (j < b.length) {
            if (i < a.length && a[i] === b[j]) { mid += s[i]; i++; j++; }
            else if (i < a.length && L[(i + 1) * W + j] >= L[i * W + j + 1]) i++;
            else { mid += b[j]; j++; }
          }
        }
        updated = text.slice(0, at) + span.slice(0, p) + mid + span.slice(span.length - q) + text.slice(at + old_string.length);
        note = ' Matched by reading typographic punctuation as ASCII: ' + pm.diffs.join('; ') +
          '. Text you did not change keeps the file\'s characters; text you added is as you wrote it.';
      } else if (count > 1 && !replace_all)
        return { output: 'ERROR: old_string is not unique (' + count + ' matches). Add more surrounding context, or set replace_all:true.' };
      else updated = replace_all ? parts.join(new_string) : parts[0] + new_string + parts.slice(1).join(old_string);
      const n = replace_all ? Math.max(count, 1) : 1;
      const mp = MODULE_PATH.exec(file_path);
      const refused = mp && wikiGate(updated, ctx, heldText(mp[1], text));
      if (refused)
        return { output: refused };
      if (isDisk(file_path)) {
        try {
          await localDisk.write(file_path, updated);
          return { output: 'Edited ' + file_path + ' (' + n + ' replacement' + (n === 1 ? '' : 's') + ', on disk)' + note };
        } catch (e) {
          return { output: 'ERROR: cannot write ' + file_path + ': ' + (e && e.message || e) };
        }
      }
      const m = MODULE_PATH.exec(file_path);
      if (!m) {
        rc5_store.scratch.set(file_path, updated);
        return { output: 'Edited ' + file_path + ' (' + n + ' replacement' + (n === 1 ? '' : 's') + ')' + note };
      }
      const applied = await applyModuleSrc(m[1], updated, { watchBus: ctx?.watchBus });
      return { output: noteWrite(ctx, file_path, 'Edited ' + file_path + ' (' + n + ' replacement' + (n === 1 ? '' : 's') + ') \u2014 ' + applied.msg + note) };
    }
  });
  return edit_file;
};
const _rc5st_tool_glob = function _tool_glob(fileLib,defineTool)
{
  const {listPathsAsync, globToRe, notEmbeddedHint, nearNames, didYouMean, inEmbedded} = fileLib;
  const globTool = defineTool({
    id: 'glob',
    description: 'Find files by glob pattern over the virtual notebook filesystem. \'**\' spans directories. ' + 'Examples: /src/**/*.js (all editable modules), /content/*, /local-disk/** (the mounted folder), **/store.js. Returns matching paths.',
    parameters: {
      type: 'object',
      required: ['pattern'],
      properties: {
        pattern: {
          type: 'string',
          description: 'Glob pattern, e.g. /src/**/*.js'
        }
      }
    },
    execute: async ({pattern}) => {
      let pat = String(pattern || '');
      if (!pat.startsWith('/'))
        pat = '**/' + pat;
      let re;
      try {
        re = globToRe(pat);
      } catch (e) {
        return { output: 'ERROR: bad pattern: ' + (e && e.message || e) };
      }
      const all = await listPathsAsync();
      const hits = all.filter(p => re.test(p));
      if (!hits.length) {
        const near = inEmbedded(pat) ? nearNames(pat, all) : [];
        const mod = near.find(n => /^@[\w-]+\/[\w.-]+$/.test(n) && !all.includes('/src/' + n + '.js'));
        return { output: '(no files match ' + pattern + ')' + didYouMean(pat, near) + (inEmbedded(pat) ? notEmbeddedHint(mod || pat) : '') };
      }
      const shown = hits.slice(0, 200);
      return { output: shown.join('\n') + (hits.length > shown.length ? '\n[+' + (hits.length - shown.length) + ' more]' : '') };
    }
  });
  return globTool;
};
const _rc5st_tool_grep = function _tool_grep(fileLib,defineTool)
{
  const {listPathsAsync, readPath, globToRe, notEmbeddedHint, nearNames, didYouMean, inEmbedded} = fileLib;
  const grepTool = defineTool({
    id: 'grep',
    description: 'Search file contents with a JavaScript regex (like grep -rn). Returns file:line: matches. ' + 'Search a directory or one file via `path` (default /), filter filenames with `glob` (e.g. *.js), ' + 'get surrounding lines with `context` (like -C).',
    parameters: {
      type: 'object',
      required: ['pattern'],
      properties: {
        pattern: {
          type: 'string',
          description: 'JavaScript regular expression, e.g. viewof\\s+\\w+'
        },
        path: {
          type: 'string',
          description: 'Directory or file to search (default /).'
        },
        glob: {
          type: 'string',
          description: 'Filename filter, e.g. *.js'
        },
        case_insensitive: {
          type: 'boolean',
          description: 'Case-insensitive match (default false).'
        },
        context: {
          type: 'number',
          description: 'Lines of context around each match (default 0).'
        },
        max_results: {
          type: 'number',
          description: 'Max matching lines (default 100).'
        },
        head_limit: {
          type: 'number',
          description: 'Alias of max_results.'
        },
        max_line_chars: {
          type: 'number',
          description: 'Characters shown per line before it is cut (default 250).'
        },
        max_chars: {
          type: 'number',
          description: 'Size of the whole result before its middle is cut (default 8000).'
        }
      }
    },
    limits: [
      { limit: '100 matching lines', override: 'max_results' },
      { limit: '250 characters per line', override: 'max_line_chars' },
      { limit: 'no context lines', override: 'context' },
      { limit: '8000 characters per result (the loop\'s cap)', override: 'max_chars' },
      { limit: 'a file over 2,000,000 characters is not searched', override: null, reason: 'a block that size is a vendored bundle or binary; read_file pages it' }
    ],
    execute: async ({pattern, path, glob, case_insensitive, context, max_results, head_limit, max_line_chars, max_chars}) => {
      let re;
      try {
        re = new RegExp(pattern, case_insensitive ? 'i' : '');
      } catch (e) {
        return { output: 'ERROR: bad regex: ' + (e && e.message || e) };
      }
      const base = String(path || '/');
      let files = (await listPathsAsync()).filter(p => p === base || p.startsWith(base.endsWith('/') ? base : base + '/'));
      if (glob) {
        let gre;
        try {
          gre = globToRe(String(glob));
        } catch (e) {
          return { output: 'ERROR: bad glob: ' + (e && e.message || e) };
        }
        const full = String(glob).includes('/');
        files = files.filter(p => gre.test(full ? p : p.slice(p.lastIndexOf('/') + 1)));
      }
      if (!files.length)
        return { output: '(no files to search under ' + base + (glob ? ' matching ' + glob : '') + ')' };
      // defaults, not ceilings: the agent may ask for more of any of them (the loop's cap is lifted by max_chars)
      const cap = Math.max(1, Number(max_results || head_limit) || 100);
      const C = Math.max(0, Number(context) || 0);
      const lineCap = Number(max_line_chars) > 0 ? Number(max_line_chars) : 250;
      const cut = l => l.length > lineCap ? l.slice(0, lineCap) + '\u2026 [cut at ' + lineCap + ' of ' + l.length + ' chars; pass max_line_chars]' : l;
      const lift = Number(max_chars) > 0 ? { outputLimit: Number(max_chars) } : {};
      const out = [];
      let matches = 0, total = 0;
      // past the cap, keep counting per file: a capped search must still say where the rest matched
      const hidden = new Map();
      const mentions = new Set();
      for (const f of files) {
        let text;
        try {
          text = await readPath(f);
        } catch (e) {
          continue;
        }
        if (text == null || text.length > 2000000)
          continue;
        // skip unreadable / huge binary-ish blobs
        for (const m of text.match(/@[\w-]+\/[\w][\w.-]*/g) || [])
          mentions.add(m.replace(/[.-]+$/, '').replace(/\.js$/, ''));
        const lines = text.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (!re.test(lines[i]))
            continue;
          total++;
          if (matches >= cap) {
            hidden.set(f, (hidden.get(f) || 0) + 1);
            continue;
          }
          matches++;
          const s = Math.max(0, i - C), e = Math.min(lines.length - 1, i + C);
          for (let j = s; j <= e; j++)
            out.push(f + ':' + (j + 1) + (j === i ? ':' : '-') + cut(lines[j]));
          if (C)
            out.push('--');
        }
      }
      if (!matches) {
        if (!(files.length > 1 && inEmbedded(base) && !/[\\()[\]{}]/.test(pattern)))
          return { output: '(no matches)' };
        const near = nearNames(pattern, files, [...mentions]);
        const mod = near.find(n => /^@[\w-]+\/[\w.-]+$/.test(n) && !files.includes('/src/' + n + '.js'));
        return { output: '(no matches)' + didYouMean(pattern, near) + notEmbeddedHint(mod || pattern) };
      }
      if (!hidden.size)
        return { output: out.join('\n'), ...lift };
      const rest = [...hidden].sort((a, b) => b[1] - a[1]);
      return { output: out.join('\n') + '\n[truncated: showing ' + matches + ' of ' + total + ' matches. Not shown: ' + rest.slice(0, 100).map(([f, n]) => f + ' (' + n + ')').join(', ') + (rest.length > 100 ? ', +' + (rest.length - 100) + ' more files' : '') + '. Narrow pattern, path or glob, or pass max_results, to see them.]', ...lift };
    }
  });
  return grepTool;
};
const _rc5st_tool_view_image = function _tool_view_image(fileLib,pathLib,defineTool)
{
  const {IMG_MIME} = fileLib;
  const view_image = defineTool({
    id: 'view_image',
    description: 'Load an IMAGE so you can SEE it \u2014 an image FileAttachment (images live under ' + '/content/<module>/<file>; glob /content/** to find them). Pass the image file_path; the image becomes ' + 'visible to you on your NEXT step (describe or act on it then). Needs a vision model.',
    parameters: {
      type: 'object',
      required: ['file_path'],
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute path to an image, e.g. /content/@user/mod/shot.png.'
        }
      }
    },
    execute: async ({file_path}, ctx) => {
      const mime = IMG_MIME[(file_path.split('.').pop() || '').toLowerCase()];
      if (!mime)
        return {
          title: 'view_image',
          output: 'Not a recognized image type (.png/.jpg/.jpeg/.gif/.webp/.svg/.bmp): ' + file_path
        };
      if (!ctx || typeof ctx.attachImage !== 'function')
        return {
          title: 'view_image',
          output: 'Image viewing is unavailable in this context.'
        };
      const m = /^\/content\/(.+)$/.exec(file_path);
      const att = m && pathLib.files.find(f => f.module + '/' + f.name === m[1]);
      if (!att)
        return {
          title: 'view_image',
          output: 'No image attachment at ' + file_path + ' (glob /content/** to see attachments).'
        };
      let url;
      try {
        const bytes = await (await fetch(att.url)).blob();
        url = await new Promise((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.onerror = () => rej(fr.error);
          fr.readAsDataURL(bytes.type ? bytes : new Blob([bytes], { type: mime }));
        });
      } catch (e) {
        return {
          title: 'view_image',
          output: 'Could not load ' + file_path + ': ' + (e && e.message || e)
        };
      }
      ctx.attachImage(url);
      return {
        title: 'view ' + file_path,
        output: 'Loaded ' + file_path + ' (' + mime + ') \u2014 the image is now visible to you; describe or use it on your next step.'
      };
    }
  });
  return view_image;
};
const _rc5st_tool_attach_file = function _tool_attach_file(fileLib,pathLib,defineTool,cellHelpers,setFileAttachment,localDisk)
{
  const {isDisk, wikiGate} = fileLib;
  const attach_file = defineTool({
    id: 'attach_file',
    description: 'Attach a file to a module as a FileAttachment \u2014 the write side of /content. Cells in that ' + 'module read it with FileAttachment(name) (.text()/.json()/.blob()/.url()); cells already erroring with ' + 'File not found recompute automatically. Give content (text) OR url (fetched in-page, bytes preserved \u2014 ' + 'use url for binary/gzip and to keep big libraries out of your context), OR path (a file under ' + '/local-disk/, or an existing attachment /content/<module>/<file> to copy it to this module, ' + 'e.g. when moving the cells that read it; any format, bytes preserved). This is how to vendor a library; ' + 'do NOT hand-roll setFileAttachment through eval_js.',
    parameters: {
      type: 'object',
      required: ['module', 'name'],
      properties: {
        module: {
          type: 'string',
          description: 'Module id owning the attachment, e.g. @user/mymod.'
        },
        name: {
          type: 'string',
          description: 'Attachment file name cells will use, e.g. lib.min.js or data.json.gz.'
        },
        content: {
          type: 'string',
          description: 'Text contents. Provide exactly one of content, url or path.'
        },
        path: {
          type: 'string',
          description: 'A file to attach as-is: under /local-disk/ (e.g. /local-disk/data/eeg.npy), or another module\u2019s attachment (e.g. /content/@user/old/data.csv).'
        },
        url: {
          type: 'string',
          description: 'URL to fetch in-page; response bytes are stored as-is (works for binary).'
        },
        mime: {
          type: 'string',
          description: 'MIME type (optional; inferred from the name extension or the response).'
        }
      }
    },
    execute: async ({module: moduleId, name, content, url, mime, path}, ctx) => {
      const refused = url != null && wikiGate(String(url), ctx);
      if (refused)
        return { output: refused.replace('this source uses', 'this url matches') };
      const mod = cellHelpers.resolveModule(moduleId);
      if (!mod)
        return { output: 'ERROR: no live module ' + moduleId + ' (glob /src/*.js to see module ids; write the module first)' };
      if ([content, url, path].filter(x => x != null).length !== 1)
        return { output: 'ERROR: provide exactly one of content, url or path' };
      const extMime = ({js: 'text/javascript', mjs: 'text/javascript', cjs: 'text/javascript', css: 'text/css', json: 'application/json', gz: 'application/gzip', wasm: 'application/wasm', svg: 'image/svg+xml', txt: 'text/plain', md: 'text/markdown'})[(name.split('.').pop() || '').toLowerCase()];
      let file;
      if (url != null) {
        let res;
        try {
          res = await fetch(url);
        } catch (e) {
          return { output: 'ERROR: fetch ' + url + ' failed: ' + (e && e.message || e) };
        }
        if (!res.ok)
          return { output: 'ERROR: fetch ' + url + ' \u2192 HTTP ' + res.status };
        const blob = await res.blob();
        file = new File([blob], name, { type: mime || extMime || blob.type || 'application/octet-stream' });
      } else if (path != null && /^\/content\//.test(String(path))) {
        // copy another module's attachment (FileAttachment is per module, so moved cells need their files)
        const rest = String(path).slice('/content/'.length);
        const att = pathLib.files.find(f => f.module + '/' + f.name === rest);
        if (!att)
          return { output: 'ERROR: no attachment at ' + path + ' (glob /content/** to see attachments)' };
        let blob;
        try {
          blob = await (await fetch(att.url)).blob();
        } catch (e) {
          return { output: 'ERROR: cannot read ' + path + ': ' + (e && e.message || e) };
        }
        file = new File([blob], name, { type: mime || att.mimeType || blob.type || extMime || 'application/octet-stream' });
      } else if (path != null) {
        if (!isDisk(path))
          return { output: 'ERROR: path must be under /local-disk/ or /content/<module>/<file> (got ' + path + ')' };
        let src;
        try {
          src = await localDisk.read(path);
        } catch (e) {
          return { output: 'ERROR: cannot read ' + path + ': ' + (e && e.message || e) };
        }
        file = new File([src], name, { type: mime || extMime || src.type || 'application/octet-stream' });
      } else {
        file = new File([String(content)], name, { type: mime || extMime || 'text/plain' });
      }
      try {
        await setFileAttachment(file, mod);
      } catch (e) {
        return { output: 'ERROR: attach failed: ' + (e && e.message || e) };
      }
      let gzNote = '';
      if (/\.gz$/i.test(name)) {
        const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
        if (!(head[0] === 0x1f && head[1] === 0x8b))
          gzNote = ' WARNING: ' + name + ' is named .gz but its bytes are not gzip (they start ' + JSON.stringify(new TextDecoder().decode(await file.slice(0, 24).arrayBuffer())) + '), so .gz decoding will fail; attach it without .gz or compress it first.';
      }
      return { output: 'Attached ' + name + ' (' + file.size + ' bytes, ' + file.type + ') to ' + moduleId + '. Cells read it with FileAttachment(' + JSON.stringify(name) + ').' + gzNote };
    }
  });
  return attach_file;
};
const _rc5st_tool_request_files = function _tool_request_files(fileLib,defineTool,cellHelpers,setFileAttachment,tool_write_file)
{
  const {columnCheck} = fileLib;
  const write_file = tool_write_file;
  const request_files = defineTool({
    id: 'request_files',
    description: 'Ask the human to give you files (a dataset, an image, a document) through a picker in the chat \u2014 they may ' + 'also answer with a URL, which is fetched \u2014 and attach what they choose to a module as FileAttachments. Use it when a task needs the user\'s own data ' + 'instead of inventing sample data. The turn waits until they choose or skip. Ask before writing code when the data decides the design. Its cells ' + 'read each file with FileAttachment(name) (.csv({typed: true}) / .json() / .text() / .blob() / .url()). ' + 'The result names each attached file and shows the first lines of text files.',
    parameters: {
      type: 'object',
      required: ['module', 'prompt'],
      properties: {
        module: { type: 'string', description: 'Module id whose cells will read the files, e.g. @user/mymod. Created empty if it does not exist yet.' },
        prompt: { type: 'string', description: 'What to ask the user for, shown above the picker, e.g. "a CSV of your monthly sales".' },
        accept: { type: 'string', description: 'Optional file filter for the picker, e.g. ".csv,.tsv" or "image/*".' },
        multiple: { type: 'boolean', description: 'Allow several files (default false).' }
      }
    },
    execute: async ({module: moduleId, prompt, accept, multiple}, ctx) => {
      if (!ctx?.askBus)
        return { output: 'ERROR: no chat UI to ask the user in (this session has no ask channel)' };
      // m58: the agent named the chat UI as owner before writing any module; no cell of the user's could read the file
      if (/^@tomlarkworthy\/(robocoop-5|lopepage)/.test(String(moduleId)))
        return { output: 'ERROR: nothing was asked. ' + moduleId + ' is part of the notebook\'s tooling, not the user\'s work. FileAttachment is per module: pass the module whose cells will read the files, e.g. @user/<name> (created empty if it does not exist yet).' };
      const got = await ctx.askBus.request({ kind: 'files', prompt: String(prompt || ''), accept: accept || '', multiple: !!multiple, module: moduleId }, ctx.abort);
      if (ctx.abort?.aborted)
        return { output: 'Aborted before the user chose files.' };
      const files = [], lines = [];
      for (const x of got || []) {
        if (typeof x !== 'string') { files.push(x); continue; }
        try {
          const res = await fetch(x);
          if (!res.ok) { lines.push('ERROR: fetch ' + x + ' \u2192 HTTP ' + res.status); continue; }
          const blob = await res.blob();
          const base = decodeURIComponent(new URL(x, location.href).pathname.split('/').filter(Boolean).pop() || 'download');
          files.push(new File([blob], base, { type: blob.type || 'application/octet-stream' }));
        } catch (e) {
          lines.push('ERROR: fetch ' + x + ' failed: ' + (e && e.message || e) + ' (the user can download it and pick the file instead)');
        }
      }
      if (!files.length && lines.length)
        return { output: lines.join('\n') };
      // Asking before any code exists is the natural order (the data decides the design): create the module empty.
      let created = false, mod = cellHelpers.resolveModule(moduleId);
      if (files.length && !mod && /^@[\w.-]+\/[\w.-]+$/.test(moduleId)) {
        const made = await write_file.execute({ file_path: '/src/' + moduleId + '.js', content: 'export default function define(runtime, observer) {\n  const main = runtime.module();\n  return main;\n}\n' }, ctx);
        mod = cellHelpers.resolveModule(moduleId);
        created = !!mod;
        if (!mod) return { output: 'ERROR: could not create ' + moduleId + ' to hold the files: ' + String(made?.output ?? made).slice(0, 300) };
      }
      if (files.length && !mod)
        return { output: 'ERROR: ' + moduleId + ' is not a module id (use @user/name)' };
      if (created) lines.push('Created ' + moduleId + ' (empty) to hold the files; write its cells to /src/' + moduleId + '.js.');
      if (!files.length)
        return { output: 'The user skipped the request: no files were attached. Continue without them, or ask in your reply what they would like to do.' };
      for (const f of files) {
        try {
          await setFileAttachment(f, mod);
        } catch (e) {
          lines.push('ERROR attaching ' + f.name + ': ' + (e && e.message || e));
          continue;
        }
        let head = '';
        if (/^text\/|json|csv|xml|yaml|javascript/.test(f.type || '') || /\.(csv|tsv|txt|json|md|xml|ya?ml|js)$/i.test(f.name)) {
          try {
            // the line count stops a 5-line preview being read as the whole dataset
            const all = f.size <= 32e6 ? (await f.text()).replace(/\r?\n$/, '').split('\n') : null;
            const shown = (all || (await f.slice(0, 4000).text()).split('\n')).slice(0, 5);
            const of = all ? (all.length <= 5 ? 'all ' + all.length + ' lines' : 'first 5 of ' + all.length + ' lines (the preview is not the data: cells read the whole file)') : 'first lines';
            head = '\n  ' + of + ':\n    ' + shown.map(l => l.slice(0, 200)).join('\n    ');
            if (all && /\.(csv|tsv)$/i.test(f.name)) head += columnCheck(all, /\.tsv$/i.test(f.name) ? '\t' : ',');
          } catch (e) {}
        }
        lines.push('Attached ' + f.name + ' (' + f.size + ' bytes, ' + (f.type || 'unknown type') + ') to ' + moduleId + ' \u2014 cells read it with FileAttachment(' + JSON.stringify(f.name) + ')' + head);
      }
      return { output: lines.join('\n') };
    }
  });
  return request_files;
};
const _6aumvx = function _fileTools(tool_read_file,tool_write_file,tool_edit_file,tool_glob,tool_grep,tool_view_image,tool_attach_file,tool_request_files){return(
[tool_read_file, tool_write_file, tool_edit_file, tool_glob, tool_grep, tool_view_image, tool_attach_file, tool_request_files]
)};
const _qc0bl = function _rc5_host(rc5_store,applyLib,pathLib,exportModuleJS,mountLocalDisk)
{
  const MODULE_PATH = /^\/(?:notebook|src)\/(.+)\.js$/;
  // mount(): the picker path an eval driver takes with a faked showDirectoryPicker; mount(handle) skips it
  const mount = async (handle) => {
    const h = handle || await window.showDirectoryPicker({ mode: 'readwrite' });
    return { ok: true, name: mountLocalDisk(h) };
  };
  const seedFile = async (path, src) => {
    const m = MODULE_PATH.exec(path);
    if (!m) {
      rc5_store.scratch.set(path, String(src ?? ''));
      return {
        ok: true,
        msg: 'scratch'
      };
    }
    return applyLib.applyModuleSrc(m[1], String(src ?? ''));
  };
  const snapshotFiles = async () => {
    const out = {};
    for (const [p, t] of rc5_store.scratch)
      out[p] = t;
    for (const id of pathLib.moduleIds()) {
      let exported = null;
      try {
        exported = (await exportModuleJS(id)).source;
      } catch (e) {
      }
      const ent = rc5_store.srcFns.get(id);
      const src = ent && typeof ent.src === 'string' ? ent.src : exported;
      if (src != null)
        out['/src/' + id + '.js'] = src;
      if (exported != null)
        out['/notebook/' + id + '.js'] = exported;
    }
    return out;
  };
  return {
    seedFile,
    snapshotFiles,
    mount
  };
};
const _rc5st_doc_afterModuleWrite = function _doc_hook_afterModuleWrite(md){return(
md`## What a write reports: \`hook_afterModuleWrite\`

\`applyModuleSrc(id, src)\` compiles the text and applies it to the live runtime. When it has applied, it runs the rules on this hook and appends what they return to \`applied live (N cells changed)\`. \`check({id, src, wasNew, changes, before, beforeCells, watchBus})\` returns text that starts with \` · \`, or nothing. \`before\` is the values of the module's cells and \`beforeCells\` its cells by pid, both taken before the apply. A rule that throws is skipped. The reporters themselves are functions of \`applyLib\`; a rule here says where one goes in the report.`
)};
const _rc5st_hook_afterModuleWrite = function _hook_afterModuleWrite(){return(
{ name: 'afterModuleWrite', compose: 'join', sep: '', onThrow: 'skip' }
)};
const _rc5st_ruleFixture = function _rc5_ruleFixture(runtime){return(
Object.assign(
// Module source for the rule tests: cells as [name, inputs, function text]; imports as [module, name].
(cells, imports = []) => cells.map(([n, , fn]) => 'const _' + n + ' = ' + fn + ';').join('\n') + `
export default function define(runtime, observer) {
  const main = runtime.module();
` + [...new Set(imports.map(([m]) => m))].map(m => '  main.define("module ' + m + '", async () => runtime.module((await import("' + m + '")).default));').join('\n') + '\n' +
  imports.map(([m, n]) => '  main.define("' + n + '", ["module ' + m + '", "@variable"], (_, v) => v.import("' + n + '", _));').join('\n') + '\n' +
  cells.map(([n, deps]) => '  main.variable(observer("' + n + '")).define("' + n + '", ' + JSON.stringify(deps) + ', _' + n + ').pid = "_' + n + '";').join('\n') + `
  return main;
}
`,
{
  // scratch(rule, tag, fn) runs fn(name), where name(x) is a module id for this run, then takes those modules off
  // the page so a test's module is not saved with the notebook. A write recomputes applyLib and so every cell
  // here: one run per (tag, check text) is kept, or a test that writes would rerun itself without end.
  runs: new Map(),
  queue: Promise.resolve(),  // one at a time: the page shows this module, so every test cell starts at once
  // Off unless asked for: this module is shown on the page, so its cells run in every reader's notebook, and a
  // test that writes modules there puts them in front of the model and in the saved file.
  allow: false,
  scratch(rule, tag, fn) {
    if (!this.allow) return 'not run: this test applies modules to the page. tools/robocoop-5/rule-tests-browser.mjs runs it';
    const key = tag + '|' + String(rule.check);
    if (this.runs.has(key)) return this.runs.get(key);
    const ids = new Map();
    const stamp = Math.random().toString(36).slice(2, 8);
    const name = x => ids.get(x) ?? (ids.set(x, '@rc5-test/' + x + '-' + stamp), ids.get(x));
    const run = (this.queue = this.queue.then(() => {}, () => {})).then(async () => {
      try { return await fn(name); }
      finally {
        for (const n of ids.values()) {
          const m = runtime.mains.get(n);
          if (!m) continue;
          runtime.mains.delete(n);
          for (const v of [...runtime._variables]) if (v._module === m && v._type === 1) v.delete();
        }
      }
    });
    this.queue = run;
    this.runs.set(key, run);
    return run;
  }
})
)};
const _rc5st_rule_afterModuleWrite_probe = function _rule_afterModuleWrite_probe(applyLib){return(
{
  id: 'probe', hook: 'afterModuleWrite', order: 10,
  evidence: { run: '20260928-0847-m14', what: 'an anonymous chart errored while the write said "✓ all cells compute"' },
  check: async ({ id, src, watchBus }) => {
    const probe = await applyLib.probeAndWatch(id, watchBus);
    // a rejection nobody awaits is reported a task after it happens; give the first compute's a moment
    await new Promise(r => setTimeout(r, 50));
    return applyLib.probeStatus(probe, id, src);
  }
}
)};
const _rc5st_doc_rule_afterModuleWrite_probe = function _doc_rule_afterModuleWrite_probe(md){return(
md`**\`rule_afterModuleWrite_probe\`** (order 10). Computes every cell of the written module, starts watching them on the session's bus, and reports which compute, which error and why, and the first values. It also carries the notes read from the same probe: argument count against declared inputs, binding by position, declared functions no cell uses.`
)};
const _rc5st_test_probe_fires = async function _test_rule_probe_fires(rule_afterModuleWrite_probe,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_probe, 'probe-fires', async name => {
    const id = name('probe-fires');
    const r = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 1'], ['b', ['a'], 'a => a.missing.deeper']]));
    if (!r.ok || !/1 of 2 cells? |\u26A0|error/i.test(r.msg) || !/b/.test(r.msg)) throw new Error('got ' + r.msg);
    const direct = await rule_afterModuleWrite_probe.check({ id, src: '' });
    if (!direct || !r.msg.includes(direct.slice(0, 40))) throw new Error('the rule text is not in the write report: ' + direct);
    return direct.slice(0, 80);
  });
};
const _rc5st_test_probe_silent = async function _test_rule_probe_silent(rule_afterModuleWrite_probe,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_probe, 'probe-silent', async name => {
    const off = await applyLib.applyModuleSrc(name('probe-silent'), 'const x = 1;');
    if (off.ok || /compute/.test(off.msg)) throw new Error('reported on a write that did not apply: ' + off.msg);
    return 'silent';
  });
};
const _rc5st_rule_afterModuleWrite_removed_cells = function _rule_afterModuleWrite_removed_cells(applyLib){return(
{
  id: 'removed_cells', hook: 'afterModuleWrite', order: 20, phase: 2,
  evidence: { run: '20260928-0847-m20', what: 'a tidy-up deleted test_breakpoints as "nothing depended on it" under "✓ values unchanged"' },
  check: ({ id, beforeCells }) => applyLib.removedStatus(beforeCells, applyLib.cellsByPid(id))
}
)};
const _rc5st_doc_rule_afterModuleWrite_removed_cells = function _doc_rule_afterModuleWrite_removed_cells(md){return(
md`**\`rule_afterModuleWrite_removed_cells\`** (order 20). Names the cells a write removed, matched by pid so a rename is not a removal, and flags the two kinds that having no dependents does not make unused: a test cell and a cell that displays something. Evaluated last (\`phase: 2\`), as it was before it was a rule.`
)};
const _rc5st_test_removed_cells_fires = async function _test_rule_removed_cells_fires(rule_afterModuleWrite_removed_cells,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_removed_cells, 'removed_cells-fires', async name => {
    const id = name('removed-fires');
    await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 1'], ['test_a', ['a'], 'a => a']]));
    // This applyLib holds the module list from before the first write, so its second write would take the
    // module for new and pass no beforeCells. The rule is given them here; the whole path is in the oracle evals.
    const beforeCells = applyLib.cellsByPid(id);
    const r = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 1']]));
    const msg = r.ok ? rule_afterModuleWrite_removed_cells.check({ id, beforeCells }) : r.msg;
    if (!msg || !msg.startsWith(' \xB7 removed 1 cell: test_a') || !msg.includes('TEST cell')) throw new Error('got ' + msg);
    return 'removed 1 cell: test_a';
  });
};
const _rc5st_test_removed_cells_silent = async function _test_rule_removed_cells_silent(rule_afterModuleWrite_removed_cells,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_removed_cells, 'removed_cells-silent', async name => {
    const id = name('removed-silent');
    await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 1']]));
    const r = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 2']]));
    if (!r.ok || / removed \d+ cell/.test(r.msg)) throw new Error('got ' + r.msg);
    if (rule_afterModuleWrite_removed_cells.check({ id, beforeCells: null })) throw new Error('fired on a new module');
    return 'silent';
  });
};
const _rc5st_rule_afterModuleWrite_value_diff = function _rule_afterModuleWrite_value_diff(applyLib){return(
{
  id: 'value_diff', hook: 'afterModuleWrite', order: 25, phase: 1,
  evidence: { run: '20260928-0847-m12', what: 'a rename re-bound a chart\'s inputs and the report said "✓ values unchanged"' },
  check: async ({ id, before }) => applyLib.valueDiffStatus(before, await applyLib.snapshotValues(id))
}
)};
const _rc5st_doc_rule_afterModuleWrite_value_diff = function _doc_rule_afterModuleWrite_value_diff(md){return(
md`**\`rule_afterModuleWrite_value_diff\`** (order 25). Compares what each kept cell shows before and after the write, at the current control settings, and says either that nothing changed or which cells did and where. It is evaluated after the other rules (\`phase: 1\`) so that cells have had time to compute, and placed second in the report.`
)};
const _rc5st_test_value_diff_fires = async function _test_rule_value_diff_fires(rule_afterModuleWrite_value_diff,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_value_diff, 'value_diff-fires', async name => {
    const id = name('diff-fires');
    await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 1'], ['b', ['a'], 'a => a + 1']]));
    const r = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 5'], ['b', ['a'], 'a => a + 1']]));
    if (!r.ok || !/this write CHANGED what \d+ of \d+ kept cells/.test(r.msg)) throw new Error('got ' + r.msg);
    return r.msg.match(/this write CHANGED[^:]*/)[0];
  });
};
const _rc5st_test_value_diff_silent = async function _test_rule_value_diff_silent(rule_afterModuleWrite_value_diff,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_value_diff, 'value_diff-silent', async name => {
    const id = name('diff-silent');
    const first = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['a', [], '() => 1']]));
    if (!first.ok || /CHANGED what|values unchanged/.test(first.msg)) throw new Error('compared a module that did not exist before: ' + first.msg);
    if (await rule_afterModuleWrite_value_diff.check({ id, before: null })) throw new Error('fired with no snapshot from before');
    return 'silent';
  });
};
const _rc5st_rule_afterModuleWrite_downstream = function _rule_afterModuleWrite_downstream(applyLib){return(
{
  id: 'downstream', hook: 'afterModuleWrite', order: 30,
  evidence: { run: null, what: 'no run is cited in the source; write-feedback-check.mjs holds the case (cross-module-downstream)' },
  check: ({ id }) => applyLib.downstreamStatus(id)
}
)};
const _rc5st_doc_rule_afterModuleWrite_downstream = function _doc_rule_afterModuleWrite_downstream(md){return(
md`**\`rule_afterModuleWrite_downstream\`** (order 30). Reports the cells in other modules that read the written module's cells: their value after the write, or their error. Up to 12 are listed.`
)};
const _rc5st_test_downstream_fires = async function _test_rule_downstream_fires(rule_afterModuleWrite_downstream,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_downstream, 'downstream-fires', async name => {
    const up = name('down-up'), down = name('down-reader');
    await applyLib.applyModuleSrc(up, rc5_ruleFixture([['a', [], '() => 1']]));
    await applyLib.applyModuleSrc(down, rc5_ruleFixture([['twice', ['a'], 'a => a * 2']], [[up, 'a']]));
    const r = await applyLib.applyModuleSrc(up, rc5_ruleFixture([['a', [], '() => 21']]));
    if (!r.ok || !r.msg.includes(' \xB7 downstream recomputed: ') || !/twice=42/.test(r.msg)) throw new Error('got ' + r.msg);
    return r.msg.match(/downstream recomputed: [^\xB7]*/)[0].trim();
  });
};
const _rc5st_test_downstream_silent = async function _test_rule_downstream_silent(rule_afterModuleWrite_downstream,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_downstream, 'downstream-silent', async name => {
    const r = await applyLib.applyModuleSrc(name('down-silent'), rc5_ruleFixture([['a', [], '() => 1']]));
    if (!r.ok || /downstream recomputed/.test(r.msg)) throw new Error('got ' + r.msg);
    return 'silent';
  });
};
const _rc5st_rule_afterModuleWrite_structure = function _rule_afterModuleWrite_structure(applyLib){return(
{
  id: 'structure', hook: 'afterModuleWrite', order: 40,
  evidence: { run: 'm16', what: 'a cell holding one literal (inline CSV) was told "SPLIT data" on every write; such cells are exempt' },
  limits: [{ limit: 'a cell below maintainability index 65 is reported', override: 'advice, not a refusal; reported only for cells the write changed' }],
  check: ({ id, beforeCells }) => {
    if (!beforeCells) return applyLib.structureStatus(id);
    const changed = new Set();
    for (const [pid, c] of applyLib.cellsByPid(id)) if (beforeCells.get(pid)?.def !== c.def) changed.add(c.label);
    return applyLib.structureStatus(id, changed);
  }
}
)};
const _rc5st_doc_rule_afterModuleWrite_structure = function _doc_rule_afterModuleWrite_structure(md){return(
md`**\`rule_afterModuleWrite_structure\`** (order 40). Reports the module's cell count and its least maintainable cell (maintainability index, lines, cyclomatic complexity from \`@tomlarkworthy/code-metrics\`), and asks for a split when a cell the write changed falls below MI 65. A low cell the write left alone is named and not complained about (since 2026-10-04; before, every write to a module holding one large cell was told to split it). The metrics module is fetched when first needed, so the rule is silent when it cannot be loaded, including offline.`
)};
const _rc5st_test_structure_fires = async function _test_rule_structure_fires(rule_afterModuleWrite_structure,applyLib,rc5_ruleFixture)
{
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_structure, 'structure-fires', async name => {
    const big = '() => { let n = 0; ' + Array.from({ length: 40 }, (_, i) => 'if (n % ' + (i + 2) + ' === 0) { n += ' + i + '; } else if (n > ' + i + ') { n -= 1; }').join(' ') + ' return n; }';
    const r = await applyLib.applyModuleSrc(name('structure-fires'), rc5_ruleFixture([['big', [], big]]));
    if (!r.ok) throw new Error('got ' + r.msg);
    // the rule is silent without the metrics module (offline); only then is a missing line not a failure
    const metrics = await applyLib.structureStatus(name('structure-fires'));
    if (metrics === '') return 'metrics module not loadable here: the rule is silent, as it is offline';
    if (!r.msg.includes(' \xB7 metrics: 1 cell, worst big MI=') || !/below MI 65/.test(r.msg)) throw new Error('got ' + r.msg);
    return r.msg.match(/metrics: [^\xB7]*/)[0].trim();
  });
};
const _rc5st_test_structure_silent = async function _test_rule_structure_silent(rule_afterModuleWrite_structure,applyLib,rc5_ruleFixture)
{
  if (await rule_afterModuleWrite_structure.check({ id: '@rc5-test/no-such-module' })) throw new Error('fired for a module that does not exist');
  // a low-MI cell that was already there is not this write's business: only `small` changes in the second write
  return rc5_ruleFixture.scratch(rule_afterModuleWrite_structure, 'structure-silent', async name => {
    const big = '() => { let n = 0; ' + Array.from({ length: 40 }, (_, i) => 'if (n % ' + (i + 2) + ' === 0) { n += ' + i + '; } else if (n > ' + i + ') { n -= 1; }').join(' ') + ' return n; }';
    const id = name('structure-silent');
    const first = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['big', [], big], ['small', [], '() => 1']]));
    if (!first.ok) throw new Error('got ' + first.msg);
    if ((await applyLib.structureStatus(id)) === '') return 'metrics module not loadable here: the rule is silent, as it is offline';
    // as in the removed-cells test: this cell's applyLib predates the scratch module, so the rule is given the snapshot
    const beforeCells = applyLib.cellsByPid(id);
    const r = await applyLib.applyModuleSrc(id, rc5_ruleFixture([['big', [], big], ['small', [], '() => 2']]));
    if (!r.ok) throw new Error('got ' + r.msg);
    const msg = await rule_afterModuleWrite_structure.check({ id, beforeCells });
    if (/SPLIT/.test(msg) || !/no cell this write changed is below MI 65 \u2713 \(1 already was: big/.test(msg)) throw new Error('got ' + msg.slice(0, 200));
    return 'silent';
  });
};
const _rc5st_rule_network_hint = function _rule_afterTool_network_hint(){return(
(() => {
  // A network failure reaches the page as one message whatever the cause
  const netFail = /Failed to fetch(?! dynamically)|NetworkError when attempting to fetch|TypeError: Load failed/;
  const netHint = ' \xB7 \u24D8 the browser does not say why a fetch failed: no CORS header, a server down or erroring (5xx), DNS and offline all give this same message. Do not name a cause to the user unless you checked it (another URL on the same host, navigator.onLine).';
  return {
    id: 'network_hint', hook: 'afterTool', order: 10,
    evidence: { run: '20260929-0620-m44', what: 'an HTTP 522 was reported to the user as "blocks CORS"' },
    check: ({ result }) => result && typeof result.output === 'string' && netFail.test(result.output) && !result.output.includes(netHint)
      ? { ...result, output: result.output + netHint }
      : null
  };
})()
)};
const _rc5st_doc_rule_network_hint = function _doc_rule_afterTool_network_hint(md){return(
md`**\`rule_afterTool_network_hint\`** (order 10). Appends one sentence to any tool result that holds the browser's fetch-failure message. The browser gives that same message for a missing CORS header, a server error, DNS and being offline, and the model named a cause it had not checked.`
)};
const _rc5st_test_network_hint_fires = function _test_rule_network_hint_fires(rule_afterTool_network_hint)
{
  const r = rule_afterTool_network_hint.check({ name: 'eval_js', args: {}, result: { title: 'eval_js', output: 'TypeError: Failed to fetch' } });
  if (!r || !r.output.startsWith('TypeError: Failed to fetch \xB7 \u24D8 the browser does not say why a fetch failed') || r.title !== 'eval_js') throw new Error('got ' + JSON.stringify(r));
  return r.output.slice(0, 60);
};
const _rc5st_test_network_hint_silent = function _test_rule_network_hint_silent(rule_afterTool_network_hint)
{
  const quiet = (output, why) => { if (rule_afterTool_network_hint.check({ name: 'eval_js', args: {}, result: { output } }) !== null) throw new Error('fired on ' + why); };
  quiet('42', 'a result with no failure');
  quiet('TypeError: Failed to fetch dynamically imported module', 'a failed import, which is not a fetch');
  const once = rule_afterTool_network_hint.check({ name: 'eval_js', args: {}, result: { output: 'NetworkError when attempting to fetch resource.' } });
  quiet(once.output, 'a result that already carries the sentence');
  if (rule_afterTool_network_hint.check({ name: 'eval_js', args: {}, result: null }) !== null) throw new Error('fired on no result');
  return 'silent';
};
const _rc5st_srctoolsRules = function _srctoolsRules(registerRule,unregisterRule,invalidation,rule_afterTool_network_hint,rule_afterModuleWrite_probe,rule_afterModuleWrite_removed_cells,rule_afterModuleWrite_value_diff,rule_afterModuleWrite_downstream,rule_afterModuleWrite_structure)
{
  const rules = [rule_afterTool_network_hint, rule_afterModuleWrite_probe, rule_afterModuleWrite_removed_cells, rule_afterModuleWrite_value_diff, rule_afterModuleWrite_downstream, rule_afterModuleWrite_structure].map(r => ({ ...r }));  // fresh objects per run: the late unregister below must not remove this run's successor
  rules.forEach(r => registerRule(r));
  // These cells recompute on every module write, and a write reads the rules just after it applies: the next
  // run replaces by key, and only a rule nobody re-registered goes (as hostSetup does for tools).
  invalidation.then(() => setTimeout(() => rules.forEach(r => unregisterRule(r)), 1000));
  return rules.map(r => r.hook + ':' + r.id);
};
const _1nb19yl = function _hostSetup(valueTools,fileTools,registerTool,invalidation,unregisterTool,srctoolsRules)
{
  srctoolsRules;  // this module's rules are registered whenever its tools are
  // fresh objects per run: a later run's registration must never be mistaken for this run's
  const tools = [
    ...valueTools,
    ...fileTools
  ].map(t => ({ ...t }));
  tools.forEach(t => registerTool(t));
  // Every write recomputes fileTools; removing eagerly left steps a partial tool list ("unknown tool
  // edit_file", e9 2026-09-27). The next run replaces by id; only tools nobody re-registered go.
  invalidation.then(() => setTimeout(() => tools.forEach(t => unregisterTool(t.id, t)), 1000));
  return tools.map(t => t.id);
};
const _55ati1 = function _watchTable(html,rc5_watchBuses,invalidation)
{
  const wrap = html`<div></div>`;
  const render = () => {
    const list = [...rc5_watchBuses].flatMap(b => b.list());
    if (!list.length) {
      wrap.replaceChildren(html`<div style="font:11px ui-monospace,Menlo,monospace;color:#6e7681">no active watches</div>`);
      return;
    }
    wrap.replaceChildren(html`<table style="font:11px ui-monospace,Menlo,monospace;border-collapse:collapse;width:100%">
      <thead><tr><th style="text-align:left;color:#6e7681;font-weight:400">watch</th><th style="text-align:left;color:#6e7681;font-weight:400">value</th></tr></thead>
      <tbody>${ list.map(w => html`<tr><td style="padding-right:8px;color:#7ee787;white-space:nowrap">${ w.label }</td><td style="color:#c9d1d9">${ String(w.last ?? '').slice(0, 80) }</td></tr>`) }</tbody>
    </table>`);
  };
  render();
  const t = setInterval(render, 1000);
  invalidation.then(() => clearInterval(t));
  return wrap;
};
const _115mvzc = function _11(html,hostSetup,watchTable,$0){return(
html`<div style="font:12px ui-monospace,Menlo,monospace;color:#7ee787;display:flex;flex-direction:column;gap:6px">
    <div>● srctools active — no shell: /src rides on each module's define function, /local-disk is a mounted folder</div>
    <div style="color:#8b949e">tools: ${ hostSetup.join(', ') } · /src = byte-stable editable modules, /notebook = canonical (synthesized), /content = raw blocks + attachments (read direct), /local-disk = the user's folder (real files)</div>
    ${ $0 }
    ${ watchTable }
  </div>`
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));  
  main.define("module @tomlarkworthy/file-sync", async () => runtime.module((await import("/@tomlarkworthy/file-sync.js?v=4")).default));  
  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));  
  main.define("module @tomlarkworthy/module-map", async () => runtime.module((await import("/@tomlarkworthy/module-map.js?v=4")).default));
  main.define("module @tomlarkworthy/lopepage-urls", async () => runtime.module((await import("/@tomlarkworthy/lopepage-urls.js?v=4")).default));  
  main.define("module @tomlarkworthy/robocoop-5-core", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-core.js?v=4")).default));  
  main.define("module @tomlarkworthy/robocoop-5-tools", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-tools.js?v=4")).default));  
  main.define("module @tomlarkworthy/summarizejs", async () => runtime.module((await import("/@tomlarkworthy/summarizejs.js?v=4")).default));  
  main.define("module @tomlarkworthy/fileattachments", async () => runtime.module((await import("/@tomlarkworthy/fileattachments.js?v=4")).default));  
  main.define("module @tomlarkworthy/local-disk", async () => runtime.module((await import("/@tomlarkworthy/local-disk.js?v=4")).default));
  main.define("module @tomlarkworthy/markdown-wiki", async () => runtime.module((await import("/@tomlarkworthy/markdown-wiki.js?v=4")).default));
  main.define("module @tomlarkworthy/ui-testing", async () => runtime.module((await import("/@tomlarkworthy/ui-testing.js?v=4")).default));
  main.define("ui_set", ["module @tomlarkworthy/ui-testing", "@variable"], (_, v) => v.import("set", "ui_set", _));
  main.define("ui_settle", ["module @tomlarkworthy/ui-testing", "@variable"], (_, v) => v.import("settle", "ui_settle", _));  
  $def("_yyrxg4", null, ["md"], _yyrxg4);  
  $def("_76otvk", "cellHelpers", ["currentModules","runtime"], _76otvk);  
  $def("_19x8b93", "rc5_store", [], _19x8b93);  
  $def("_o37ix1", "pathLib", ["currentModules","runtime","rc5_store","all_module_files","exportModuleJS","importShim","localDisk","cellHelpers"], _o37ix1);  
  $def("_1e7rc5x", "srcContext", ["rc5_store","cellHelpers"], _1e7rc5x);
  $def("_rc5uncaught", "uncaughtLog", ["invalidation","runtime"], _rc5uncaught);
  $def("_190yjiu", "applyLib", ["jbApply","currentModules","runtime","probeDefine","createModule","cellHelpers","summarizeJS","rc5_watchBus","observe","srcContext","descendants","location","navigate","rc5_store","uncaughtLog","acorn","rulesView","runHook","hook_afterModuleWrite"], _190yjiu);
  $def("_rc5st_doc_valueTools", null, ["md"], _rc5st_doc_valueTools);
  $def("_rc5st_valueLib", "valueLib", ["cellHelpers","observe","summarizeJS","localDisk","ui_set","ui_settle","uncaughtLog"], _rc5st_valueLib);
  $def("_rc5st_tool_inspect_value", "tool_inspect_value", ["valueLib","defineTool","srcContext"], _rc5st_tool_inspect_value);
  $def("_rc5st_tool_list_values", "tool_list_values", ["valueLib","defineTool"], _rc5st_tool_list_values);
  $def("_rc5st_tool_eval_js", "tool_eval_js", ["valueLib","defineTool","srcContext"], _rc5st_tool_eval_js);
  $def("_rc5st_tool_watch_variable", "tool_watch_variable", ["valueLib","observe","defineTool","rc5_watchBus","srcContext"], _rc5st_tool_watch_variable);
  $def("_rc5st_tool_unwatch_variable", "tool_unwatch_variable", ["valueLib","defineTool","rc5_watchBus"], _rc5st_tool_unwatch_variable);
  $def("_rc5st_tool_try_control", "tool_try_control", ["valueLib","defineTool","ui_set","ui_settle"], _rc5st_tool_try_control);
  $def("_ual70b", "valueTools", ["tool_inspect_value","tool_list_values","tool_eval_js","tool_try_control","tool_watch_variable","tool_unwatch_variable"], _ual70b);
  $def("_rc5newTrigger", "newTriggerMatch", [], _rc5newTrigger);
  $def("_rc5punct", "punctuationMatch", [], _rc5punct);
  $def("_rc5st_doc_fileTools", null, ["md"], _rc5st_doc_fileTools);
  $def("_rc5st_fileLib", "fileLib", ["pathLib","applyLib","rc5_store","cellHelpers","wiki_triggers","newTriggerMatch"], _rc5st_fileLib);
  $def("_rc5st_tool_read_file", "tool_read_file", ["fileLib","defineTool","localDisk","uncaughtLog"], _rc5st_tool_read_file);
  $def("_rc5st_tool_write_file", "tool_write_file", ["fileLib","pathLib","defineTool","rc5_store","localDisk"], _rc5st_tool_write_file);
  $def("_rc5st_tool_edit_file", "tool_edit_file", ["fileLib","defineTool","rc5_store","localDisk","punctuationMatch"], _rc5st_tool_edit_file);
  $def("_rc5st_tool_glob", "tool_glob", ["fileLib","defineTool"], _rc5st_tool_glob);
  $def("_rc5st_tool_grep", "tool_grep", ["fileLib","defineTool"], _rc5st_tool_grep);
  $def("_rc5st_tool_view_image", "tool_view_image", ["fileLib","pathLib","defineTool"], _rc5st_tool_view_image);
  $def("_rc5st_tool_attach_file", "tool_attach_file", ["fileLib","pathLib","defineTool","cellHelpers","setFileAttachment","localDisk"], _rc5st_tool_attach_file);
  $def("_rc5st_tool_request_files", "tool_request_files", ["fileLib","defineTool","cellHelpers","setFileAttachment","tool_write_file"], _rc5st_tool_request_files);
  $def("_6aumvx", "fileTools", ["tool_read_file","tool_write_file","tool_edit_file","tool_glob","tool_grep","tool_view_image","tool_attach_file","tool_request_files"], _6aumvx);
  $def("_qc0bl", "rc5_host", ["rc5_store","applyLib","pathLib","exportModuleJS","mountLocalDisk"], _qc0bl);  
  $def("_rc5st_doc_afterModuleWrite", null, ["md"], _rc5st_doc_afterModuleWrite);
  $def("_rc5st_hook_afterModuleWrite", "hook_afterModuleWrite", [], _rc5st_hook_afterModuleWrite);
  $def("_rc5st_ruleFixture", "rc5_ruleFixture", ["runtime"], _rc5st_ruleFixture);
  $def("_rc5st_rule_afterModuleWrite_probe", "rule_afterModuleWrite_probe", ["applyLib"], _rc5st_rule_afterModuleWrite_probe);
  $def("_rc5st_doc_rule_afterModuleWrite_probe", null, ["md"], _rc5st_doc_rule_afterModuleWrite_probe);
  $def("_rc5st_test_probe_fires", "test_rule_probe_fires", ["rule_afterModuleWrite_probe","applyLib","rc5_ruleFixture"], _rc5st_test_probe_fires);
  $def("_rc5st_test_probe_silent", "test_rule_probe_silent", ["rule_afterModuleWrite_probe","applyLib","rc5_ruleFixture"], _rc5st_test_probe_silent);
  $def("_rc5st_rule_afterModuleWrite_removed_cells", "rule_afterModuleWrite_removed_cells", ["applyLib"], _rc5st_rule_afterModuleWrite_removed_cells);
  $def("_rc5st_doc_rule_afterModuleWrite_removed_cells", null, ["md"], _rc5st_doc_rule_afterModuleWrite_removed_cells);
  $def("_rc5st_test_removed_cells_fires", "test_rule_removed_cells_fires", ["rule_afterModuleWrite_removed_cells","applyLib","rc5_ruleFixture"], _rc5st_test_removed_cells_fires);
  $def("_rc5st_test_removed_cells_silent", "test_rule_removed_cells_silent", ["rule_afterModuleWrite_removed_cells","applyLib","rc5_ruleFixture"], _rc5st_test_removed_cells_silent);
  $def("_rc5st_rule_afterModuleWrite_value_diff", "rule_afterModuleWrite_value_diff", ["applyLib"], _rc5st_rule_afterModuleWrite_value_diff);
  $def("_rc5st_doc_rule_afterModuleWrite_value_diff", null, ["md"], _rc5st_doc_rule_afterModuleWrite_value_diff);
  $def("_rc5st_test_value_diff_fires", "test_rule_value_diff_fires", ["rule_afterModuleWrite_value_diff","applyLib","rc5_ruleFixture"], _rc5st_test_value_diff_fires);
  $def("_rc5st_test_value_diff_silent", "test_rule_value_diff_silent", ["rule_afterModuleWrite_value_diff","applyLib","rc5_ruleFixture"], _rc5st_test_value_diff_silent);
  $def("_rc5st_rule_afterModuleWrite_downstream", "rule_afterModuleWrite_downstream", ["applyLib"], _rc5st_rule_afterModuleWrite_downstream);
  $def("_rc5st_doc_rule_afterModuleWrite_downstream", null, ["md"], _rc5st_doc_rule_afterModuleWrite_downstream);
  $def("_rc5st_test_downstream_fires", "test_rule_downstream_fires", ["rule_afterModuleWrite_downstream","applyLib","rc5_ruleFixture"], _rc5st_test_downstream_fires);
  $def("_rc5st_test_downstream_silent", "test_rule_downstream_silent", ["rule_afterModuleWrite_downstream","applyLib","rc5_ruleFixture"], _rc5st_test_downstream_silent);
  $def("_rc5st_rule_afterModuleWrite_structure", "rule_afterModuleWrite_structure", ["applyLib"], _rc5st_rule_afterModuleWrite_structure);
  $def("_rc5st_doc_rule_afterModuleWrite_structure", null, ["md"], _rc5st_doc_rule_afterModuleWrite_structure);
  $def("_rc5st_test_structure_fires", "test_rule_structure_fires", ["rule_afterModuleWrite_structure","applyLib","rc5_ruleFixture"], _rc5st_test_structure_fires);
  $def("_rc5st_test_structure_silent", "test_rule_structure_silent", ["rule_afterModuleWrite_structure","applyLib","rc5_ruleFixture"], _rc5st_test_structure_silent);
  $def("_rc5st_rule_network_hint", "rule_afterTool_network_hint", [], _rc5st_rule_network_hint);
  $def("_rc5st_doc_rule_network_hint", null, ["md"], _rc5st_doc_rule_network_hint);
  $def("_rc5st_test_network_hint_fires", "test_rule_network_hint_fires", ["rule_afterTool_network_hint"], _rc5st_test_network_hint_fires);
  $def("_rc5st_test_network_hint_silent", "test_rule_network_hint_silent", ["rule_afterTool_network_hint"], _rc5st_test_network_hint_silent);
  $def("_rc5st_srctoolsRules", "srctoolsRules", ["registerRule","unregisterRule","invalidation","rule_afterTool_network_hint","rule_afterModuleWrite_probe","rule_afterModuleWrite_removed_cells","rule_afterModuleWrite_value_diff","rule_afterModuleWrite_downstream","rule_afterModuleWrite_structure"], _rc5st_srctoolsRules);
  $def("_1nb19yl", "hostSetup", ["valueTools","fileTools","registerTool","invalidation","unregisterTool","srctoolsRules"], _1nb19yl);  
  $def("_55ati1", "watchTable", ["html","rc5_watchBuses","invalidation"], _55ati1);  
  $def("_115mvzc", null, ["html","hostSetup","watchTable","viewof localDiskHandle"], _115mvzc);  
  main.define("exportModuleJS", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("exportModuleJS", _));  
  main.define("probeDefine", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("probeDefine", _));  
  main.define("jbApply", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("jbApply", _));  
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));  
  main.define("createModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("createModule", _));  
  main.define("observe", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("observe", _));  
  main.define("importShim", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("importShim", _));  
  main.define("descendants", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("descendants", _));  
  main.define("currentModules", ["module @tomlarkworthy/module-map", "@variable"], (_, v) => v.import("currentModules", _));
  main.define("navigate", ["module @tomlarkworthy/lopepage-urls", "@variable"], (_, v) => v.import("navigate", _));  
  main.define("defineTool", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("defineTool", _));  
  main.define("registerTool", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("registerTool", _));  
  main.define("unregisterTool", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("unregisterTool", _));  
  main.define("rc5_watchBus", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("rc5_watchBus", _));  
  main.define("summarizeJS", ["module @tomlarkworthy/summarizejs", "@variable"], (_, v) => v.import("summarizeJS", _));  
  main.define("all_module_files", ["module @tomlarkworthy/fileattachments", "@variable"], (_, v) => v.import("all_module_files", _));  
  main.define("setFileAttachment", ["module @tomlarkworthy/fileattachments", "@variable"], (_, v) => v.import("setFileAttachment", _));
  main.define("localDisk", ["module @tomlarkworthy/local-disk", "@variable"], (_, v) => v.import("localDisk", _));
  main.define("mountLocalDisk", ["module @tomlarkworthy/local-disk", "@variable"], (_, v) => v.import("mountLocalDisk", _));
  main.define("viewof localDiskHandle", ["module @tomlarkworthy/local-disk", "@variable"], (_, v) => v.import("viewof localDiskHandle", _));
  main.define("rc5_watchBuses", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("rc5_watchBuses", _));
  main.define("rulesView", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("rulesView", _));
  main.define("runHook", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("runHook", _));
  main.define("registerRule", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("registerRule", _));
  main.define("unregisterRule", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("unregisterRule", _));
  main.define("wiki_triggers", ["module @tomlarkworthy/markdown-wiki", "@variable"], (_, v) => v.import("wiki_triggers", _));
  main.define("module @tomlarkworthy/acorn-8-11-3", async () => runtime.module((await import("/@tomlarkworthy/acorn-8-11-3.js?v=4")).default));
  main.define("acorn", ["module @tomlarkworthy/acorn-8-11-3", "@variable"], (_, v) => v.import("acorn", _));
  return main;
}
