const _2b0oex = function _1(md){return(
md`# UI testing

Helpers for driving views from \`test_*\` cells, with \`expect\` from [@tomlarkworthy/testing](#open=@tomlarkworthy/testing).

A test depends on the \`viewof\` it drives, never on the value cell downstream, so it does not re-run itself. Wrap the body in \`ui.scenario\`: scenarios run one at a time, and every view the driver writes is put back afterwards.

~~~js
test_rate_drives_total = ui.scenario(async (t) => {
  const total = await t.set(viewof rate, 0.5, "total");
  expect(total).toBeCloseTo(1.5);
})
~~~

| call | does |
|---|---|
| \`t.set(view, value, [cell])\` | writes the view the way a user would (value + the event a \`viewof\` listens for), then returns the value of \`cell\` once the runtime is idle |
| \`t.click(el, [cell])\` | clicks, then reads \`cell\` |
| \`ui.byLabel("Rate", root?)\` | the Inputs form whose \`<label>\` reads Rate |
| \`ui.byText("Go", root?)\` | a button or link by its visible text |
| \`ui.value(cell, {of: el})\` | current value of a cell, scoped to the module that owns \`el\` |
| \`ui.settle()\` | resolves when the runtime has been idle for two macrotasks |
| \`t.scenario(fn)\` | a nested scenario; never call \`ui.scenario\` inside one, it queues behind itself |
| \`ui.can\` | what this environment can actually do: \`layout\`, \`dragData\`, \`pointer\`, \`keyboard\` |

\`ui.scenario(fn, {requires: ["layout"]})\` resolves to a \`skipped:\` string instead of running when a
capability is missing. \`ui.can\` is measured at boot, not inferred from the constructors that exist:
a headless DOM defines \`DragEvent\` and \`getBoundingClientRect\` and still reports every box as
0×0 and drops the \`dataTransfer\` off a synthetic drag. A scenario that asserts on geometry it
never measured reports a failure that says nothing about the code under test.

Cell names are resolved in the module that owns the element passed as \`of\` (the \`viewof\` whose value it is, or the visualizer node it sits in). An ambiguous name without a scope is an error, not a guess.

Why "idle then read" rather than "next fulfilment": attaching an observer to an unobserved cell dirties it, and the runtime fulfils it once with the old inputs before the new value propagates. And a \`viewof\` value cell is a generator whose version never advances on a yield.

Every wait is bounded. A cell whose promise never settles is wedged for the rest of the session, because the runtime chains each recompute on the previous promise; redefining the cell does not help, only deleting it does.
`
)};
const _3gs1o6 = function _ui(base,scenario,ui_capabilities){return(
{...base, scenario, can: ui_capabilities}
)};
const _1yve19y = function _base(byLabel,byText,set,click,next,value,settle,serial,findVariable,ownerModule){return(
{byLabel, byText, set, click, next, value, settle, serial, findVariable, ownerModule}
)};
const _1mif4u8 = function _scenario(ui_capabilities,serial,runScenario){return(
(fn, opts = {}) => {
  // A scenario the environment cannot drive must say so, not fail an assertion about
  // geometry that was never measured. `requires` names capabilities from `ui.can`.
  const missing = (opts.requires ?? []).filter((c) => !ui_capabilities[c]);
  if (missing.length) return Promise.resolve(`skipped: this environment has no ${missing.join(" or ")}`);
  return serial(() => runScenario(fn), opts);
}
)};
const _11uyoe3 = function _runScenario(eventFor,base,set,click){return(
async function run(fn) {
  const touched = [];
  const remember = (el) => {
    const view = el.closest?.("form") ?? el;
    // only inputs whose value can be put back; a button or a link has no state to restore
    if (!("value" in view) || (eventFor(view) === "click" && view.type !== "checkbox")) return;
    if (!touched.some((t) => t.el === view)) touched.push({el: view, value: view.value});
  };
  const t = {
    ...base,
    set: (el, value, name, opts) => { remember(el); return set(el, value, name, opts); },
    click: (el, name, opts) => { remember(el); return click(el, name, opts); },
    scenario: run
  };
  try {
    return await fn(t);
  } finally {
    for (const {el, value} of touched.reverse()) await set(el, value);
  }
}
)};
const _gifw4m = function _serial(queue){return(
(fn, {timeout = 10000} = {}) => {
  // Reactive tests all start at once; anything that drives live views must take turns.
  // Every turn is bounded: a cell whose promise never settles is wedged for the rest of
  // the session (the runtime chains each recompute on the previous promise), and an
  // unbounded turn would also block every scenario queued behind it.
  const timed = () => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`ui.serial: scenario still running after ${timeout}ms`)), timeout);
    Promise.resolve().then(fn).then(resolve, reject).finally(() => clearTimeout(timer));
  });
  const run = queue.tail.then(timed, timed);
  queue.tail = run.catch(() => {});
  return run;
}
)};
const _11wlwuv = function _queue(){return(
{tail: Promise.resolve(), note: "one scenario at a time"}
)};
const _igt5cc = function _set(eventFor,next,settle){return(
(el, value, name, opts = {}) => {
  // Write a value into a view the way a user would, then optionally read a downstream cell.
  const type = eventFor(el);
  if (type === "click") {
    if (el.type === "checkbox" && !!el.checked !== !!value) el.click();
    else if (el.type !== "checkbox") el.click();
  } else {
    el.value = value;
    el.dispatchEvent(new window.Event(type, {bubbles: true}));
  }
  return name ? next(name, {of: el, ...opts}) : settle().then(() => el);
}
)};
const _1pg58uf = function _click(next,settle){return(
(el, name, opts = {}) => {
  el.click();
  return name ? next(name, {of: el, ...opts}) : settle().then(() => el);
}
)};
const _15gviqa = function _next(settle,value){return(
async (name, opts = {}) => {
  // The value of a cell once propagation has finished. Waits for the runtime to go
  // idle, then reads through module.value(), which also forces a lazy cell to compute.
  // (Observing the cell and taking its "next" fulfilment is wrong: attaching an
  // observer dirties an unobserved cell, which then fulfils once with the OLD inputs.)
  await settle(opts);
  return value(name, opts);
}
)};
const _lgg8ym = function _value(findVariable){return(
(name, opts = {}) => {
  const v = findVariable(name, opts);
  return v._module.value(name);
}
)};
const _lru75a = function _settle(runtime){return(
async ({idle = 2, max = 500} = {}) => {
  // Resolves once the runtime has been idle for `idle` consecutive macrotasks.
  // The first yield lets the input event's microtasks mark cells dirty.
  let quiet = 0;
  for (let i = 0; i < max && quiet < idle; i++) {
    await new Promise((r) => setTimeout(r, 0));
    if (runtime._computing) { quiet = 0; await runtime._computing; }
    else if (runtime._dirty?.size || runtime._updates?.size) quiet = 0;
    else quiet++;
  }
}
)};
const _1jkk3l0 = function _byLabel(){return(
(text, root = window.document) => {
  // The view (Inputs form) whose <label> reads `text`. Falls back to the labelled control.
  const match = (s) => typeof text === "string" ? s.trim() === text : text.test(s.trim());
  const label = [...root.querySelectorAll("label")].find((l) => match(l.textContent));
  if (!label) throw new Error(`ui.byLabel: no <label> "${text}"`);
  return label.closest("form") ?? label.control ?? label;
}
)};
const _1rznzg2 = function _byText(){return(
(text, root = window.document) => {
  // A clickable element by its visible text: buttons, links, summaries.
  const match = (s) => typeof text === "string" ? s.trim() === text : text.test(s.trim());
  const el = [...root.querySelectorAll("button, a, summary, [role=button]")].find((e) => match(e.textContent));
  if (!el) throw new Error(`ui.byText: nothing clickable reads "${text}"`);
  return el;
}
)};
const _2a8ko4 = function _eventFor(){return(
(el) => {
  // Mirrors Observable stdlib Generators.input: which event a viewof listens for.
  switch (el.type) {
    case "button": case "submit": case "checkbox": return "click";
    case "file": return "change";
    default: return "input";
  }
}
)};
const _hoz291 = function _findVariable(runtime,ownerModule){return(
(name, {module, of} = {}) => {
  // `mains` is installed by the lopecode bootloader; off-platform (observablehq.com) there is none.
  const mains = runtime.mains ?? new Map();
  let mod = module ?? (of ? ownerModule(of) : undefined);
  if (typeof mod === "string") {
    mod = mains.get(mod) ?? [...runtime._modules.values()].find((m) => m._name === mod);
    if (!mod) throw new Error(`ui: no module "${module}"`);
  }
  const modName = (m) => [...mains].find(([, v]) => v === m)?.[0] ?? m._name ?? "its module";
  const all = [...runtime._variables].filter((v) => v._name === name && (!mod || v._module === mod));
  if (all.length === 0) throw new Error(`ui: no cell named "${name}"${mod ? ` in ${modName(mod)}` : ""}`);
  if (all.length > 1) throw new Error(`ui: "${name}" is defined in ${all.length} modules; pass {module} or {of: element}`);
  return all[0];
}
)};
const _1wh52y0 = function _ownerModule(runtime){return(
(el) => {
  // The module that owns a DOM node: the viewof whose value is the node, an ancestor
  // that is, the visualizer's inspector node (.variable) or its root (.module).
  const byValue = new Map();
  for (const v of runtime._variables) if (v._value instanceof window.Node) byValue.set(v._value, v);
  for (let n = el; n; n = n.parentNode) {
    const v = byValue.get(n);
    if (v) return v._module;
    if (n.variable?._module) return n.variable._module;
    if (n.module?._scope) return n.module;
  }
  return undefined;
}
)};
const _5co5xs = function _18(md){return(
md`## Example: a small form

Fixtures for the tests below.`
)};
const _15xdrmu = function _rate(Inputs){return(
Inputs.range([0, 3], {label: "Rate", step: 0.01, value: 0.1})
)};
const _1ofwtde = (G, _) => G.input(_);
const _1s52ncl = function _qty(Inputs){return(
Inputs.range([0, 10], {label: "Quantity", step: 1, value: 3})
)};
const _1oe48ra = (G, _) => G.input(_);
const _bwjoox = function _enabled(Inputs){return(
Inputs.toggle({label: "Enabled", value: true})
)};
const _uj1q4r = (G, _) => G.input(_);
const _1dv8tls = function _name(Inputs){return(
Inputs.text({label: "Name", value: "world"})
)};
const _14o5f83 = (G, _) => G.input(_);
const _11s7uhe = function _choice(Inputs){return(
Inputs.select(["a", "b", "c"], {label: "Choice", value: "a"})
)};
const _1apj80z = (G, _) => G.input(_);
const _slhhjw = function _clicks(Inputs){return(
Inputs.button("Go", {value: 0, reduce: (n) => n + 1})
)};
const _ko9u8t = (G, _) => G.input(_);
const _1sphckz = function _total(enabled,qty,rate){return(
enabled ? qty * rate : 0
)};
const _1yz5v34 = function _greeting(name,choice){return(
`Hello ${name}, ${choice}`
)};
const _3nrhso = function _27(md){return(
md`## Tests

Each test depends on the \`viewof\`, never on the value it drives, so it does not re-run itself. \`invalidation\` puts the notebook back.`
)};
const _1ylfvnz = function _test_ui_set_range_awaits_downstream(ui,$0,expect){return(
ui.scenario(async (t) => {
  const total = await t.set($0, 0.5, "total");
  expect(total).toBeCloseTo(1.5);
  return `total → ${total}`;
})
)};
const _3p580o = function _test_ui_toggle_off_zeroes_total(ui,$0,expect){return(
ui.scenario(async (t) => {
  const total = await t.set($0, false, "total");
  expect(total).toBe(0);
  return `total → ${total}`;
})
)};
const _j75yiy = function _test_ui_text_then_select(ui,$0,$1,expect){return(
ui.scenario(async (t) => {
  await t.set($0, "Tom", "greeting");
  const greeting = await t.set($1, "b", "greeting");
  expect(greeting).toBe("Hello Tom, b");
  return greeting;
})
)};
const _h3ur94 = function _test_ui_button_by_text(ui,$0,expect){return(
ui.scenario(async (t) => {
  const before = await t.value("clicks", {of: $0});
  const after = await t.click(t.byText("Go", $0), "clicks");
  expect(after).toBe(before + 1);
  return `clicks ${before} → ${after}`;
})
)};
const _6g3i2h = async function _test_ui_byLabel_on_an_in_memory_form(Inputs,htl,expect,ui)
{
  const volume = Inputs.range([0, 10], {label: "Volume", step: 1});
  const host = htl.html`<div>${Inputs.text({label: "Other"})}${volume}</div>`;
  expect(ui.byLabel("Volume", host)).toBe(volume);
  await ui.set(ui.byLabel("Volume", host), 7);
  expect(volume.value).toBe(7);
  expect(() => ui.byLabel("Missing", host)).toThrow(/no <label> "Missing"/);
  return "byLabel resolves the Inputs form";
};
const _im60fd = function _test_ui_byLabel_in_the_live_page($0,expect,ui)
{
  // Only meaningful when this module is on screen; otherwise report and pass.
  if (!$0.isConnected) return "skipped: module not mounted";
  expect(ui.byLabel("Quantity")).toBe($0);
  return "live label resolves to the viewof element";
};
const _1mvj5qv = function _test_ui_scenario_restores_what_it_touched(ui,$0,$1,expect,$2){return(
ui.scenario(async (t) => {
  const rate0 = $0.value, enabled0 = $1.value;
  await t.scenario(async (inner) => {
    await inner.set($0, 2, "total");
    await inner.set($1, false, "total");
  });
  expect($0.value).toBe(rate0);
  expect($1.value).toBe(enabled0);
  expect(await t.value("total", {of: $0})).toBeCloseTo(rate0 * $2.value);
  return "views and downstream cells are back to their starting values";
})
)};
const _pzqj5p = async function _test_ui_scenario_that_hangs_is_bounded(expect,ui)
{
  await expect(ui.scenario(() => new Promise(() => {}), {timeout: 300})).rejects.toThrow(/still running after 300ms/);
  return "a stuck scenario fails instead of wedging the queue";
};
const _1uay1il = function _test_ui_ambiguous_name_asks_for_scope(expect,ui,$0,runtime)
{
  // `md` exists in every module; without a scope the lookup must refuse rather than guess.
  expect(() => ui.findVariable("md")).toThrow(/pass \{module\} or \{of: element\}/);
  expect(ui.findVariable("total", {of: $0})._name).toBe("total");
  // Naming a module needs the bootloader's `mains` registry; Observable modules carry no name.
  if (!runtime.mains) return "scoping works by element (no module registry off-platform)";
  expect(ui.findVariable("total", {module: "@tomlarkworthy/ui-testing"})._name).toBe("total");
  return "scoping works by element and by module name";
};
const _15gz4mu = async function _test_ui_unknown_cell_is_a_clear_error(runtime,expect,ui,$0)
{
  // The module's NAME comes from the bootloader's `mains` registry; off-platform there is none.
  const scope = runtime.mains ? " in @tomlarkworthy/ui-testing" : "";
  await expect(ui.next("nope", {of: $0})).rejects.toThrow(new RegExp(`no cell named "nope"${scope}`));
  return "the error names the cell" + (scope ? " and the module it looked in" : "");
};
const _uzmnz3 = function _ui_capabilities(PointerEvent,KeyboardEvent,DragEvent,DataTransfer)
{
  // Measured, not assumed: a headless DOM can define every constructor and still lay
  // nothing out. Each entry is what a scenario actually needs to be meaningful.
  const can = {layout: false, dragData: false, pointer: false, keyboard: false};
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;left:0;top:0;width:120px;height:40px";
  document.body.appendChild(probe);
  try {
    can.layout = probe.getBoundingClientRect().width > 0;
    can.pointer = typeof PointerEvent === "function";
    can.keyboard = typeof KeyboardEvent === "function";
    if (typeof DragEvent === "function" && typeof DataTransfer === "function") {
      let carried;
      probe.addEventListener("dragstart", (e) => (carried = e.dataTransfer));
      const dt = new DataTransfer();
      dt.setData("text/plain", "probe");
      probe.dispatchEvent(new DragEvent("dragstart", {dataTransfer: dt}));
      can.dragData = carried?.getData("text/plain") === "probe";
    }
  } finally {
    probe.remove();
  }
  return can;
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));  
  main.define("module @tomlarkworthy/jest-expect-standalone", async () => runtime.module((await import("/@tomlarkworthy/jest-expect-standalone.js?v=4")).default));  
  $def("_2b0oex", null, ["md"], _2b0oex);  
  $def("_3gs1o6", "ui", ["base","scenario","ui_capabilities"], _3gs1o6);  
  $def("_1yve19y", "base", ["byLabel","byText","set","click","next","value","settle","serial","findVariable","ownerModule"], _1yve19y);  
  $def("_1mif4u8", "scenario", ["ui_capabilities","serial","runScenario"], _1mif4u8);  
  $def("_11uyoe3", "runScenario", ["eventFor","base","set","click"], _11uyoe3);  
  $def("_gifw4m", "serial", ["queue"], _gifw4m);  
  $def("_11wlwuv", "queue", [], _11wlwuv);  
  $def("_igt5cc", "set", ["eventFor","next","settle"], _igt5cc);  
  $def("_1pg58uf", "click", ["next","settle"], _1pg58uf);  
  $def("_15gviqa", "next", ["settle","value"], _15gviqa);  
  $def("_lgg8ym", "value", ["findVariable"], _lgg8ym);  
  $def("_lru75a", "settle", ["runtime"], _lru75a);  
  $def("_1jkk3l0", "byLabel", [], _1jkk3l0);  
  $def("_1rznzg2", "byText", [], _1rznzg2);  
  $def("_2a8ko4", "eventFor", [], _2a8ko4);  
  $def("_hoz291", "findVariable", ["runtime","ownerModule"], _hoz291);  
  $def("_1wh52y0", "ownerModule", ["runtime"], _1wh52y0);  
  $def("_5co5xs", null, ["md"], _5co5xs);  
  $def("_15xdrmu", "viewof rate", ["Inputs"], _15xdrmu);  
  $def("_1ofwtde", "rate", ["Generators","viewof rate"], _1ofwtde);  
  $def("_1s52ncl", "viewof qty", ["Inputs"], _1s52ncl);  
  $def("_1oe48ra", "qty", ["Generators","viewof qty"], _1oe48ra);  
  $def("_bwjoox", "viewof enabled", ["Inputs"], _bwjoox);  
  $def("_uj1q4r", "enabled", ["Generators","viewof enabled"], _uj1q4r);  
  $def("_1dv8tls", "viewof name", ["Inputs"], _1dv8tls);  
  $def("_14o5f83", "name", ["Generators","viewof name"], _14o5f83);  
  $def("_11s7uhe", "viewof choice", ["Inputs"], _11s7uhe);  
  $def("_1apj80z", "choice", ["Generators","viewof choice"], _1apj80z);  
  $def("_slhhjw", "viewof clicks", ["Inputs"], _slhhjw);  
  $def("_ko9u8t", "clicks", ["Generators","viewof clicks"], _ko9u8t);  
  $def("_1sphckz", "total", ["enabled","qty","rate"], _1sphckz);  
  $def("_1yz5v34", "greeting", ["name","choice"], _1yz5v34);  
  $def("_3nrhso", null, ["md"], _3nrhso);  
  $def("_1ylfvnz", "test_ui_set_range_awaits_downstream", ["ui","viewof rate","expect"], _1ylfvnz);  
  $def("_3p580o", "test_ui_toggle_off_zeroes_total", ["ui","viewof enabled","expect"], _3p580o);  
  $def("_j75yiy", "test_ui_text_then_select", ["ui","viewof name","viewof choice","expect"], _j75yiy);  
  $def("_h3ur94", "test_ui_button_by_text", ["ui","viewof clicks","expect"], _h3ur94);  
  $def("_6g3i2h", "test_ui_byLabel_on_an_in_memory_form", ["Inputs","htl","expect","ui"], _6g3i2h);  
  $def("_im60fd", "test_ui_byLabel_in_the_live_page", ["viewof qty","expect","ui"], _im60fd);  
  $def("_1mvj5qv", "test_ui_scenario_restores_what_it_touched", ["ui","viewof rate","viewof enabled","expect","viewof qty"], _1mvj5qv);  
  $def("_pzqj5p", "test_ui_scenario_that_hangs_is_bounded", ["expect","ui"], _pzqj5p);  
  $def("_1uay1il", "test_ui_ambiguous_name_asks_for_scope", ["expect","ui","viewof rate","runtime"], _1uay1il);  
  $def("_15gz4mu", "test_ui_unknown_cell_is_a_clear_error", ["runtime","expect","ui","viewof rate"], _15gz4mu);  
  main.define("observe", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("observe", _));  
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));  
  main.define("expect", ["module @tomlarkworthy/jest-expect-standalone", "@variable"], (_, v) => v.import("expect", _));  
  $def("_uzmnz3", "ui_capabilities", ["PointerEvent","KeyboardEvent","DragEvent","DataTransfer"], _uzmnz3);
  return main;
}
