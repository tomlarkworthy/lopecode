const _6s76fn = function _title(md){return(
md`# Sticky

Make any view remember its value through source rewriting.

~~~js
import {sticky} from '@tomlarkworthy/sticky'

viewof cutoff = sticky(Inputs.range([0, 2000], {label: "cutoff", value: 440}), 440)
~~~

\`sticky(view, remembered)\` wraps any Observable view — \`Inputs.range\`, a custom knob, a pattern grid — without the view participating. The second argument is the persistence slot: at build time, if present, it is applied as \`view.value\`. When the view fires an \`input\` event (the Observable convention; \`Generators.input\` listens for the same), sticky rewrites that slot to \`JSON.stringify(view.value)\` and swaps the cell's definition without recomputing the cell. The live view already embodies the value; only the source needs to catch up. Export and diff see the current value because it *is* source code. Code-change listeners (\`onCodeChange\`) are told of each write, so in a page with \`@tomlarkworthy/local-change-history\` the value also comes back after a reload without an export, and a drag adds one history entry per step.

The rewrite works on the cell's low-level representation: \`variable._definition\` is a plain JavaScript function, so its \`toString()\` is parsed with [acorn](https://observablehq.com/@tomlarkworthy/acorn-8-11-3), the slot argument's exact byte span is replaced, and the patched text is evaluated back into \`_definition\`. No decompile/compile round-trip: the commit is synchronous, only the literal changes (the rest of the cell keeps its formatting), and the sticky call is located by *identity* — the function's own position in \`variable._inputs\` names its local parameter — so import aliases work.

Rules:
- One sticky call per cell (the rewrite targets the first), made by the cell itself and not inside a helper function.
- Values must be JSON-serializable. Large or binary state (samples, buffers) belongs in file attachments, not here.
- The view must dispatch \`input\` when its value changes — the Observable convention, so any view that works with \`viewof\` already persists.

\`view.stickySource\` reads the cell back as Observable source, current literal included (\`viewof cutoff = sticky(Inputs.range(…), 440)\`), for a "copy cell" button. On new.observablehq.com this is the way to keep a value: there the rewrite changes the running definition but the site's editor never sees it (checked 2026-12-02 on [data-cell](https://observablehq.com/@tomlarkworthy/data-cell)). It reads \`viewof$x\`, notebook-kit's spelling, as \`viewof x\`, and turns the compiler's \`$0\` parameters back into \`viewof x\` and \`mutable x\`.`
)};
const _mj06m3 = function _sticky(runtime,acorn) {return (function sticky(view, remembered) {
    // a module that imports the view holds the same value; the cell to rewrite is the one that calls sticky
    const cellOf = () => {
      const holders = [...runtime._variables].filter(v => v._value === view);
      return holders.find(v => v._inputs.some(i => i?._value === sticky)) ?? holders[0];
    };
    if (remembered !== undefined) {
      try {
        view.value = remembered;
      } catch (e) {
        console.warn('sticky: could not apply remembered value', e);
      }
    }
    const commit = e => {
      // transient events (e.g. arranger scene playback) drive the view without
      // persisting: source keeps the author's resting state
      if (e && e.transient)
        return;
      try {
        const self = cellOf();
        if (!self)
          return;
        // not (yet) a cell value; nothing to persist to
        let serialized = JSON.stringify(view.value);
        if (serialized === undefined) {
          console.warn('sticky: value not JSON-serializable; not persisted');
          return;
        }
        // the module is embedded in an HTML script block: an end tag or comment
        // opener inside a string literal would end or corrupt that block
        serialized = serialized.replace(/<\//g, '<\\/').replace(/<!--/g, '\\x3C!--');
        // the compiled definition is plain JS: function _name(dep, ...) {return (...)}
        const src = self._definition.toString();
        const fnNode = acorn.parseExpressionAt(src, 0, { ecmaVersion: 'latest' });
        // this sticky function is one of the cell's inputs; its positional
        // parameter is the local name of the call (imports may alias it)
        const idx = self._inputs.findIndex(i => i?._value === sticky);
        const alias = idx >= 0 && fnNode.params?.[idx]?.name || 'sticky';
        const re = new RegExp('\\b' + alias + '\\s*\\(', 'g');
        let m, newSrc = null;
        while (m = re.exec(src)) {
          let node;
          try {
            node = acorn.parseExpressionAt(src, m.index, { ecmaVersion: 'latest' });
          } catch {
            continue;  // matched inside a string/comment; try the next occurrence
          }
          if (node.type !== 'CallExpression' || node.callee?.name !== alias)
            continue;
          const args = node.arguments;
          newSrc = args.length >= 2 ? src.slice(0, args[args.length - 1].start) + serialized + src.slice(args[args.length - 1].end) : src.slice(0, node.end - 1) + ', ' + serialized + src.slice(node.end - 1);
          break;
        }
        if (!newSrc || newSrc === src)
          return;
        let _fn;
        eval('_fn = ' + newSrc);
        // swap without a recompute: the live view already holds this value, so
        // recomputing would only rebuild identical DOM and lose focus/drag.
        // Inputs are untouched (a JSON literal has no dependencies); the runtime
        // reads _definition on the next compute and export decompiles it.
        self._definition = _fn;
        runtime._variables.add(self); // as define() does: onCodeChange watches this
      } catch (e) {
        console.warn('sticky: persist failed', e);
      }
    };
    // the cell as Observable source, current literal included, for "copy cell"
    if (!Object.getOwnPropertyDescriptor(view, 'stickySource'))
      Object.defineProperty(view, 'stickySource', {
        configurable: true,
        get() {
          const self = cellOf();
          if (!self)
            return undefined;
          const src = self._definition.toString();
          const fnNode = acorn.parseExpressionAt(src, 0, { ecmaVersion: 'latest' });
          const body = fnNode.body;
          const only = body.type === 'BlockStatement' && body.body.length === 1 && body.body[0].type === 'ReturnStatement' && body.body[0].argument;
          const node = only || body;
          // the compiler names a viewof/mutable input $N; map it back to its source spelling
          const spell = new Map();
          fnNode.params.forEach((p, i) => {
            const input = self._inputs[i]?._name?.replace(/^(viewof|mutable)\$/, '$1 ');
            if (p.type === 'Identifier' && /^\$\d+$/.test(p.name) && input)
              spell.set(p.name, input);
          });
          const edits = [];
          const walk = (n, parent, key) => {
            if (!n || typeof n.type !== 'string')
              return;
            if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && n.property.name === 'value' && spell.get(n.object.name)?.startsWith('mutable ')) {
              edits.push([n.start, n.end, spell.get(n.object.name)]);
              return;
            }
            if (n.type === 'Identifier' && spell.has(n.name)) {
              const isKey = (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent?.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand);
              if (!isKey)
                edits.push([n.start, n.end, parent?.type === 'Property' && parent.shorthand ? n.name + ': ' + spell.get(n.name) : spell.get(n.name)]);
              return;
            }
            for (const k of Object.keys(n)) {
              const c = n[k];
              if (Array.isArray(c))
                c.forEach(x => walk(x, n, k));
              else if (c && typeof c.type === 'string')
                walk(c, n, k);
            }
          };
          walk(node, null, null);
          let expr = src.slice(node.start, node.end);
          for (const [s, e, t] of edits.sort((a, b) => b[0] - a[0]))
            expr = expr.slice(0, s - node.start) + t + expr.slice(e - node.start);
          if (node.type === 'ObjectExpression')
            expr = '(' + expr + ')';
          // notebook-kit spells viewof x as viewof$x
          const name = self._name?.replace(/^(viewof|mutable)\$/, '$1 ');
          return name ? name + ' = ' + expr : expr;
        }
      });
    // 'input' is the Observable view convention. Nothing is written when the
    // literal already matches; every other tick is also announced (see above)
    view.addEventListener('input', commit);
    return view;
  });};
const _11a0udr = function _demo(md){return(
md`## Demo

Drag the slider: the cell's own source rewrites its second argument (open the cell editor to watch). Export and the value is in the file. The echo below proves reactivity is untouched.`
)};
const _8f9efz = function _stickyDemo(sticky,Inputs){return(
sticky(Inputs.range([
  0,
  100
], {
  label: 'sticky demo',
  step: 1,
  value: 50
}))
)};
const _1jf7i4k = (G, _) => G.input(_);
const _tstsrc = function _test_stickySource_is_cell_source($0){
  const s = $0.stickySource;
  if (!s || !s.startsWith("viewof stickyDemo = sticky(Inputs.range(")) throw new Error("got " + s);
  if (/\breturn\b/.test(s)) throw new Error("compiled wrapper leaked: " + s);
  return s.length + " chars";
};
const _tstimp = async function _test_write_reaches_the_owner_when_the_importer_loads_first(runtime,sticky,Inputs){
  const owner = runtime.module(), importer = runtime.module();
  const imported = importer.variable(true).import("viewof probe", owner);
  const own = owner.variable(true).define("viewof probe", ["sticky", "Inputs"],
    function _probe(sticky, Inputs) { return (sticky(Inputs.input(), 1)); });
  const deps = [owner.define("sticky", [], () => sticky), owner.define("Inputs", [], () => Inputs)];
  try {
    const view = await importer.value("viewof probe");
    view.value = 2;
    view.dispatchEvent(new Event("input"));
    const src = own._definition.toString();
    if (!src.includes("Inputs.input(), 2)")) throw new Error("owner not rewritten: " + src);
    if (!view.stickySource?.includes("Inputs.input(), 2)")) throw new Error("stickySource read another cell: " + view.stickySource);
    return src;
  } finally {
    for (const x of [imported, own, ...deps]) x.delete();
  }
};
const _tstocc = async function _test_write_is_announced_as_define_announces(runtime,sticky,Inputs){
  const m = runtime.module();
  const deps = [m.define("sticky", [], () => sticky), m.define("Inputs", [], () => Inputs)];
  const own = m.variable(true).define("viewof probe", ["sticky", "Inputs"],
    function _probe(sticky, Inputs) { return (sticky(Inputs.input(), 1)); });
  const set = runtime._variables, add = set.add, announced = [];
  try {
    const view = await m.value("viewof probe");
    view.value = 2;
    // watched for this one synchronous write, so cells that other tests add cannot stand in for it
    set.add = v => { announced.push(v._definition.toString()); return add.call(set, v); };
    try { view.dispatchEvent(new Event("input")); } finally { set.add = add; }
    if (!announced.some(s => s.includes("Inputs.input(), 2)"))) throw new Error("announced: " + JSON.stringify(announced));
    return "announced with the new definition";
  } finally {
    for (const x of [own, ...deps]) x.delete();
  }
};
const _tstref = async function _test_stickySource_spells_viewof_and_mutable(runtime,sticky,Inputs){
  const m = runtime.module();
  const a = m.define("viewof a", [], () => Inputs.range([0, 1]));
  const b = m.define("mutable b", [], () => ({ value: 2 }));
  const v = m.variable(true).define("viewof probe", ["viewof a", "mutable b"],
    function _probe($0, $1) { return (sticky(Inputs.range([0, 9], { value: $0.value + $1.value }), 1)); });
  try {
    await m.value("viewof probe");
    const want = "viewof probe = sticky(Inputs.range([0, 9], { value: viewof a.value + mutable b }), 1)";
    const got = (await m.value("viewof probe")).stickySource;
    if (got !== want) throw new Error("got " + got);
    return got;
  } finally {
    for (const x of [v, a, b]) x.delete();
  }
};
const _1s73v7f = function _stickyDemoEcho(stickyDemo){return(
`stickyDemo = ${ stickyDemo }`
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));  
  main.define("module @tomlarkworthy/acorn-8-11-3", async () => runtime.module((await import("/@tomlarkworthy/acorn-8-11-3.js?v=4")).default));  
  $def("_6s76fn", "title", ["md"], _6s76fn);  
  $def("_mj06m3", "sticky", ["runtime","acorn"], _mj06m3);  
  $def("_11a0udr", "demo", ["md"], _11a0udr);  
  $def("_8f9efz", "viewof stickyDemo", ["sticky","Inputs"], _8f9efz);  
  $def("_1jf7i4k", "stickyDemo", ["Generators","viewof stickyDemo"], _1jf7i4k);  
  $def("_1s73v7f", "stickyDemoEcho", ["stickyDemo"], _1s73v7f);
  $def("_tstsrc", "test_stickySource_is_cell_source", ["viewof stickyDemo"], _tstsrc);
  $def("_tstimp", "test_write_reaches_the_owner_when_the_importer_loads_first", ["runtime","sticky","Inputs"], _tstimp);
  $def("_tstocc", "test_write_is_announced_as_define_announces", ["runtime","sticky","Inputs"], _tstocc);
  $def("_tstref", "test_stickySource_spells_viewof_and_mutable", ["runtime","sticky","Inputs"], _tstref);  
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));  
  main.define("acorn", ["module @tomlarkworthy/acorn-8-11-3", "@variable"], (_, v) => v.import("acorn", _));
  return main;
}
