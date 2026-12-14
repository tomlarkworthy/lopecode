const _vnsmd3 = function _1(md){return(
md`# Dataflow Templating

## The missing generative abstraction for dataflow programming.

`
)};
const _1edhe6y = function _2(md){return(
md`\`\`\`js

import {instantiateDataflow, cloneViaSandbox, cloneDataflow, thisModule, lookupVariable} from '@tomlarkworthy/dataflow-templating'
\`\`\``
)};
const _190zbgd = function _3(md){return(
md`### Why?

There is a reusability gap with notebooks (and spreadsheets for that matter). When you express a complex chain of computation, they build upon a set of initial inputs, unrolled across a series of cells. But then you realize, there is no way you can reuse the same logic with a different set of inputs in the same way you can with a function. The cells are single use.

But I love dataflow, notebooks, inspectable cells and the accompanying documentation! The inspectability of intermediate steps with dataflow programming speeds development through tight feedback. I love that I can build a program up one step at a time incrementally without needing to know the end game and without having to frequently rerun a program from scratch. However, the reusability gap bites hard when trying to generalize from a notebook's incrementally developed single solution to reusable library functions.

Dataflow templating addresses this reusability problem. We take a working dataflow graph and logically clone it. The clones contain distinct isolated reactive variables, but identical computation, so the values flowing through them can be different, but they all compute the same thing. This avoids workarounds such as a single dataflow chain processing collection values [[1](https://observablehq.com/@tomlarkworthy/visualizer)], or using queues to process values one-at-a-time [[2](https://observablehq.com/@tomlarkworthy/flow-queue)]. 
`
)};
const _5lhlvo = function _dataflow_templating1(FileAttachment){return(
FileAttachment("dataflow_templating@1.svg").image()
)};
const _qnb9rg = function _5(md){return(
md`# Example: A Dashboard Charting Widget`
)};
const _o0p2px = function _6(md){return(
md`With a dashboard we often want to show multiple slices of a high dimensional datasource but with a shared time axis.

We start with defining the prototype.`
)};
const _zsq9gu = function _dataset(pizza){return(
pizza
)};
const _1nczpsq = function _time(startDay,endDay){return(
[startDay, endDay]
)};
const _zjnnri = function _startDay(Inputs,d3,dataset){return(
Inputs.date({
  label: "startDay",
  value: d3.min(dataset, (d) => d.order_date)
})
)};
const _1k1jdoe = (G, _) => G.input(_);
const _2dyf7j = function _endDay(Inputs,d3,dataset){return(
Inputs.date({
  label: "endDay",
  value: d3.max(dataset, (d) => d.order_date)
})
)};
const _1hf869l = (G, _) => G.input(_);
const _uaibrg = function _11(md){return(
md`For each widget should look at a different dimension.`
)};
const _ymldlm = function _dimension(Inputs,dataset){return(
Inputs.select(Object.getOwnPropertyNames(dataset[0]), {
  label: "dimension",
  value: "orders"
})
)};
const _l8gwg6 = (G, _) => G.input(_);
const _1xcup9l = function _pizzaChoices(dataset){return(
[...new Set(dataset.map((d) => d.name))]
)};
const _zi7ddc = function _14(md){return(
md`and slice by pizza type.`
)};
const _fr8ij5 = function _pizzaChoice(Inputs,pizzaChoices){return(
Inputs.select(pizzaChoices, {
  label: "pizza"
})
)};
const _1k33rhf = (G, _) => G.input(_);
const _1k27be5 = function _16(md){return(
md`With a dimension and slice, we can plot a timeseries. Note the chart is reactive to the UI earlier in the dataflow. If you change the \`startDay\` or \`endDay\` the chart axis updates`
)};
const _tanvcq = function _chart(Plot,pizzaChoice,dimension,time,dataset){return(
Plot.plot({
  title: `${pizzaChoice}, ${dimension}`,
  x: {
    domain: time
  },
  marks: [
    Plot.dot(
      dataset.filter((d) => d.name == pizzaChoice),
      {
        x: "order_date",
        y: dimension,
        symbol: "dot" // or square?
      }
    )
  ]
})
)};
const _1n5lea9 = function _18(md){return(
md`We want to combine all our UI controls and the chart into a single HTML widget`
)};
const _1qzri0n = function _combine(Inputs){return(
Inputs.toggle({ label: "smoosh into single component" })
)};
const _1h8337z = (G, _) => G.input(_);
const _c6rtsv = function _20(md){return(
md`#### assembled widget prototype`
)};
const _gwotsx = function _widget(combine,htl,$0,$1,chart){return(
combine
  ? htl.html`<div>
  ${$0}
  ${$1}
  ${chart}
</div>`
  : "You need to tick combine to see the UI assembled into a element"
)};
const _19pbjd6 = function _22(md){return(
md`## Cloning the dataflow`
)};
const _9j1dnu = function _23(md){return(
md`Now that example was cool, we built it up incrementally. It is interactive, so we can test it easily, but it's a single chart, and we want a dashboard! So this is where cloning the dataflow will allow us to extract this chain of logic into a single programmable unit, based on the prototype.

First we gain access to the enclosing module hosting the variables via \`thisModule\` from the \`runtime-sdk\`.`
)};
const _14bivfb = function _myModule(thisModule){return(
thisModule()
)};
const _1cir47e = (G, _) => G.input(_);
const _13lls96 = function _25(md){return(
md`Then we find the variables we wish to clone, using \`lookupVariable\` from \`runtime-sdk\`. Note a \`viewof\` is really two reactive variables so you need them both (\`viewof foo\` _and_ \`foo\`)`
)};
const _1of2lsp = function _template(lookupVariable,myModule){return(
lookupVariable(
  [
    "viewof dimension",
    "dimension",
    "viewof pizzaChoice",
    "pizzaChoice",
    "chart",
    "widget"
  ],
  myModule
)
)};
const _16o06u5 = function _27(md){return(
md`Then we call \`cloneDataflow\` with the variables to be extracted and an Observer factory to be notified of value changes. The Observer factory argument is the same signature used in the [Observable Runtime API](https://github.com/observablehq/runtime?tab=readme-ov-file#runtimemoduledefine-observer). 

\`\`\`js
observer: (name: string) => ({
  fulfilled: (value) => unknown,
  error: (error) => unknown,
  pending: () => unknown
}) | null
\`\`\``
)};
const _xsuuoq = function _28(md){return(
md`For simple rendering of a repeated UI component, we listen only to the "widget" values, and pipe the fulfilled values to an enclosing Generator's\\* notify, so that the HTML element in the clone becomes exposed to the top level notebook.

\\* [Introduction to Generators](https://observablehq.com/@observablehq/introduction-to-generators)`
)};
const _clzbq6 = function _29(Generators,cloneDataflow,template){return(
Generators.observe((notify) => {
  return cloneDataflow(
    // variables we wish to duplicate
    template,
    // Observer factory to pass to the template variables (same as Runtime API)
    (name) => {
      if (name == "widget")
        // we only care about the internal "widget" cell.
        return {
          // We stream the widget variable's values (a HTML form)
          // to be the result of this enclosing cells Generator.
          fulfilled: notify
        };
    }
  );
})
)};
const _1c4ixq7 = function _auto_smoosh(visibility,$0,Event)
{
  visibility().then(() => {
    $0.value = true;
    $0.dispatchEvent(new Event("input"));
  });
};
const _odkt2w = function _31(md){return(
md`This is cool, we have a totally independent copy of the original dataflow. This is useful enough for templating common UI components that are always intended to be top level cells.



`
)};
const _1vpk201 = function _32(md){return(
md`The other cool thing to note is that we did not include the timerange when cloning. That variable was not templated so all the widgets share that reactive reference and so have aligned time ranges.`
)};
const _ogdjgg = function _33(md){return(
md`### One-to-many, Reading and Writing

For a dashboard we want to create \`n\` widgets and arrange them on a single HTML element. Reading out a single dataflow element and putting in a cell can be done with a generator, but when we want to create many, we can't associate every widget with a unique parent reactive variable.

Instead, we can use the Observable inspector (itself an implementor of the Observer API) to stream the cell changes to a DOM element. Furthermore, sometimes we want to manipulate the dataflow inside the clones programatically. To achieve this we resolve the first value of a control view to a promise, gaining access to the underlying view.`
)};
const _1qtev37 = function _dataflows(widgetCount,invalidation,cloneDataflow,template,Inspector){return(
Array.from({ length: widgetCount }).map(() => {
  const widget = document.createElement("DIV");
  const control = new Promise((resolve) => {
    invalidation.then(
      cloneDataflow(template, (name) => {
        if (name == "widget") {
          return new Inspector(widget);
        }
        if (name == "viewof pizzaChoice") {
          return {
            fulfilled: resolve
          };
        }
      })
    );
  });
  return {
    widget,
    control
  };
})
)};
const _1zsm12 = function _widgetCount(Inputs){return(
Inputs.range([1, 4], {
  label: "widget count",
  step: 1,
  value: 2
})
)};
const _1f1j1ct = (G, _) => G.input(_);
const _m7ki73 = function _36(md){return(
md`From the array of DOM elements we can easily render them to a container HTML element`
)};
const _13jogyr = function _37(htl,width,widgetCount,dataflows){return(
htl.html`<div style="display: flex;">
  <style>
    .widget {
      max-width: ${width / widgetCount}px
    }
  </style>
  ${dataflows.map((df) => df.widget)}

</div>`
)};
const _4t7fj0 = function _38(Inputs,$0){return(
Inputs.bind(
  Inputs.date({
    label: "startDay"
  }),
  $0
)
)};
const _6wg77q = function _39(Inputs,$0){return(
Inputs.bind(
  Inputs.date({
    label: "endDay"
  }),
  $0
)
)};
const _13qy39p = function _40(md){return(
md`An array of views also can be manipulated programmatically, which is changing the individual dataflow values inside the clones.
`
)};
const _1qgx7wb = function _controls(dataflows){return(
Promise.all(dataflows.map((df) => df.control))
)};
const _j91b5b = function _42(Inputs,controls,pizzaChoices,Event){return(
Inputs.button("randomize pizzaChoices", {
  reduce: () => {
    controls.forEach((control) => {
      control.value =
        pizzaChoices[Math.floor(Math.random() * pizzaChoices.length)];
      control.dispatchEvent(new Event("input"));
    });
  }
})
)};
const _1u7xzh9 = function _43(md){return(
md`### Reactive code updates

So far we have shown how to duplicate dataflow logic and pass independent data through the clones. There is one more trick that allows changes to the source dataflow logic to propagate to the clones. Try changing the chart plot's symbol \`dot\` mark to \`square\` [here](#chart) in source code to see for yourself.... all the clones update when the source dataflow's logic changes too.`
)};
const _78dkom = function _44(md){return(
md`### ⚠️ Dataflow topological changes

Beyond changing the code of an individual variable, you might add or remove variables from the source dataflow, changing the topology of the dataflow. There is no support for reacting to that. Generally you will need to change the templating parameters anyway so it did not seem worth dealing with the complexity when often you will cause a broken state anyway if the \`cloneDataflow\` call is not adjusted. 
`
)};
const _7bk64o = function _45(md){return(
md`## Releasing Resources

\`cloneDataflow\` creates non-visible reactive variables. These will accumulate over time unless you call the returned disposal function. You can use the [dataflow debugger](https://observablehq.com/@tomlarkworthy/debugger) to help identify leaks as it is able to plot a variables in the runtime, even those not visible in the notebook.`
)};
const _dtv2a = function _dtv2a(md){return(
md`## instantiateDataflow

Everything above defines the clones into the module they were copied from, so each instance is a set of variables in the page's own runtime. \`instantiateDataflow\` builds the instance in a **second \`Runtime\`** instead. The templating is the same — same \`template\`, same observer factory — but the page's runtime never sees the instance.

Here is the pizza widget again, instanced that way, with a live count of what each approach costs the page. The \`cloneDataflow\` figure counts every instance on the page, including the single widget further up, so read the slope and not the number: six more variables per widget, against none.`
)};
const _dtv2j = function _dtv2j(Inputs,$0){return(
Inputs.bind(Inputs.range([1, 4], { label: "widgets", step: 1 }), $0)
)};
const _dtv2i = function _instances(widgetCount,instantiateDataflow,template,Inspector,invalidation)
{
  const root = document.createElement("div");
  root.style = "display: flex; flex-wrap: wrap; gap: 4px;";

  const live = Array.from({ length: widgetCount }, () => {
    const cell = document.createElement("div");
    root.append(cell);
    return instantiateDataflow(template, {
      observers: (name) => (name === "widget" ? new Inspector(cell) : null)
    });
  });
  invalidation.then(() => live.forEach((instance) => instance.dispose()));

  root.captures = live[0] ? live[0].captures : [];
  root.count = live.length;
  return root;
};
const _dtv2k = function _instancingCost(runtime,template,widgetCount,dataflows,instances)
{
  const sanitize = (s) => s.replace(/[^\w$]/g, "_");
  const templateNames = new Set(template.map((v) => sanitize(v._name)));
  const captureNames = new Set(instances.captures.map(sanitize));
  // both arms name their variables "dynamic <what> <uid>", so the uid comes off the end
  const stem = (n) => (n.match(/^dynamic (?:bridge )?(.+) [^ ]+$/) || [])[1];
  // scoped to this notebook's own module: editor-5 is instanced on this page too, and its bridges
  // carry the same names (Inputs, htl, Generators) as ours
  const dynamic = [...runtime._variables]
    .filter((v) => v._module === template[0]._module)
    .map((v) => v._name)
    .filter((n) => typeof n === "string" && n.startsWith("dynamic "));

  return {
    widgets: widgetCount,
    "cloneDataflow → variables added to this page's runtime": dynamic.filter(
      (n) => !n.startsWith("dynamic bridge ") && templateNames.has(stem(n))
    ).length,
    "instantiateDataflow → variables added to this page's runtime": dynamic.filter(
      (n) => n.startsWith("dynamic bridge ") && captureNames.has(stem(n))
    ).length,
    "instantiateDataflow → modules in the sandbox runtime": instances.count
  };
};
const _dtv2b = function _dtv2b(md){return(
md`### API

\`\`\`js
// One factory per page. It creates the sandbox Runtime lazily and shares it across instances.
instantiateDataflow = instantiateDataflowFactory(runtime.constructor, {
  builtins: {}           // builtins for the sandbox Runtime; default is none
})

instance = instantiateDataflow(
  template,               // Variable[] — the same argument cloneDataflow takes
  {
    params: {},           // {name: value} injected; the template variable of that name is not created
    observers: (name) => ({fulfilled, rejected, pending}),  // as cloneDataflow's observerFactory
    watch: onCodeChange   // (cb) => unsub; without it the instance ignores later source edits
  }
)

instance.value("widget")         // promise of a cell's value
instance.observe("widget", obs)  // attach an observer afterwards; returns a detach function
instance.variables               // Map<name, Variable> — the instance body
instance.captures                // names bridged in from the origin module
instance.diagnostics             // [{code, name}] — warn/mixed-modules, warn/shadowed
instance.dispose()               // true the first time, false after

instantiateDataflow.stats()      // {sandboxRuntime, bridges, modules}
instantiateDataflow.destroy()    // dispose the sandbox Runtime and every bridge
\`\`\`

\`params\` is the one thing \`cloneDataflow\` has no answer for. The parameter is defined ahead of the body, so the template variable of that name is never created and everything downstream reads the injected value.`
)};
const _dtv2c = function _dtv2c(md){return(
md`### Captures

A name a template variable reads but does not define — \`Inputs\`, \`htl\`, the shared \`time\` range — is a **capture**, and it cannot resolve across runtimes. Each one gets a bridge: a single variable in the origin module named \`dynamic bridge <name> <uid>\`, republished into the sandbox as an async generator. Bridges are keyed by \`(module, name)\` and shared by every instance, which is why the count above stops growing after the first widget.

\`invalidation\`, \`visibility\` and \`@variable\` are never bridged. They are symbols the runtime resolves per variable, so the sandbox mints its own.

A capture reaches the instance one tick after the origin settles it. That latency is the real cost of a bridge.

**Writes still cross.** A bridge republishes the capture's *value*, and for a \`mutable\` or a \`viewof\` element that value is the same object the origin holds — so \`mutable count = 42\` in a template runs the origin's setter, and the new value returns through the same bridge. What no bridge does is let a variable in the origin module depend on one in the sandbox. \`cloneDataflow\` cannot do that either: its clones are named \`dynamic <name> <uid>\` and nothing references them.`
)};
const _dtv2d = function _dtv2d(md){return(
md`### Which to use

\`cloneDataflow\` is still here and still supported. Its instances are ordinary variables in the page, so a debugger can plot them and an exporter can serialise them — sometimes that is exactly what you want.

The case for the sandbox is that those same variables are indistinguishable from real cells. On [@tomlarkworthy/editor-5](https://observablehq.com/@tomlarkworthy/editor-5), 862 of 3107 variables were clones, and seven unrelated modules had grown a hand-rolled \`dynamic \` name filter to keep them out of the exporter, the change history and three cell lists. Two of those filters are correctness guards rather than cosmetics. Moving editor-5 onto the sandbox took the page to 2297 variables and its module scope from 1031 to 212.

Not speed. The pass that walks those variables cost 0.33ms with them and 0.19ms without, and it is debounced.

To migrate, \`cloneViaSandbox\` has \`cloneDataflow\`'s signature and returns the same disposal function, so a call site moves by one identifier:

\`\`\`js
dispose = cloneViaSandbox(template, observerFactory)
\`\`\`

All four consumers in the lopecode corpus moved on 2026-08-09: \`editor-5\`, \`robocoop-2\`, \`robocoop-3\` and \`parametric-svg\`.`
)};
const _jw42sg = function _46(md){return(
md`---`
)};
const _12alikv = function _47(md){return(
md`## cloneDataflow`
)};
const _ifa1z4 = function _cloneDataflow(observeSet){return(
function cloneDataflow(variables, observerFactory = () => ({})) {
  const uid = Math.random().toString(36).slice(2);
  const sanitize = (s) => s.replace(/[^\w$]/g, "_");
  const cloneNameOf = (v) => `dynamic ${sanitize(v._name)} ${uid}`;
  const sources = new Map(variables.map((v) => [v._name, v]));
  const clones = new Map();
  let runtime;
  for (const [name, v] of sources) {
    const inputs = v._inputs.map((i) =>
      sources.has(i._name) ? cloneNameOf(i) : i._name
    );
    const t = v._module
      .variable(observerFactory(v._name))
      .define(cloneNameOf(v), inputs, v._definition);
    clones.set(name, t);
    if (!runtime) runtime = t._module._runtime;
  }
  const unobserve = observeSet(runtime._variables, () => {
    for (const [name, v] of sources) {
      const t = clones.get(name);
      if (v._definition !== t._definition) {
        const inputs = v._inputs.map((i) =>
          sources.has(i._name) ? cloneNameOf(i) : i._name
        );
        t.define(cloneNameOf(v), inputs, v._definition);
      }
    }
  });
  return () => {
    for (const [name, v] of clones) v.delete();
    sources.clear();
    clones.clear();
    unobserve();
  };
}
)};
const _dtv2h = function _dtv2h(md){return(
md`## instantiateDataflow`
)};
const _dtv2f = function _instantiateDataflowFactory(){
// instantiateDataflow — cloneDataflow, but the instance lives in a sandbox Runtime.
//
// cloneDataflow defines its clones into the module it copied from, so every instance is a variable
// in the primary runtime. Seven unrelated modules carry a `dynamic ` name filter to keep those out
// of the exporter, the change history, the cell map and three cell lists. This instantiates into a
// separate Runtime instead, so there is nothing to filter.
//
// Import-free on purpose: `make-cells.mjs` lifts this file into notebook cells verbatim, so the
// Runtime constructor arrives as a factory argument rather than an import.

const SENTINELS = new Set(["invalidation", "visibility", "@variable"]);

const sanitize = (s) => String(s).replace(/[^\w$]/g, "_");

// notebook-kit (new.observablehq.com) names a view cell `viewof$x` where the legacy compiler
// names it `viewof x`. The clone's internal wiring must keep whatever the platform emitted, but
// the name handed OUT to an observer factory is a boundary exit, and legacy spelling is canonical
// there — otherwise every `name === 'viewof edit'` call site stops matching, silently.
const canonName = (n) => typeof n === "string" ? n.replace(/^(viewof|mutable)\$/, "$1 ") : n;

// A one-way live edge from a variable in the primary runtime into the sandbox. One per
// (module, name), shared by every instance that captures it, refcounted.
function makeBridge(originModule, name, uid) {
  const waiters = new Set();
  let state = { v: -1, s: "pending" };
  let seq = 0;

  // `dynamic ` prefix so the five existing corpus guards that test for it already exclude these.
  const holderName = `dynamic bridge ${sanitize(name)} ${uid}`;
  const pass = (x) => x;
  // The holder is ours while it keeps our name and definition. A delete by another hand (variable.delete()
  // redefines it as an unnamed noop, and the runtime still calls its observer with undefined) or a redefine
  // makes it dead: it emits nothing more, so followers keep their last value.
  const alive = () => holder._name === holderName && holder._definition === pass;

  const emit = (next) => {
    state = next;
    for (const w of waiters) w();
    waiters.clear();
  };

  const holder = originModule
    .variable({
      pending() {},
      fulfilled(value) {
        if (alive()) emit({ v: seq++, s: "ok", value });
      },
      rejected(error) {
        if (alive()) emit({ v: seq++, s: "err", error });
      }
    })
    .define(holderName, [name], pass);

  const changed = () => new Promise((r) => waiters.add(r));

  // Yields only when the upstream value actually changes; re-yielding on every pull would spin the
  // runtime, which schedules the next `next()` immediately after each yield.
  async function* follow() {
    let seen = -1;
    for (;;) {
      while (state.v === seen || state.s === "pending") await changed();
      seen = state.v;
      if (state.s === "err") throw state.error;
      yield state.value;
    }
  }

  return {
    name,
    follow,
    refs: 0,
    alive,
    variable: holder,
    destroy() {
      // A holder another hand redefined is theirs now: leave it.
      if (alive()) holder.delete();
      waiters.clear();
    }
  };
}

function instantiateDataflowFactory(Runtime, options = {}) {
  const { builtins = {} } = options;

  let sandbox = null;
  const sandboxOf = () => sandbox || (sandbox = new Runtime(builtins));

  // module -> name -> bridge
  const bridges = new Map();
  // runtime._modules is keyed by the define function and only records runtime.module(define),
  // so anonymous instance modules never appear there — count them here instead.
  const live = new Set();
  let uidSeq = 0;
  const nextUid = () => `b${(uidSeq++).toString(36)}${Math.random().toString(36).slice(2, 8)}`;

  function acquire(originModule, name) {
    let byName = bridges.get(originModule);
    if (!byName) bridges.set(originModule, (byName = new Map()));
    let bridge = byName.get(name);
    // A bridge whose holder is gone is left to the instances that hold it; a new one reads the origin again.
    if (!bridge || !bridge.alive()) byName.set(name, (bridge = makeBridge(originModule, name, nextUid())));
    bridge.refs++;
    return bridge;
  }

  function release(originModule, bridge) {
    if (--bridge.refs > 0) return;
    const byName = bridges.get(originModule);
    if (byName && byName.get(bridge.name) === bridge) byName.delete(bridge.name);
    bridge.destroy();
  }

  /**
   * variables  Variable[]   the template, exactly as cloneDataflow takes it
   * options
   *   params     {name: value}      injected; shadows a template variable of the same name
   *   observers  (name) => observer same shape as cloneDataflow's observerFactory
   *   watch      (cb) => unsub      fires when upstream code may have changed (pass observeSet)
   */
  function instantiateDataflow(variables, opts = {}) {
    if (!variables || !variables.length) throw new Error("instantiateDataflow: no variables");
    const { params = {}, observers = () => ({}), watch = null } = opts;

    const originModule = variables[0]._module;
    const templateNames = new Set(variables.map((v) => v._name));
    const paramNames = new Set(Object.keys(params));
    const mod = sandboxOf().module();
    live.add(mod);

    const diagnostics = [];
    for (const v of variables) {
      if (v._module !== originModule)
        diagnostics.push({ code: "warn/mixed-modules", name: v._name });
      if (v._shadow && v._shadow.size)
        diagnostics.push({ code: "warn/shadowed", name: v._name });
    }

    const created = [];
    const held = [];

    for (const [name, value] of Object.entries(params))
      created.push(mod.variable().define(name, [], () => value));

    const captured = new Set();
    for (const v of variables) {
      if (paramNames.has(v._name)) continue;
      for (const i of v._inputs) {
        const n = i._name;
        if (typeof n !== "string") continue;
        if (templateNames.has(n) || paramNames.has(n) || SENTINELS.has(n)) continue;
        captured.add(n);
      }
    }
    for (const name of captured) {
      const bridge = acquire(originModule, name);
      held.push(bridge);
      created.push(mod.variable().define(name, [], () => bridge.follow()));
    }

    // The body, under its real names — no uid mangling, because the module is private.
    const body = new Map();
    for (const v of variables) {
      if (paramNames.has(v._name)) continue;
      const inputs = v._inputs.map((i) => i._name);
      const t = mod.variable(observers(canonName(v._name))).define(v._name, inputs, v._definition);
      body.set(v._name, t);
      created.push(t);
    }

    // Same trigger cloneDataflow uses: re-define a clone whose source definition changed.
    let unwatch = null;
    if (watch) {
      unwatch = watch(() => {
        for (const v of variables) {
          if (paramNames.has(v._name)) continue;
          const t = body.get(v._name);
          if (!t || v._definition === t._definition) continue;
          t.define(v._name, v._inputs.map((i) => i._name), v._definition);
        }
      });
    }

    let disposed = false;
    return {
      module: mod,
      variables: body,
      captures: [...captured],
      diagnostics,
      value: (name) => mod.value(name),
      observe(name, observer) {
        const v = mod.variable(observer).define(null, [name], (x) => x);
        created.push(v);
        return () => v.delete();
      },
      dispose() {
        if (disposed) return false;
        disposed = true;
        if (unwatch) try { unwatch(); } catch {}
        // Reverse order, then sweep. Deleting a variable that still has outputs does not free its
        // scope entry — variable.js:129-137 substitutes a fresh implicit variable so references
        // stay wired — so dependents must go first, and whatever survives is swept afterwards.
        for (let i = created.length - 1; i >= 0; i--) created[i].delete();
        created.length = 0;
        for (let guard = 0; guard < 8 && mod._scope.size; guard++)
          for (const v of [...mod._scope.values()]) v.delete();
        body.clear();
        live.delete(mod);
        for (const b of held) release(originModule, b);
        held.length = 0;
        return true;
      }
    };
  }

  instantiateDataflow.stats = () => {
    let total = 0;
    for (const byName of bridges.values()) total += byName.size;
    return { sandboxRuntime: sandbox, bridges: total, modules: live.size };
  };
  instantiateDataflow.destroy = () => {
    for (const [m, byName] of bridges) for (const b of byName.values()) b.destroy();
    bridges.clear();
    live.clear();
    if (sandbox) sandbox.dispose();
    sandbox = null;
  };

  return instantiateDataflow;
}

return instantiateDataflowFactory;
};
const _dtv2m = function _instantiateDataflow(instantiateDataflowFactory,runtime){return(
instantiateDataflowFactory(runtime.constructor, {})
)};
const _dtv2s = function _cloneViaSandbox(instantiateDataflow,onCodeChange){return(
(variables, observerFactory = () => ({})) => {
  const inst = instantiateDataflow(variables, {
    observers: observerFactory,
    watch: onCodeChange
  });
  return () => inst.dispose();
}
)};
const _1nie1nr = function _49(md){return(
md`## References

While this Dataflow Templating implementation is for Observable Runtime Dataflow. The overarching concept is applicable to any dataflow languages in the style of \`FrTime\`, see _"Embedding Dynamic Dataflow in a Call-by-Value Language"_ 2006, Gregory H. Cooper, Shriram Krishnamurthi ([pdf](https://cs.brown.edu/~sk/Publications/Papers/Published/ck-frtime/paper.pdf))`
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  const fileAttachments = new Map(["dataflow_templating@1.svg"].map((name) => {
    const module_name = "@tomlarkworthy/dataflow-templating";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));

  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));  
  main.define("module @tomlarkworthy/inspector", async () => runtime.module((await import("/@tomlarkworthy/inspector.js?v=4")).default));  
  $def("_vnsmd3", null, ["md"], _vnsmd3);  
  $def("_1edhe6y", null, ["md"], _1edhe6y);  
  $def("_190zbgd", null, ["md"], _190zbgd);  
  $def("_5lhlvo", "dataflow_templating1", ["FileAttachment"], _5lhlvo);  
  $def("_qnb9rg", null, ["md"], _qnb9rg);  
  $def("_o0p2px", null, ["md"], _o0p2px);  
  $def("_zsq9gu", "dataset", ["pizza"], _zsq9gu);  
  $def("_1nczpsq", "time", ["startDay","endDay"], _1nczpsq);  
  $def("_zjnnri", "viewof startDay", ["Inputs","d3","dataset"], _zjnnri);  
  $def("_1k1jdoe", "startDay", ["Generators","viewof startDay"], _1k1jdoe);  
  $def("_2dyf7j", "viewof endDay", ["Inputs","d3","dataset"], _2dyf7j);  
  $def("_1hf869l", "endDay", ["Generators","viewof endDay"], _1hf869l);  
  $def("_uaibrg", null, ["md"], _uaibrg);  
  $def("_ymldlm", "viewof dimension", ["Inputs","dataset"], _ymldlm);  
  $def("_l8gwg6", "dimension", ["Generators","viewof dimension"], _l8gwg6);  
  $def("_1xcup9l", "pizzaChoices", ["dataset"], _1xcup9l);  
  $def("_zi7ddc", null, ["md"], _zi7ddc);  
  $def("_fr8ij5", "viewof pizzaChoice", ["Inputs","pizzaChoices"], _fr8ij5);  
  $def("_1k33rhf", "pizzaChoice", ["Generators","viewof pizzaChoice"], _1k33rhf);  
  $def("_1k27be5", null, ["md"], _1k27be5);  
  $def("_tanvcq", "chart", ["Plot","pizzaChoice","dimension","time","dataset"], _tanvcq);  
  $def("_1n5lea9", null, ["md"], _1n5lea9);  
  $def("_1qzri0n", "viewof combine", ["Inputs"], _1qzri0n);  
  $def("_1h8337z", "combine", ["Generators","viewof combine"], _1h8337z);  
  $def("_c6rtsv", null, ["md"], _c6rtsv);  
  $def("_gwotsx", "widget", ["combine","htl","viewof dimension","viewof pizzaChoice","chart"], _gwotsx);  
  $def("_19pbjd6", null, ["md"], _19pbjd6);  
  $def("_9j1dnu", null, ["md"], _9j1dnu);  
  $def("_14bivfb", "viewof myModule", ["thisModule"], _14bivfb);  
  $def("_1cir47e", "myModule", ["Generators","viewof myModule"], _1cir47e);  
  $def("_13lls96", null, ["md"], _13lls96);  
  $def("_1of2lsp", "template", ["lookupVariable","myModule"], _1of2lsp);  
  $def("_16o06u5", null, ["md"], _16o06u5);  
  $def("_xsuuoq", null, ["md"], _xsuuoq);  
  $def("_clzbq6", null, ["Generators","cloneDataflow","template"], _clzbq6);  
  $def("_1c4ixq7", "auto_smoosh", ["visibility","viewof combine","Event"], _1c4ixq7);  
  $def("_odkt2w", null, ["md"], _odkt2w);  
  $def("_1vpk201", null, ["md"], _1vpk201);  
  $def("_ogdjgg", null, ["md"], _ogdjgg);  
  $def("_1qtev37", "dataflows", ["widgetCount","invalidation","cloneDataflow","template","Inspector"], _1qtev37);  
  $def("_1zsm12", "viewof widgetCount", ["Inputs"], _1zsm12);  
  $def("_1f1j1ct", "widgetCount", ["Generators","viewof widgetCount"], _1f1j1ct);  
  $def("_m7ki73", null, ["md"], _m7ki73);  
  $def("_13jogyr", null, ["htl","width","widgetCount","dataflows"], _13jogyr);  
  $def("_4t7fj0", null, ["Inputs","viewof startDay"], _4t7fj0);  
  $def("_6wg77q", null, ["Inputs","viewof endDay"], _6wg77q);  
  $def("_13qy39p", null, ["md"], _13qy39p);  
  $def("_1qgx7wb", "controls", ["dataflows"], _1qgx7wb);  
  $def("_j91b5b", null, ["Inputs","controls","pizzaChoices","Event"], _j91b5b);  
  $def("_1u7xzh9", null, ["md"], _1u7xzh9);  
  $def("_78dkom", null, ["md"], _78dkom);  
  $def("_7bk64o", null, ["md"], _7bk64o);  
  $def("_dtv2a", null, ["md"], _dtv2a);
  $def("_dtv2j", null, ["Inputs","viewof widgetCount"], _dtv2j);
  $def("_dtv2i", "instances", ["widgetCount","instantiateDataflow","template","Inspector","invalidation"], _dtv2i);
  $def("_dtv2k", "instancingCost", ["runtime","template","widgetCount","dataflows","instances"], _dtv2k);
  $def("_dtv2b", null, ["md"], _dtv2b);
  $def("_dtv2c", null, ["md"], _dtv2c);
  $def("_dtv2d", null, ["md"], _dtv2d);
  $def("_jw42sg", null, ["md"], _jw42sg);  
  $def("_12alikv", null, ["md"], _12alikv);  
  $def("_ifa1z4", "cloneDataflow", ["observeSet"], _ifa1z4);
  $def("_dtv2h", null, ["md"], _dtv2h);
  $def("_dtv2f", "instantiateDataflowFactory", [], _dtv2f);
  $def("_dtv2m", "instantiateDataflow", ["instantiateDataflowFactory","runtime"], _dtv2m);
  $def("_dtv2s", "cloneViaSandbox", ["instantiateDataflow","onCodeChange"], _dtv2s);  
  $def("_1nie1nr", null, ["md"], _1nie1nr);  
  main.define("getPromiseState", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("getPromiseState", _));  
  main.define("descendants", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("descendants", _));  
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));  
  main.define("thisModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("thisModule", _));  
  main.define("lookupVariable", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("lookupVariable", _));  
  main.define("toObject", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("toObject", _));  
  main.define("observeSet", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("observeSet", _));
  main.define("onCodeChange", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("onCodeChange", _));  
  main.define("observe", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("observe", _));  
  main.define("inspect", ["module @tomlarkworthy/inspector", "@variable"], (_, v) => v.import("inspect", _));  
  main.define("Inspector", ["module @tomlarkworthy/inspector", "@variable"], (_, v) => v.import("Inspector", _));
  return main;
}
