const _templates = function _templates(){return(
[
  {
    id: "blog",
    label: "Computational blog post",
    blurb: "Prose, formulas and figures that recompute together.",
    sketch: ["prose", "slider", "formula", "figure"],
    modules: [],
    defaults: ["@tomlarkworthy/editable-md", "@tomlarkworthy/robocoop-5", "@tomlarkworthy/annotate", "@tomlarkworthy/at-write"],
    optionalImports: { "@tomlarkworthy/editable-md": ["md"] },
    cells: ({ title }) => [
      `md\`## A worked example

The slider, the formula, the numbers in the sentence and the figure below are four cells that all read one value. Drag the slider and watch every one of them move.\``,
      `viewof rate = Inputs.range([0.01, 0.25], { value: 0.07, step: 0.005, label: "Growth rate" })`,
      `model = tex\`y(t) = y_0 e^{rt}\``,
      `series = d3.range(0, 31).map((t) => ({ year: t, value: Math.exp(rate * t) }))`,
      `figure = Plot.plot({
  marginLeft: 50,
  x: { label: "years" },
  y: { grid: true, label: "multiple of y₀" },
  marks: [
    Plot.ruleY([1], { stroke: "currentColor", strokeOpacity: 0.3 }),
    Plot.lineY(series, { x: "year", y: "value", stroke: "steelblue", strokeWidth: 2 })
  ]
})`,
      `md\`At **\${(100 * rate).toFixed(1)}%** a year the value multiplies **\${series[30].value.toFixed(1)}×** over three decades. Drag the slider: this sentence, the formula and the figure all move at once, because each one declares what it depends on.\``,
      `md\`## Make it yours

Click the sentence above and change the wording. Press **✎ edit** on the figure and change \\\`steelblue\\\` to \\\`tomato\\\`. Neither one asks you to rerun anything.\``
    ],
    tour: [
      { at: 1, exact: "Growth rate", note: "A cell can be a **control**. \`viewof\` gives you the input element and its value at once — anything that reads \`rate\` reruns when you drag it." },
      { at: 3, exact: "series", note: "This cell never says *when* to run. It declares that it reads \`rate\`, and the runtime works out the rest." },
      { at: 4, note: "**Plot** and **d3** are in the standard library and already inside this file — the chart draws with no network." },
      { at: 2, note: "\`tex\` is a builtin too, so KaTeX formulas are just another cell." }
    ]
  },
  {
    id: "dataviz",
    label: "Data analysis",
    blurb: "A table and a chart reading one dataset, with a control.",
    sketch: ["dataset", "picker", "table", "chart"],
    modules: [],
    defaults: ["@tomlarkworthy/editable-md", "@tomlarkworthy/robocoop-5", "@tomlarkworthy/annotate"],
    optionalImports: { "@tomlarkworthy/editable-md": ["md"] },
    cells: ({ title }) => [
      `md\`## A worked example

Anscombe's quartet: four datasets with nearly identical summary statistics and completely different shapes. The table and the chart below read the same cell, so picking a set moves both.\``,
      `anscombe = [
  { set: "I", x: 10, y: 8.04 },   { set: "I", x: 8, y: 6.95 },    { set: "I", x: 13, y: 7.58 },
  { set: "I", x: 9, y: 8.81 },    { set: "I", x: 11, y: 8.33 },   { set: "I", x: 14, y: 9.96 },
  { set: "I", x: 6, y: 7.24 },    { set: "I", x: 4, y: 4.26 },    { set: "I", x: 12, y: 10.84 },
  { set: "I", x: 7, y: 4.82 },    { set: "I", x: 5, y: 5.68 },
  { set: "II", x: 10, y: 9.14 },  { set: "II", x: 8, y: 8.14 },   { set: "II", x: 13, y: 8.74 },
  { set: "II", x: 9, y: 8.77 },   { set: "II", x: 11, y: 9.26 },  { set: "II", x: 14, y: 8.1 },
  { set: "II", x: 6, y: 6.13 },   { set: "II", x: 4, y: 3.1 },    { set: "II", x: 12, y: 9.13 },
  { set: "II", x: 7, y: 7.26 },   { set: "II", x: 5, y: 4.74 },
  { set: "III", x: 10, y: 7.46 }, { set: "III", x: 8, y: 6.77 },  { set: "III", x: 13, y: 12.74 },
  { set: "III", x: 9, y: 7.11 },  { set: "III", x: 11, y: 7.81 }, { set: "III", x: 14, y: 8.84 },
  { set: "III", x: 6, y: 6.08 },  { set: "III", x: 4, y: 5.39 },  { set: "III", x: 12, y: 8.15 },
  { set: "III", x: 7, y: 6.42 },  { set: "III", x: 5, y: 5.73 },
  { set: "IV", x: 8, y: 6.58 },   { set: "IV", x: 8, y: 5.76 },   { set: "IV", x: 8, y: 7.71 },
  { set: "IV", x: 8, y: 8.84 },   { set: "IV", x: 8, y: 8.47 },   { set: "IV", x: 8, y: 7.04 },
  { set: "IV", x: 8, y: 5.25 },   { set: "IV", x: 19, y: 12.5 },  { set: "IV", x: 8, y: 5.56 },
  { set: "IV", x: 8, y: 7.91 },   { set: "IV", x: 8, y: 6.89 }
]`,
      `viewof set = Inputs.select(["I", "II", "III", "IV"], { label: "Dataset", value: "I" })`,
      `selected = anscombe.filter((d) => d.set === set)`,
      `summary = ({
  n: selected.length,
  "mean x": d3.mean(selected, (d) => d.x).toFixed(2),
  "mean y": d3.mean(selected, (d) => d.y).toFixed(2),
  "sd y": d3.deviation(selected, (d) => d.y).toFixed(2)
})`,
      `table = Inputs.table(selected, { columns: ["x", "y"], height: 190 })`,
      `chart = Plot.plot({
  grid: true,
  marginLeft: 45,
  x: { domain: [2, 20] },
  y: { domain: [2, 14] },
  marks: [
    Plot.linearRegressionY(selected, { x: "x", y: "y", stroke: "orange" }),
    Plot.dot(selected, { x: "x", y: "y", fill: "steelblue", r: 5 })
  ]
})`,
      `md\`All four sets share the same means, the same spread and very nearly the same regression line. Only the picture tells them apart — which is the entire argument for plotting your data.

To use your own numbers, press **✎ edit** on the \\\`anscombe\\\` cell and paste them in. Everything below follows.\``
    ],
    tour: [
      { at: 1, exact: "anscombe", note: "The dataset is **a cell**, not a file you loaded. Edit a number and every view below updates." },
      { at: 2, exact: "Dataset", note: "One control, two readers. Neither the table nor the chart knows the other exists — they both just declare that they read \`selected\`." },
      { at: 5, note: "\`Inputs.table\` is in the standard library, already inside this file." },
      { at: 6, note: "**Plot** draws this. \`Plot.linearRegressionY\` is what makes the point: the fit barely moves between sets." }
    ]
  },
  {
    id: "ui",
    label: "Single file app",
    blurb: "Panels on a snap grid you can drag, resize and add to.",
    sketch: ["grid", "panel", "control", "readout"],
    modules: ["@tomlarkworthy/grid-container"],
    defaults: ["@tomlarkworthy/editable-md", "@tomlarkworthy/robocoop-5", "@tomlarkworthy/svg-lens"],
    imports: {
      "@tomlarkworthy/grid-container": ["gridContainer", "gridControls"],
      "@tomlarkworthy/runtime-sdk": ["runtime", "thisModule"]
    },
    optionalImports: { "@tomlarkworthy/editable-md": ["md"] },
    cells: ({ title }) => [
      `widget = gridContainer(runtime, {
  invalidation,
  module: pageModule,
  columns: 12,
  include: ["hero", "viewof level", "gauge", "controls"],
  layout: {
    atoms: {
      hero: { x: 0, y: 0, w: 8, h: 2 },
      "viewof level": { x: 0, y: 2, w: 4, h: 1 },
      gauge: { x: 4, y: 2, w: 4, h: 2 },
      controls: { x: 0, y: 4, w: 4, h: 2 }
    }
  }
})`,
      `hero = htl.html\`<div style="padding:1em">
  <h2 style="margin:0">A worked example</h2>
  <p style="margin:.4em 0 0">Every panel here is a cell. Hover one for its handle: drag ⠿ to move it, the bottom-right corner to resize, ✎ to edit its code. Move anything and the layout below rewrites itself.</p>
</div>\``,
      `viewof level = Inputs.range([0, 100], { value: 40, step: 1, label: "Level" })`,
      `gauge = htl.html\`<div style="padding:1em">
  <div style="height:14px;background:#e6e6e6;border-radius:7px;overflow:hidden">
    <div style="height:100%;width:\${level}%;background:steelblue"></div>
  </div>
  <p style="margin:.5em 0 0;font:12px system-ui">\${level}%</p>
</div>\``,
      `controls = gridControls()`,
      `viewof pageModule = thisModule()`
    ],
    tour: [
      { at: 0, note: "The grid **is** this cell. Drag a panel and the \`layout:\` literal above rewrites itself — the widget and its source are the same thing." },
      { at: 4, note: "The toolbar is an ordinary cell on the grid, not built-in chrome. **＋ cell** adds any other cell to the surface." },
      { at: 2, exact: "Level", note: "Panels hold the *live* cell, not a copy — this slider still drives \`gauge\` from inside the grid." }
    ]
  },
  {
    // A column like any other: no worked example, but still whatever the tutorial tick asks for.
    id: "blank",
    label: "Blank",
    blurb: "Nothing but the modules you pick.",
    sketch: [],
    modules: [],
    defaults: [],
    optionalImports: { "@tomlarkworthy/editable-md": ["md"] },
    cells: () => [],
    tour: []
  }
]
)};

const _forkModules = function _forkModules(catalogue){return(
// The modules a fork will carry, given the form. Shared by the builder and by the size estimate so
// the two cannot drift — an estimate of a different module list than the one shipped is worthless.
({ template, modules = [], tutorial = true }) => {
  const ANNOTATE = "@tomlarkworthy/annotate";
  const chosen = [...new Set([...template.modules, ...modules])];
  const deps = [...new Set([...catalogue.always.map((m) => m.id), ...(catalogue.cargo || []),
    ...chosen, ...(tutorial ? [ANNOTATE] : [])])];
  // imports are always wired; optionalImports only when that module survived the form.
  const wiring = { ...template.imports };
  for (const [from, names] of Object.entries(template.optionalImports || {}))
    if (deps.includes(from)) wiring[from] = names;
  if (tutorial) wiring[ANNOTATE] = ["annotation"];
  // `chosen` and `cargo` come back out because the builder needs them again to decide which modules
  // earn a tab: what you ticked does, the chrome that arrives whatever you pick does not.
  return { deps, wiring, chosen, cargo: catalogue.cargo || [],
    loaded: [...new Set([...deps, ...Object.keys(wiring)])] };
}
)};

const _bundleSize = function _bundleSize(){return(
// What a fork will weigh, without building it. Every module and every file attachment in this file
// is a <script> block, so the answer is already in the document: walk the import graph out from the
// fork's own modules and add up the blocks it reaches. Everything else — bootloader, runtime,
// inspector, stylesheet — travels whatever you pick, and is the base.
//
// It reads the import graph out of the block text rather than the runtime because the estimate has
// to cover modules this page has never booted.
(() => {
  const size = new Map(), imports = new Map(), attachmentOf = new Map();
  let base = 0;
  for (const s of window.document.querySelectorAll("script[id]")) {
    const id = s.id;
    const bytes = s.textContent.length + id.length + 90;   // the block plus its own tag
    size.set(id, bytes);
    if (s.dataset.mime === "application/javascript" && /^@[^/]+\/[^/]+$/.test(id))
      imports.set(id, [...new Set([...s.textContent.matchAll(/import\("\/(@[^"?]+)\.js/g)].map((m) => m[1]))]);
    else if (/^@[^/]+\/[^/]+\//.test(id)) attachmentOf.set(id, id.split("/").slice(0, 2).join("/"));
    else base += bytes;
  }
  return (mains) => {
    const seen = new Set(), missing = [];
    const walk = (id) => {
      if (seen.has(id)) return;
      if (!imports.has(id)) { missing.push(id); return; }   // not in this file: it cannot ship it
      seen.add(id);
      imports.get(id).forEach(walk);
    };
    mains.forEach(walk);
    let bytes = base;
    for (const id of seen) bytes += size.get(id) ?? 0;
    // A module brings its attachments with it whether the fork reads them or not.
    for (const [aid, mod] of attachmentOf) if (seen.has(mod)) bytes += size.get(aid) ?? 0;
    return { bytes, modules: seen.size, missing };
  };
})()
)};

const _iconBlog = function _iconBlog(svg){return(
// The four column icons are svg-lens drawings, one cell each — svg-lens resolves a drawing by
// matching the node against every variable's value, so they cannot share a cell or live inside the
// chooser. The `drawings` cell moves them into their column headers. Drag one and this rewrites.
svg`<svg viewBox="0 0 44 34" fill="none" stroke-width="1.6">
  <rect x="6" y="2" width="26" height="30" rx="2" stroke="#4f46e5" fill="#6366f1" fill-opacity=".07"/>
  <path d="M11 9h13M11 14h16M11 19h9M11 24h14" stroke="#818cf8"/>
  <circle cx="31" cy="24" r="4" fill="#f59e0b" stroke="none"/>
</svg>`
)};

const _iconDataviz = function _iconDataviz(svg){return(
svg`<svg viewBox="0 0 44 34" fill="none" stroke-width="1.6">
  <rect x="6" y="2" width="32" height="30" rx="2" stroke="#0f766e" fill="#14b8a6" fill-opacity=".07"/>
  <path d="M12 26V14" stroke="#5eead4" stroke-width="3"/>
  <path d="M18 26V8" stroke="#2dd4bf" stroke-width="3"/>
  <path d="M24 26v-9" stroke="#14b8a6" stroke-width="3"/>
  <path d="M30 26V11" stroke="#f59e0b" stroke-width="3"/>
  <path d="M9 29h26" stroke="#0f766e"/>
</svg>`
)};

const _iconUi = function _iconUi(svg){return(
svg`<svg viewBox="0 0 44 34" fill="none" stroke-width="1.6">
  <rect x="4" y="4" width="36" height="26" rx="2" stroke="#7c3aed"/>
  <path d="M4 11h36" stroke="#7c3aed"/>
  <rect x="8" y="15" width="13" height="11" rx="1" stroke="#a78bfa" fill="#a78bfa" fill-opacity=".25"/>
  <rect x="25" y="15" width="11" height="5" rx="1" stroke="#a78bfa"/>
  <circle cx="30.5" cy="24" r="2.5" fill="#10b981" stroke="none"/>
</svg>`
)};

const _iconBlank = function _iconBlank(svg){return(
svg`<svg viewBox="0 0 44 34" fill="none" stroke-width="1.6">
  <rect x="9" y="2" width="26" height="30" rx="2" stroke="#94a3b8" stroke-dasharray="4 3"/>
</svg>`
)};

const _catalogue = function _catalogue(){return(
{
  always: [
    { id: "@tomlarkworthy/lopepage-2", label: "Page layout", why: "Panes, tabs, the ☰ menu and the ⌘K palette." },
    { id: "@tomlarkworthy/save-in-place", label: "Save to disk", why: "Writes the whole notebook back over its own file." }
  ],
  // Shown at the bottom of the chooser as ticked-and-disabled: you get these whatever you pick.
  // Display only — the build takes its module list from `always` + `cargo`. editor-5 and the
  // command palette arrive as dependencies of lopepage-2 rather than as mains of their own.
  //
  // These ship with every notebook, so their tutorial notes would all pile onto the module list
  // where the optional ones sit. `near` puts each beside the guide section that already introduces
  // it instead, and each note says the part the prose cannot: what to press, and what happens.
  mandatory: [
    { id: "@tomlarkworthy/lopepage-2", label: "Page layout", why: "Panes, tabs, the ☰ menu.",
      near: "## Finding your way",
      tour: "**Page layout** — every tab along the top is a whole notebook loaded into this page. Drag one onto an edge and the page splits into panes. The arrangement is written into the address bar as you build it, so the URL you copy carries the layout with it." },
    { id: "@tomlarkworthy/editor-5", label: "Code editor", why: "The edit button on every cell. Shift-Enter runs it.",
      near: "## Changing the code",
      tour: "**Code editor** — it autocompletes every name that is in scope, which is the fastest way to find out what a module gives you: type a module's export and see what comes back. It opens on cells inside the other tabs too, so nothing in this file is read-only." },
    { id: "@tomlarkworthy/command-palette", label: "Command palette", why: "⌘K — finds any cell or module.",
      near: "## Finding your way",
      tour: "**Command palette** — try it now with a word you have seen on a chart or a heading. It searches cell *source*, across every module in the file, including ones you have never opened — so it finds the code behind a thing you can see." },
    { id: "@tomlarkworthy/save-in-place", label: "Save to disk", why: "Writes the notebook back over its own file.",
      near: "## Keeping your work",
      tour: "**Save to disk** — the first save asks the browser for permission to write this file; after that it is one click and the whole notebook goes back over itself. Nothing leaves your machine, and there is no version but the file." },
    { id: "@tomlarkworthy/fileattachments", label: "File attachments", why: "Data kept inside the notebook file itself — a CSV, an image, a font — read back with FileAttachment.",
      near: "## What you can use without importing anything",
      tour: "**File attachments** — drop a CSV or an image anywhere on this page and pick **Attach as file attachment**. You choose which module owns it, can rename it, and can have it gzipped. Then `FileAttachment(\"prices.csv\").csv({typed: true})` reads it back — `.text()`, `.json()`, `.image()` and `.arrayBuffer()` as well. It is written into the HTML on the next save, so the data travels with the notebook and there is no second file to lose. Its own tab lists everything attached, by owning module, with sizes." },
    { id: "@tomlarkworthy/import-wizard-js", label: "Module import", why: "Lets you drag a module in from another notebook.",
      near: "## Changing your mind about a module",
      tour: "**Module import** — the dialog that appears when you drop something on the page comes from three importers: one for a tab dragged from another notebook, one for a `.js` file, one for a whole notebook. That is why a drag from any lopecode page works, wherever it came from." },
    { id: "@tomlarkworthy/runtime-sdk", label: "Runtime SDK", why: "Metaprogramming of the Observable runtime: the handle every other module reaches the dataflow through.",
      near: "## How the page thinks",
      tour: "**Runtime SDK** — the dataflow graph is reachable from your own cells: `import {runtime, main, lookupVariable} from \"@tomlarkworthy/runtime-sdk\"` and you can read, watch or rewrite any cell while the page runs. The editor, the palette and the exporter are written this way — as ordinary notebook code, with no privileged access." },
    { id: "@tomlarkworthy/plugin-registry", label: "Plugins", why: "The bus modules meet on: one adds to a named set, another watches it, and neither imports the other.",
      near: "## How the page thinks",
      tour: "**Plugins** — the ☰ menu is not a list inside the page layout; it is whatever registered itself. `import {plugins} from \"@tomlarkworthy/plugin-registry\"`, then `plugins.add(\"lp2-menu\", item, {invalidation})` adds your own entry and hands back a function that removes it. The other side is `plugins.get(name)`, which yields the whole set again on every change; Save to disk and the agent's tools are wired this way. The two sides agree on a name and nothing else. One catch: a module only registers while it is running, so a plugin has to be booted to appear." }
  ],
  // Mains for their side effect only: each registers an lp2-import probe, and a plugin module
  // that is not a main never runs. Without them a module dragged in from another notebook opens
  // a dialog that says "No importer handles this drop." No tab, no entry in the module list.
  cargo: [
    "@tomlarkworthy/import-wizard-js",
    "@tomlarkworthy/import-wizard-file",
    "@tomlarkworthy/import-wizard-notebook"
  ],
  optional: [
    // `pin` — the tour has to be a pinned note because it points at something on the page (the note
    // itself, the pane at the bottom). Everything else reads better as prose in the module section.
    { id: "@tomlarkworthy/editable-md", label: "Editable prose", why: "Click any paragraph to rewrite it — the edit rewrites the cell. Without it, markdown still renders; it just is not click-to-edit.", pin: true, tour: "**Editable prose** — click this sentence in the page and type. What you are editing is the `md` cell itself, so the change is part of the notebook, not a comment on it." },
    { id: "@tomlarkworthy/annotate", label: "Annotations", why: "Pin notes to any cell, word or shape. Tutorials are built out of these.", pin: true, tour: "Every pinned note on this page — including this one — is an annotation, and each is a pair of ordinary cells. Drag it by its title bar, ✎ to rewrite it, ⌖ to re-aim it at something else, × to delete it." },
    { id: "@tomlarkworthy/robocoop-5", label: "AI agent", why: "Describe a change in the bottom pane and it edits the cells for you.", pin: true, tour: "**Roboco-op** — the pane at the bottom. Tell it what you want in words; it writes and rewrites the cells of this notebook, and you can watch it happen." },
    { id: "@tomlarkworthy/svg-lens", label: "SVG editor", why: "Draw on the canvas and the SVG source that drew it rewrites itself as you drag.", tour: "**SVG editor** — its tab holds a canvas, a toolbar and the source, side by side. Pick a tool (**V** select, **R** rect, **E** ellipse, **L** line, **T** text, **P** pen, **S** scribble), draw, then drag a shape or one of its handles: the source panel rewrites *as you drag*, and the inspector on the right edits any attribute by name. To get the same editing on a drawing of your own, put `import {svg} from \"@tomlarkworthy/svg-lens\"` in a cell — that shadows the built-in `svg` tag, so every ``svg`<svg>…</svg>` `` cell in this notebook becomes editable in place. Animations, gradients and `${}` holes in the template survive the round trip, because it edits the text rather than reparsing it." },
    { id: "@tomlarkworthy/grid-container", label: "Snap grid", why: "Arrange cells as draggable, resizable panels.", tour: "**Snap grid** — turns a set of cells into panels you can arrange. Hover one for its handle: drag ⠿ to move it, the bottom-right corner to resize. As you do, the `layout:` object written in the grid's own cell changes to match, so the arrangement is saved for the same reason everything else is — it *is* code, and you can edit the numbers by hand instead if you prefer. `include:` lists which cells appear as panels; add a name there and it joins the grid. Cells left out still run, they just are not shown." },
    { id: "@tomlarkworthy/sticky", label: "Sticky inputs", why: "A slider that remembers where you left it — by rewriting its own cell as you move it.", tour: "**Sticky inputs** — wrap any view: `viewof cutoff = sticky(Inputs.range([0, 2000], {value: 440}), 440)`. Move the slider and the `440` in that cell is rewritten to where you left it, so the position survives a save and a reload. Nothing is stored outside the file; the value *is* source code." },
    { id: "@tomlarkworthy/tests", label: "Unit tests", why: "Name a cell test_something and it becomes a test. A live dashboard shows what passes.", tour: "**Unit tests** — any cell whose name starts with `test_` is a test, anywhere in the notebook, and it passes if it does not throw. Add `import {tests} from \"@tomlarkworthy/tests\"` and put `tests()` in a cell to get the dashboard. It is reactive like everything else: edit a cell and the row goes red or green while you watch." },
    { id: "@tomlarkworthy/debugger-2", label: "Dataflow debugger", why: "A timeline of every cell: waiting on its inputs, computing, resolved or failed.", tour: "**Dataflow debugger** — `import {debugger as ndd} from \"@tomlarkworthy/debugger-2\"`, then put `ndd()` in a cell. Every variable gets a lane on a timeline showing when it was blocked on its dependencies, when it ran and what it settled to. This is how you find out *why* something recomputed, or why it never did." },
    { id: "@tomlarkworthy/claude-code-pairing", label: "Claude Code pairing", why: "Connect a Claude Code session in your terminal to this running notebook.", tour: "**Claude Code pairing** — connects a terminal session of Claude Code to this page while it is running. Its tab shows a token; run `claude --channels server:lopecode` in a terminal, paste the token, and the two are joined. From there Claude can list the cells, read their source, define new ones and watch values change — against the live page, not a copy on disk, so you both see the same thing at the same time. It is how this notebook was built. Different from the agent pane: that one lives in the page, this one is your own terminal with your own tools and your own filesystem." },
    { id: "@tomlarkworthy/at-write", label: "Publish to atproto", why: "Push the notebook to your Bluesky account as a shareable bundle.", tour: "**Publish to atproto** — puts a copy on your Bluesky account. Sign in on its tab with your handle and an app password, then push; what comes back is a link. Whoever opens it gets the entire working notebook — every module, every attachment, running — because the notebook *is* the file, and there is no server of mine in the path. Your account hosts it, so you can delete it, and nothing you publish depends on this page still existing." },
    { id: "@tomlarkworthy/local-change-history", label: "Change history", why: "Replay every edit you have made in this browser.", tour: "**Change history** — every edit made in this browser is committed to a git repository held in the browser itself, one branch per notebook. Its tab lets you scrub back through them and read what a cell used to say, which is the safety net for editing a cell you did not write. It is local: it does not travel with the file when you send it to someone, and clearing your browser storage clears it. ☰ → Clear history wipes just this notebook's branch." }
  ]
}
)};

const _guide = function _guide(catalogue)
{
  // Orientation that ships with EVERY notebook this page hands out, whatever template or modules
  // were picked. Someone who has never seen lopecode lands here first: what a cell is, how to get
  // around, how to keep the file, who to ask. The module list is generated from what actually
  // shipped, so a ticked module is never left unexplained.
  const byId = new Map([...catalogue.always, ...catalogue.mandatory, ...catalogue.optional].map((m) => [m.id, m]));
  const coreIds = catalogue.mandatory.map((m) => m.id);
  // The list is interpolated into a template literal that becomes cell source, so a backtick or a
  // $ in a catalogue entry would close the literal and the whole cell would fail to parse.
  const esc = (s) => String(s).replace(/[`\\$]/g, (c) => "\\" + c);
  // Where a module's tutorial goes. A tour that is `near` a guide section or `pin`ned to the page is
  // a floating note, so the inventory keeps its one-liner; everything else has no other home, and a
  // paragraph here has room a 270px note does not — which is the point of writing them at length.
  // The heading already carries the label, so the tour's own "**Label** — " opener comes off — and
  // the sentence has to be re-capitalised, or every entry reads "its tab holds a canvas".
  const entry = (m) => `### ${esc(m.label)}\n\n${esc(
    m.near || m.pin || !m.tour ? m.why
      : m.tour.replace(/^\*\*[^*]+\*\* — /, "").replace(/^./, (c) => c.toUpperCase()))}`;

  // The jump list, as a cell of the fork. It resolves a heading by TEXT at click time rather than
  // by id: md gives its headings no ids, and a generated id would go stale the moment a reader
  // rewrote the heading — which they are invited to do. Scoped to this notebook's own root, or a
  // heading of the same name in another tab could steal the jump.
  const contents = (headings) => [
    "contents = {",
    `  const items = ${JSON.stringify(headings)};`,
    "  const nav = htl.html`<nav style=\"margin:.2em 0 1.4em;padding:.6em 0 .6em 1em;border-left:2px solid currentColor;border-color:color-mix(in srgb, currentColor 25%, transparent);font-size:.92em;line-height:1.65\"></nav>`;",
    "  const scope = () => nav.closest(\".observablehq-root\") || window.document;",
    "  for (const it of items) {",
    "    const a = htl.html`<a href=\"#\" style=\"display:block;text-decoration:none;color:inherit\">${it.text}</a>`;",
    "    a.style.paddingLeft = (it.depth - 2) * 1.1 + \"em\";",
    "    if (it.depth > 2) a.style.opacity = \".7\";",
    "    a.onmouseenter = () => a.style.textDecoration = \"underline\";",
    "    a.onmouseleave = () => a.style.textDecoration = \"none\";",
    "    a.onclick = (e) => {",
    "      e.preventDefault();",
    "      const h = [...scope().querySelectorAll(\"h2, h3\")].find((n) => n.textContent.trim() === it.text);",
    "      if (h) h.scrollIntoView({ behavior: \"smooth\", block: \"start\" });",
    "    };",
    "    nav.append(a);",
    "  }",
    "  return nav;",
    "}"
  ].join("\n");
  return ({ title, ids }) => {
    // The core modules are not in `ids` — editor-5, the palette and the SDK arrive as dependencies
    // of lopepage-2 rather than as mains — but they ship with every notebook, so list them anyway.
    const listed = [...ids.filter((id) => byId.has(id) && !coreIds.includes(id)), ...coreIds];
    const list = listed.map((id) => entry(byId.get(id))).join("\n\n");
    const publishes = ids.includes("@tomlarkworthy/at-write");
    const cells = [
      `md\`# ${title}\``,
      `md\`## Start here

**Everything on this page is a cell.** This paragraph is one. So are the headings, the controls and the charts below. Nothing here is a document with code bolted on: the document *is* the code.

The quickest change you can make: **click any prose and type.** What you are editing is the cell that produced it.

Now drag this slider.\``,
      `viewof price = Inputs.range([0, 50], { value: 12, step: 1, label: "price" })`,
      `quantity = 3`,
      `total = price * quantity`,
      `md\`\${quantity} × \${price} = **\${total}**\``,
      `md\`## How the page thinks

Four cells just moved together, and none of them was told to. Here is the whole trick.

A cell is **a name and an expression** — \\\`total = price * quantity\\\`. Cells refer to each other **by name**, and that is the only wiring there is. You never say *when* anything runs: change \\\`price\\\` and the runtime reruns \\\`total\\\`, then the sentence that reads \\\`total\\\`, and then it stops. Nothing else is touched, and nothing can get out of step. It is a spreadsheet with real code in the boxes.

Cells are **declarations, not statements**, and that has consequences worth knowing before you write your own:

- **Order on the page does not matter.** \\\`total\\\` would work just as well above \\\`price\\\`. Dependencies decide what runs, not layout — so you can arrange the page for a reader instead of for the machine.
- **A name belongs to exactly one cell.** \\\`viewof price\\\` above is the *only* place \\\`price\\\` is set. To change it, you change that cell — you cannot assign to it from somewhere else.
- **\\\`viewof\\\` has two faces.** \\\`viewof price\\\` is the slider you can see; plain \\\`price\\\` is the number it is currently on. One cell, both.

That covers almost everything. There is an escape hatch called \\\`mutable\\\` for the rare case where a cell really must be written to from elsewhere — you can go a long way without it.\``,
      `md\`## What you can use without importing anything

A handful of names are always in scope. You have already used one — \\\`md\\\` — and the rest work the same way: a tag in front of a template literal, or a plain function.

**Markup, as tagged template literals:**

- \\\`md\\\` — markdown, as in every paragraph on this page.
- \\\`html\\\` and \\\`htl\\\` — HTML. \\\`htl\\\` is the one to reach for: it escapes what you interpolate and accepts real event handlers.
- \\\`svg\\\` — an SVG element.
- \\\`tex\\\` — LaTeX, rendered by KaTeX.
- \\\`mermaid\\\` — flowcharts, sequence and state diagrams, in mermaid's own syntax.

**Everything else:**

- \\\`Inputs\\\` — the sliders, checkboxes, tables and file pickers this guide has been using.
- \\\`Plot\\\` and \\\`d3\\\` — Observable Plot for charts, D3 underneath it.
- \\\`FileAttachment\\\` — data stored inside this very file, read back as text, JSON, CSV, an image or bytes.
- \\\`Generators\\\`, \\\`Mutable\\\`, \\\`now\\\`, \\\`width\\\` — streams, the escape hatch mentioned earlier, the clock, and the current width of the pane.
- \\\`require\\\` — pull an npm package in at runtime.

Two are worth trying immediately, because they read as prose and come out as pictures. Press **➕** below any cell, paste one in, and Shift-Enter:

\\\`\\\`\\\`
tex\\\`E = mc^2\\\`
\\\`\\\`\\\`

\\\`\\\`\\\`
mermaid\\\`graph LR; edit --> run --> redraw --> edit\\\`
\\\`\\\`\\\`

Like \\\`md\\\`, both interpolate. Putting \\\`\\\${total}\\\` inside a \\\`tex\\\` formula drops the live value into the equation, and it re-renders every time that value changes — the same rule as everywhere else on the page.

**These fetch themselves on first use.** \\\`tex\\\`, \\\`mermaid\\\`, \\\`Plot\\\`, \\\`d3\\\` and anything you \\\`require\\\` come from a CDN the first time a cell asks for one, so that first render needs a network connection. \\\`md\\\`, \\\`html\\\`, \\\`htl\\\`, \\\`svg\\\` and \\\`Inputs\\\` are inside this file already and work with no connection at all.\``,
      `md\`## Changing the code

Every cell has a bar along its right-hand side:

- **⠿** drag to reorder the cell
- **➕** add a new cell below it
- **edit** open the cell's code

Press **edit** and a code editor opens in place, with highlighting and autocomplete. **Typing changes nothing on its own — press ⇧ Shift-Enter to run it.** The cell recomputes, everything downstream of it follows, and the page redraws.

Try it on \\\`quantity\\\` above: open it, make it \\\`10\\\`, press Shift-Enter, and watch the sentence change without you touching the sentence.

This works on **any cell in the notebook**, including the ones inside the modules in the other tabs. There is no separate source file to go and find — what you are reading is what you are editing.\``,
      `md\`## When a cell goes red

Cells fail in isolation. **A broken cell never breaks its neighbours** — the rest of the page carries on with the last good values, so you can always read your way out of a mistake. Four messages cover nearly everything:

- **\\\`x is defined more than once\\\`** — two cells claim the same name, and *both* go red. Rename one, or delete the one you did not mean to write. This is the usual result of copying a cell and forgetting to rename it.
- **\\\`circular definition\\\`** — two cells read each other, directly or round a longer loop, so neither can go first. Break the ring by making one of them stand on its own.
- **\\\`x is not defined\\\`** — a cell asked for a name nothing declares. Usually a typo, or a cell you deleted while something downstream still wanted it.
- **anything else** — the error your own code threw, shown where the cell would have been. The message and its stack are right there in place.

Fixing the cell is the whole recovery procedure: edit it, Shift-Enter, and everything that was waiting on it comes back on its own. Nothing needs restarting, and nothing else needs re-running.\``,
      `md\`## Finding your way

- **The tabs along the top are modules** — whole notebooks loaded into this page. Click one to open it. Each carries its own documentation and demos, so opening a module is how you learn what it does.
- **☰ at the top left** is the menu — saving, downloading, forking, and **Edit mode**, which turns on the editing handles down the side of every cell.
- **⌘K** (**Ctrl+K** on Windows and Linux) opens the command palette. Type a **module name** to open it as a tab, or type anything else to **search every cell in the notebook** — including cells inside modules you have not opened yet. It is the fastest way to find where something lives.
- **To change the look**, press ⌘K, type \\\`theme\\\` and open **@tomlarkworthy/themes**. The picker there restyles the whole page — air, coffee, cotton, deep-space, glacier, ink.
- **Drag a tab** onto an edge to split the page into panes.\``,
      `md\`## Keeping your work

This file **is** the notebook. Code, data, prose, layout and every module above are inside the one HTML file you opened — there is no server and no account. Nothing you change is saved until you say so.

Open the **☰ menu at the top left**. It holds:

- **Save in place** — writes the whole notebook, edits and all, back over the file you opened. This is the one you want most of the time.
- **Download** — hands you a fresh copy instead, leaving the original alone.
- **Fork (new tab)** — opens a throwaway copy to experiment in.

Save in place needs a real file to write to. **If the address bar starts with \\\`blob:\\\` you are looking at a preview**, and Save in place has nowhere to go — use **Download** once, open the file you got, and save normally from there.${
  publishes ? "\n\nThe **Publish** tab puts a copy on your atproto account, so a link is all anyone else needs." : ""
}\``,
      `md\`## Changing your mind about a module

Say you skipped **Publish to atproto** when you made this notebook, and now you want it. You do not start again — you go and fetch it.

**\\\`quick_start.html\\\`, the notebook you made this one from, carries every module there is.** Open it in a second window and:

1. In **quick_start**, press **⌘K** and type the module's name — \\\`at-write\\\` — then press Enter. It opens as a tab.
2. **Drag that tab** out of the quick_start window and **drop it anywhere on this page**.
3. A dialog appears: choose **Install as module**, check the name, press **Install**.

The module is live immediately, with a tab of its own and its own documentation. Then **☰ → Save in place** to write it into the file for good — until you save, it lasts only as long as the page is open.

The same drop works for a \\\`.js\\\` file or another whole notebook, and any lopecode notebook can be the source: **every tab you see anywhere is draggable.**

Anything you install this way brings its own documentation and demos with it, because that is all a module is.\``,
      `md\`## Someone to ask

The pane at the bottom is **Roboco-op**, an AI that edits this notebook for you. Open **⚙ settings** in that pane, paste an API key, then just say what you want — *"add a bar chart of the table above"* — and it writes the cells.

It is looking at the same notebook you are, so you can ask it what something does as easily as you can ask it to change something.\``,
      `md\`## What is in this notebook

${list}

Each of these has a tab at the top of this page, holding its own guide and worked examples. Nothing in them is privileged — they are cells like the ones you are about to write.\``
    ];
    // A jump list, second only to the title. The guide is written to be read through once and
    // dipped into afterwards, and by then a reader wants one section, not all of them. Built from
    // the headings the cells actually carry rather than a list kept beside them, so it cannot fall
    // out of step with the prose — including a heading the reader adds later.
    // A section heading is the first thing in its cell, so it sits behind the `md\`` that opens the
    // source — only the ### entries inside the interpolated module list start their own line.
    // Missing that prefix costs every ## section, which is most of what a reader wants to jump to.
    const headings = cells.flatMap((src) =>
      [...src.matchAll(/^(?:md`)?(#{2,3}) (.+)$/gm)].map((m) => ({ depth: m[1].length, text: m[2].trim() })));
    cells.splice(1, 0, contents(headings));
    return cells;
  };
};

const _spawnNotebook = function _spawnNotebook(runtime,compile,exportToHTML,cssForTheme,catalogue,guide,forkModules)
{
  // Builds a new notebook in a runtime of its own. exporter-3 derives the module blocks from
  // the runtime it is handed, so a fresh one carries only the chosen modules — this page stays
  // untouched and the result is a fraction of its size.
  const escape = (s) => String(s).replace(/[`\\$]/g, (c) => "\\" + c);
  const AGENT = "@tomlarkworthy/robocoop-5";
  const ANNOTATE = "@tomlarkworthy/annotate";
  const PAGE = "@tomlarkworthy/lopepage-2";

  return async ({ template, name, title, modules = [], tutorial = true, theme = null }) => {
    const fresh = new runtime.constructor();
    // lopecode's bootloader puts fileAttachments on the runtime INSTANCE, not the prototype —
    // without it, every module that owns attachments throws in its define.
    for (const k of Object.getOwnPropertyNames(runtime))
      if (typeof runtime[k] === "function" && typeof fresh[k] !== "function") fresh[k] = runtime[k];
    // The same list the chooser weighs — see `forkModules`.
    const { deps, wiring, chosen, cargo, loaded: wanted } = forkModules({ template, modules, tutorial });

    const loaded = new Map();
    for (const dep of wanted)
      loaded.set(dep, fresh.module((await window.importShim(`/${dep}.js?v=4`)).default));

    // Blank keeps the imports and drops the content, so you start on an empty page with
    // everything already in reach.
    const seed = fresh.module();
    const pidOf = new Map();
    // The column decides the worked example; the tutorial tick decides whether the explanatory
    // material comes with it. "Blank" is a column like any other, so you can have a bare notebook
    // with the guide, or a worked example with none.
    const intro = tutorial ? guide({ title: escape(title), ids: deps }) : [`md\`# ${escape(title)}\``];
    const body = template.cells({ title: escape(title), name });
    const sources = [...intro, ...body];
    sources.forEach((source, i) => {
      // new Function rather than eval: no scope capture. Template cells cannot use dynamic import().
      for (const [j, spec] of compile(source).entries()) {
        const pid = `_${template.id}_${i}_${j}`;
        if (j === 0) pidOf.set(i, pid);
        seed.variable().define(spec._name, spec._inputs, new Function(`return (${spec._definition})`)()).pid = pid;
      }
    });

    // A tutorial chunk is two ordinary cells — annotation_x and annotation_x_note — exactly what
    // the annotate UI writes when you pin a note by hand. Only chosen modules get one.
    if (tutorial && deps.includes(ANNOTATE)) {
      // tour indices address the template's own cells, which now sit after the guide.
      const chunks = (template.tour || []).map((c) => ({ ...c, at: c.at + intro.length }));
      // Only the modules whose tour points AT something get a note; the rest are prose in the
      // module section. Eleven notes on one anchor left a 3000px column of boxes hanging below the
      // end of the notebook — a gutter can hold a few notes, not a chapter.
      const explained = catalogue.optional.filter((m) => m.tour && m.pin && deps.includes(m.id));
      chunks.push(...explained.map((m) => ({ at: intro.length - 1, exact: null, note: m.tour })));
      // The core modules ship whatever was ticked, so their notes go beside the guide section that
      // introduces each one rather than onto the module list with the optional ones. `near` matches
      // the section heading in the guide's own source; a miss falls back to the module list.
      for (const m of catalogue.mandatory) {
        if (!m.tour) continue;
        const at = m.near ? intro.findIndex((s) => s.includes(m.near)) : -1;
        chunks.push({ at: at < 0 ? intro.length - 1 : at, exact: null, note: m.tour });
      }
      // Notes fan down a right-hand gutter rather than sitting on their anchor: annotate has no
      // collapsed state, so several open at once have to be given room. dy is measured from the
      // anchor, so notes sharing one anchor have to step past each other — a fixed step is wrong
      // because a long note is twice the height of a short one and the one below lands on it.
      // Step by the note's own estimated height instead, and start over at each new anchor, since
      // the anchors are whole guide sections apart. Calibrated against measured boxes at w=270:
      // ~46 characters to a 19px line, plus the title bar. tools/probe-note-layout.mjs checks it.
      const heightOf = (note) => 64 + Math.ceil(note.length / 44) * 20;
      // How far down the page the next anchor sits. Deliberately UNDER-estimated — guessing too
      // high is what drops a note onto the one above it — so a distant anchor gives the gutter back
      // and two adjacent cells barely do. Source length only predicts height for prose; a data or
      // viewof cell renders as a table an inch tall however long its source is, so it gets a floor.
      const advance = (from, to) => sources.slice(from, to)
        .reduce((n, s) => n + (/^\s*md`/.test(s) ? 24 + Math.ceil(s.length / 110) * 20 : 40), 0);
      chunks.sort((a, b) => a.at - b.at);
      let dy = 10;
      let lastAt = chunks.length ? chunks[0].at : 0;
      chunks.forEach((chunk, k) => {
        const pid = pidOf.get(chunk.at);
        if (!pid) return;
        if (chunk.at !== lastAt) { dy = Math.max(10, dy - advance(lastAt, chunk.at)); lastAt = chunk.at; }
        // dx clears the prose column (~630px) so a note never lands on the text it is about.
        const anchor = { pid, box: { dx: 660, dy, w: 270 } };
        dy += heightOf(chunk.note) + 20;
        if (chunk.exact) anchor.quote = { prefix: "", exact: chunk.exact, suffix: "" };
        seed
          .variable()
          .define(`annotation_tut${k}`, ["annotation"], new Function(
            "annotation",
            `return annotation(${JSON.stringify(anchor)});`
          )).pid = `_tut${k}`;
        seed
          .variable()
          .define(`annotation_tut${k}_note`, ["md"], new Function(
            "md",
            `return md\`${chunk.note.replace(/[`\\$]/g, (c) => "\\" + c)}\`;`
          )).pid = `_tut${k}note`;
      });
    }

    // Module naming reads the specifier out of the definition's *source*, so it has to be a
    // literal: a closed-over `/${from}.js` stringifies unresolved and exports as "<unknown 0.42>".
    const loader = (from) =>
      new Function("runtime", `return async () => runtime.module((await window.importShim("/${from}.js?v=4")).default);`)(fresh);
    for (const [from, names] of Object.entries(wiring)) {
      seed.define(`module ${from}`, [], loader(from));
      for (const n of names) seed.define(n, [`module ${from}`, "@variable"], (_, v) => v.import(n, _));
    }

    // Module imports are lazy — `module X` builds its Module only when the variable computes, and
    // the exporter can only serialise modules that exist in the runtime it is handed. Unforced, the
    // fork ships import bridges pointing at blocks that were never written ("prosemirror is not
    // defined"). Loop, because a module that loads pulls in imports of its own. Same forcing that
    // module-map's module_definition_variables does.
    const failed = [];
    for (let round = 0; round < 12; round++) {
      const pending = [...fresh._variables].filter(
        (v) => typeof v._name === "string" && v._name.startsWith("module ") && v._value === undefined &&
          !failed.includes(v._name)
      );
      if (!pending.length) break;
      await Promise.all(pending.map(async (v) => {
        try {
          v._value = await v._definition();
        } catch (e) {
          failed.push(v._name);
          console.error("[blank-notebook]", v._name, e);
        }
      }));
    }
    // Shipping a bridge whose block is missing is worse than not shipping at all — say so.
    if (failed.length) throw new Error(`could not load ${failed.join(", ")} — the fork would be broken`);

    fresh.mains = new Map([
      [PAGE, loaded.get(PAGE)],
      [name, seed],
      ...deps.filter((d) => d !== PAGE).map((d) => [d, loaded.get(d)])
    ]);

    // The agent sits in the bottom quarter: a column layout survives a phone, and there is
    // someone to talk to the moment the page opens.
    // Only what was ticked earns a tab; the always-on modules are chrome, not destinations.
    const tabs = [name, ...deps.filter((d) =>
      d !== PAGE && d !== AGENT && !cargo.includes(d) && chosen.includes(d))];
    // The agent, when chosen, sits in the bottom quarter; without it there is no pane to reserve.
    const hash = deps.includes(AGENT)
      ? `#view=C100(S75(${tabs.join(",")}),S25(${AGENT}))`
      : `#view=S100(${tabs.join(",")})`;
    // The chosen theme is baked in at export: exporter-3 writes options.style out as the fork's CSS
    // blocks, which is also what the themes module sniffs, so the fork opens on that theme and its
    // own theme picker agrees. Left unset, the fork inherits whatever this page is wearing.
    // cssForTheme fetches over the network for a theme this file has not cached, so a failure here
    // is expected offline — fall back to inheriting rather than losing the whole build, and say so.
    let style = null;
    if (theme) {
      try { style = await cssForTheme(theme); }
      catch (e) { console.warn("[blank-notebook] theme", theme, "unavailable —", e); }
    }
    const resp = await exportToHTML({
      mains: fresh.mains, runtime: fresh,
      options: { title, hash, ...(style ? { style } : {}) }
    });
    return { html: resp?.source ?? resp, hash, themed: !theme || !!style };
  };
};

const _pageTitle = function _pageTitle(htl){return(
// @tomlarkworthy/modules reads a module's title off the FIRST cell it defines, taking the h1 out of
// whatever that cell returns. The banner below is an <svg>, which has no h1 to give, so the title
// lives here instead — first, and hidden, since the banner is what you are meant to look at.
htl.html`<h1 style="display:none">Lopecode Quickstart</h1>`
)};

const _heading = function _heading(svg){return(
// `svg` here is svg-lens's tag, not the builtin: drag anything in this banner and the source below
// rewrites itself. Nothing may wrap it — svg-lens finds the cell by matching this node against
// every variable's value, so the cell has to BE the <svg>.
//
// The mark is the lopecode disk, redrawn as strokes rather than imported from exporter-3. It cannot
// be both: exporter-3's disk_svg is filled silhouettes, so there is no line to thin, and an <image>
// referencing it is an isolated document that currentColor cannot reach. Drawn here it takes the
// wordmark's colour on every theme and svg-lens can edit it, at the cost of no longer tracking
// exporter-3's copy — same composition, so a change there is a change to make here too.
// pointer-events="all" because a fill="none" shape is only grabbable by its stroke, a 1.5px target.
svg`<svg viewBox="27 22 270 70" width="100%" style="max-width:520px;display:block;overflow:visible">
  <defs>
    <linearGradient id="qs-sweep" x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="currentColor" stop-opacity="0.45"/>
      <stop offset="0.42" stop-color="currentColor" stop-opacity="0.45"/>
      <stop offset="0.5" stop-color="steelblue" stop-opacity="1"/>
      <stop offset="0.58" stop-color="currentColor" stop-opacity="0.45"/>
      <stop offset="1" stop-color="currentColor" stop-opacity="0.45"/>
      <animateTransform attributeName="gradientTransform" type="translate" values="-1.3 0; 1.3 0" dur="5s" repeatCount="indefinite"/>
    </linearGradient>
  </defs>
  <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" pointer-events="all">
    <path d="M34 34 H66 L76 44 V79 A3 3 0 0 1 73 82 H34 A3 3 0 0 1 31 79 V37 A3 3 0 0 1 34 34 Z"/>
    <path d="M41 34 V43 H59 V34 H56 V39 H53 V34 Z"/>
    <circle cx="54" cy="58" r="6"/>
    <circle cx="54" cy="58" r="2"/>
    <path d="M40 74 h3 M47 74 h13"/>
  </g>
  <text x="106" y="61" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:38px;letter-spacing:0.5px" fill="currentColor">lopecode</text>
  <text x="293" y="85" text-anchor="end" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;letter-spacing:6.5px" fill="url(#qs-sweep)">QUICKSTART</text>
</svg>`
)};

const _drawings = function _drawings(gallery,heading,iconBlog,iconDataviz,iconUi,iconBlank){
  // Puts the banner in the table's empty top-left corner, which is otherwise dead space as tall as
  // the type headers. It is MOVED rather than rendered there because svg-lens resolves a drawing's
  // cell by matching the node against every variable's value: the banner has to remain the value of
  // `heading`. Rendering it inside `gallery` would make the chooser its owner and kill editing.
  //
  // A gesture rewrites `heading`, so the node is a new one after every drag. The inspector puts that
  // new node back in the heading cell's own container first — a dependent cannot run until its input
  // has resolved, which is after the observer is told — and this re-adopts it. Depending on
  // `gallery` (not the other way round) is what keeps a drag from rebuilding the whole chooser and
  // discarding the ticks and the selected type.
  const put = (sel, node) => {
    const slot = gallery.querySelector(sel);
    if (slot) slot.replaceChildren(node);
  };
  put(".qs-brand", heading);
  put('.ico[data-icon="blog"]', iconBlog);
  put('.ico[data-icon="dataviz"]', iconDataviz);
  put('.ico[data-icon="ui"]', iconUi);
  put('.ico[data-icon="blank"]', iconBlank);
  return window.document.createDocumentFragment();  // nothing of its own to show
};

const _gallery = function _gallery(htl,templates,catalogue,spawnNotebook,forkModules,bundleSize,linkTo,navigate,themes,current_theme)
{
  const KEY = "lopecode.quick_start.tutorial";
  const short = (id) => id.replace(/^@[^/]+\//, "");
  // A fork lives on an opaque origin, where touching storage throws — and an uncaught throw here
  // costs the whole chooser. Remembering the tick is worth less than the page.
  const remember = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };
  const stored = remember(() => window.localStorage.getItem(KEY), null);

  const state = {
    template: templates[0],
    // ticked by default, but the reader's answer is remembered across visits
    tutorial: stored === null ? true : stored === "true",
    picked: new Set(templates[0].defaults)
  };
  const requiredBy = (t) => new Set(t.modules);

  // lopepage-2's `open=` intent pushes the module into the FIRST stack and focuses it, which hides
  // this page behind a tab. To get a genuine aside we write `view=` ourselves: append the target as
  // a stack of the root row, and reuse that one slot on the next click so repeated clicks neither
  // nest nor pile up.
  const SELF = "@tomlarkworthy/blank-notebook";   // this module — the stack we must not disappear into
  let aside = null;
  const openAside = (target) => {
    const parts = location.hash.replace(/^#/, "").split("&").filter(Boolean);
    const i = parts.findIndex((p) => p.startsWith("view="));
    if (i < 0) { navigate(linkTo(target)); return; }   // no layout to preserve
    let view = parts[i].slice(5);
    if (aside) view = view.replace(`,S30(${aside})`, "");
    // A tab sharing this page's own stack hides the page the moment it is focused, so pull it out
    // and let it take the aside slot instead.
    const stack = view.match(new RegExp(`[SCR]\\d*\\([^()]*${SELF}[^()]*\\)`));
    if (stack && stack[0].includes(target))
      view = view.replace(stack[0], stack[0].replace(`,${target}`, "").replace(`${target},`, ""));
    else if (view.includes(target)) { navigate(linkTo(target)); return; }  // visible elsewhere — focus it
    view = /^R/.test(view) ? view.replace(/\)$/, `,S30(${target}))`) : `R100(${view},S30(${target}))`;
    aside = target;
    parts[i] = "view=" + view;
    navigate("#" + parts.join("&"));
  };
  const modLink = (m) => {
    // href stays a real link so middle-click and copy-link still work
    const a = htl.html`<a class="mod" href=${linkTo(m.id)} title=${"Open " + m.id + " beside this page"}>${m.label}</a>`;
    a.onclick = (e) => { e.preventDefault(); openAside(m.id); };
    return a;
  };

  const title = htl.html`<input type="text" value="My notebook">`;
  const file = htl.html`<input type="text" value="my-notebook">`;
  const status = htl.html`<span class="status"></span>`;
  const weight = htl.html`<span class="weight"></span>`;
  // What the fork will weigh, before building it. Counted off the same module list the builder
  // uses, so the two cannot disagree about what is being shipped.
  const estimate = () => {
    const { loaded } = forkModules({ template: state.template, modules: [...state.picked], tutorial: state.tutorial });
    const { bytes, modules } = bundleSize(loaded);
    weight.textContent = `≈ ${(bytes / 1e6).toFixed(1)} MB · ${modules} modules`;
  };
  // The look is chosen here rather than left to be found later: `current_theme` is the asset list
  // this page is wearing, so the default is "the same as this one".
  const themeNames = [...themes.keys()];
  const here = [...themes.entries()].find(([, urls]) => urls === current_theme)?.[0] ?? themeNames[0];
  const theme = htl.html`<select>${themeNames.map((n) =>
    htl.html`<option value=${n} selected=${n === here}>${n}</option>`)}</select>`;
  // The corner is empty and as tall as the type headers beside it — the banner is adopted into it
  // by the `brand` cell rather than sitting in a band of its own. See that cell for why it is moved
  // instead of rendered here: the banner has to stay the value of its own cell for svg-lens.
  const head = htl.html`<tr><th class="qs-brand"></th></tr>`;
  const body = htl.html`<tbody></tbody>`;

  // Built once, not per draw: the icons are drawings owned by their own cells and moved in here by
  // `drawings`, so a header rebuilt on every click would throw them away. Selecting a type only
  // changes which column is lit, which is a class.
  const heads = templates.map((t) => {
    const th = htl.html`<th>
      <span class="ico" data-icon=${t.id}></span><span class="lbl">${t.label}</span><span class="sub">${t.blurb}</span></th>`;
    th.onclick = () => {
      state.template = t;
      state.picked = new Set(t.defaults);   // clicking a type preselects that type's modules
      draw();
    };
    return th;
  });
  head.append(...heads);

  const draw = () => {
    heads.forEach((th, i) => { th.className = templates[i].id === state.template.id ? "on" : ""; });
    estimate();

    body.textContent = "";
    body.append(htl.html`<tr class="sect first"><th colspan=${templates.length + 1}>Optional modules</th></tr>`);
    for (const m of catalogue.optional) {
      const tr = htl.html`<tr><th></th></tr>`;
      tr.firstChild.append(modLink(m), htl.html`<span class="why">${m.why}</span>`);
      for (const t of templates) {
        const active = t.id === state.template.id;
        const required = requiredBy(t).has(m.id);
        const on = active ? state.picked.has(m.id) || required : t.defaults.includes(m.id) || required;
        const box = htl.html`<input type="checkbox" checked=${on} disabled=${!active || required}
          class=${required ? "locked" : ""}
          title=${required ? m.label + " is part of this starter" : m.why}>`;
        if (active && !required)
          box.onchange = () => {
            box.checked ? state.picked.add(m.id) : state.picked.delete(m.id);
            estimate();
          };
        const td = htl.html`<td class=${(active ? "on" : "dim")}></td>`;
        td.append(box);
        // clicking anywhere in another column switches to it, so the whole cell is a target
        if (!active) td.onclick = () => { state.template = t; state.picked = new Set(t.defaults); draw(); };
        tr.append(td);
      }
      body.append(tr);
    }

    // The modules you get whatever you pick — same table, walled off under their own heading.
    body.append(htl.html`<tr class="sect"><th colspan=${templates.length + 1}>Core modules</th></tr>`);
    for (const m of catalogue.mandatory) {
      const tr = htl.html`<tr class="core"><th></th></tr>`;
      tr.firstChild.append(modLink(m), htl.html`<span class="why">${m.why}</span>`);
      for (const t of templates)
        tr.append(htl.html`<td class=${t.id === state.template.id ? "on" : "dim"}>
          <input type="checkbox" checked disabled class="locked" title="Always included"></td>`);
      body.append(tr);
    }
  };
  draw();

  const tutorial = htl.html`<input type="checkbox" checked=${state.tutorial}>`;
  tutorial.onchange = () => {
    state.tutorial = tutorial.checked;
    remember(() => window.localStorage.setItem(KEY, String(state.tutorial)));
    estimate();   // the tutorial pulls annotate in, which is not free
  };

  const build = async (target) => {
    status.textContent = "building…";
    try {
      const name = "@user/" + (file.value.trim() || "my-notebook").replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
      const { html, hash, themed } = await spawnNotebook({
        template: state.template, name, title: title.value.trim() || "My notebook",
        modules: [...state.picked], tutorial: state.tutorial, theme: theme.value
      });
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      if (target === "tab") window.open(url + hash, "_blank");
      else htl.html`<a href=${url} download=${(file.value.trim() || "my-notebook") + ".html"}></a>`.click();
      status.textContent = `${(html.length / 1e6).toFixed(1)}MB` +
        (themed ? "" : ` — could not fetch the ${theme.value} theme, kept this page's`);
    } catch (e) {
      status.textContent = "failed: " + e.message;
      throw e;
    }
  };
  const asFile = htl.html`<button class="primary">File</button>`;
  const asTab = htl.html`<button>Tab</button>`;
  asFile.onclick = () => build("file");
  asTab.onclick = () => build("tab");

  return htl.html`<div class="qs">
<table><thead>${head}</thead>${body}</table>
<div class="console">
  <div class="foot">
    <label>Title ${title}</label>
    <label>File name ${file}</label>
    <label>Theme ${theme}</label>
    <label class="tick">Tutorial <span class="box">${tutorial}</span></label>
  </div>
  <div class="gen">
    <span class="prompt">Generate</span> ${asFile} ${asTab} ${status} ${weight}
  </div>
</div>
</div>`;
};

const _pageStyle = function _pageStyle(htl)
{
  // The page's own CSS, kept as a cell at the bottom so it can be read and edited like
  // anything else on the page rather than being buried inside the chooser.
  return htl.html`<style>
/* Page level. The banner is an svg-lens drawing and the h1 beside it exists only so the module
   title can be sniffed off it — belt and braces with the inline display:none, in case someone
   edits that attribute away. Both are reached through the pane that holds the chooser. */
.lp2-pane:has(.qs) h1 { display: none; }
.lp2-pane:has(.qs) svg text { paint-order: stroke; }
.lp2-pane:has(.qs) { --qs-measure: 62em; }
.qs { display: grid; gap: 1em; max-width: var(--qs-measure, 62em); }
/* fixed layout, or an over-constrained auto table ignores the column widths and squeezes the
   type columns down to their longest word */
/* max-width: none defeats the 640px cap the inspector stylesheet puts on every table */
.qs table { border-collapse: collapse; table-layout: fixed; width: 100%; max-width: 62em; font-size: .9em; }
.qs th, .qs td { padding: .5em .6em; }
/* Header: icon, then label, then blurb — each on a fixed-height row so the four columns line up
   however long the wording is. Without the min-heights the icons sit at different y. */
.qs thead th { text-align: center; vertical-align: top; cursor: pointer; width: 14%;
  border-bottom: 2px solid var(--theme-foreground-faintest, #ddd); }
/* the name column takes the slack, or the explanations wrap to six lines each */
.qs thead th:first-child { cursor: default; width: 44%; border-bottom-color: transparent; }
/* The banner lives in the corner: left-aligned against the module names below it and centred in the
   row. It is an <svg width="100%">, so it takes the column's width; its viewBox is cropped to the
   ink, or it would reserve width it does not draw in and look shrunken for no visible reason. */
.qs thead th.qs-brand { text-align: left; vertical-align: middle; padding: 0 1.2em .4em 0; }
.qs thead th.qs-brand svg { max-width: 100%; }
/* The heading cell hands its node to the corner and the adopter has nothing of its own to show, so
   neither should occupy a row. Emptying them is not enough: the inspector renders a Node by
   appending it, but once that node's parent is somewhere else it prints the value instead, so the
   heading container fills with an inspector dump instead. The visualizer stamps the cell name
   on every container, which is a steadier hook than anything set at runtime. */
.lp2-pane .observablehq[cell="heading"],
.lp2-pane .observablehq[cell="drawings"],
.lp2-pane .observablehq[cell="iconBlog"],
.lp2-pane .observablehq[cell="iconDataviz"],
.lp2-pane .observablehq[cell="iconUi"],
.lp2-pane .observablehq[cell="iconBlank"],
/* pageTitle is a hidden h1 that exists only to be sniffed, so its row is pure overhead too. The
   title is read off the cell's VALUE, not the page, so hiding the container costs nothing. */
.lp2-pane .observablehq[cell="pageTitle"] { display: none; }
.qs .ico { display: block; height: 34px; margin: 0 auto .45em; }
.qs .ico svg { display: block; width: 44px; height: 34px; margin: 0 auto; }
.qs thead th .lbl { display: block; line-height: 1.25; min-height: 2.5em; }
.qs thead th .sub { display: block; font-weight: normal; font-size: .78em; opacity: .62;
  line-height: 1.3; min-height: 4.4em; }
.qs tbody tr + tr th, .qs tbody tr + tr td { border-top: 1px solid var(--theme-foreground-faintest, #eee); }
.qs tbody th { text-align: left; font-weight: normal; vertical-align: top; }
.qs tbody tr:hover th, .qs tbody tr:hover td { background: rgba(127,127,127,.06); }
.qs td { text-align: center; vertical-align: middle; }
/* the chosen column is lit; the others stay legible so their defaults can be compared */
.qs .on { background: var(--theme-background-alt, rgba(70,130,180,.10)); box-shadow: inset 1px 0 0 steelblue, inset -1px 0 0 steelblue; }
.qs thead th.on { color: steelblue; border-bottom-color: steelblue; }
.qs thead th:not(.on) .ico { filter: saturate(.2); opacity: .5; }
.qs .dim { opacity: .38; }
.qs input { cursor: pointer; }
.qs .locked { opacity: .55; cursor: not-allowed; }
/* module names open that module as a tab, so they read and behave as links */
.qs .mod { color: inherit; text-decoration: none; border-bottom: 1px dotted currentColor; }
.qs .mod:hover { color: steelblue; }
.qs .why { display: block; font-size: .82em; opacity: .66; line-height: 1.35; margin-top: .1em; }
/* the modules you get whatever you pick: same table, walled off under a heading row */
.qs tr.sect.first th { padding-top: .8em; }
.qs tr.sect th { padding-top: 1.6em; font-size: .78em; font-weight: 600; letter-spacing: .09em;
  text-transform: uppercase; opacity: .55; border-bottom: 1px solid var(--theme-foreground-faintest, #ddd); }
.qs tr.sect + tr th, .qs tr.sect + tr td { border-top: 0; }
.qs tr.core th, .qs tr.core td { opacity: .72; }
/* The form. It reads as one console panel rather than a row of browser defaults: monospace, boxed
   in the same 1px line as the banner, labels set small and tracked-out like the section headings
   above it. Everything sizes off the theme's own colours, so it follows all thirteen. */
.qs .console { border: 1px solid var(--theme-foreground-faintest, #ddd); border-radius: 10px;
  background: color-mix(in srgb, var(--theme-foreground, #888) 4%, transparent);
  padding: 1em 1.1em; display: grid; gap: .9em; }
.qs .foot { display: flex; flex-wrap: wrap; gap: .9em 1.5em; align-items: end; }
.qs .foot label { display: grid; gap: .3em; font-size: .68em; font-weight: 600; letter-spacing: .1em;
  text-transform: uppercase; opacity: .6; }
/* The tutorial tick is a field like the other three, not a checkbox floating beside its word: same
   caption above, and a box of the same height under it so the tick lands on the same line as the
   inputs. Given an explicit height rather than left to its content, or a 13px checkbox sits low in
   a row of 30px boxes. */
.qs .foot label.tick .box { display: flex; align-items: center; font-size: 13px; height: 2.3em; }
.qs input[type=text], .qs select { font-family: ui-monospace, Menlo, Consolas, monospace;
  font-size: 13px; letter-spacing: .02em; padding: .45em .6em; border-radius: 6px;
  border: 1px solid var(--theme-foreground-faintest, #ccc);
  background: var(--theme-background, transparent); color: inherit; width: 11.5em;
  height: 2.3em; box-sizing: border-box; text-transform: none; letter-spacing: 0; }
.qs input[type=text]:focus, .qs select:focus { outline: none; border-color: steelblue;
  box-shadow: 0 0 0 3px color-mix(in srgb, steelblue 22%, transparent); }
.qs select { cursor: pointer; }
.qs .gen { display: flex; flex-wrap: wrap; gap: .6em; align-items: center;
  border-top: 1px solid var(--theme-foreground-faintest, #ddd); padding-top: .9em; }
/* "Generate" reads as a prompt, so it is set like one */
.qs .gen .prompt { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: .8em;
  letter-spacing: .12em; text-transform: uppercase; opacity: .55; }
.qs .gen .prompt::before { content: "> "; color: steelblue; opacity: 1; }
.qs button { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px;
  letter-spacing: .06em; text-transform: uppercase; padding: .5em 1.2em; border-radius: 6px;
  cursor: pointer; border: 1px solid var(--theme-foreground-faintest, #ccc);
  background: transparent; color: inherit; transition: border-color .12s, box-shadow .12s; }
.qs button:hover { border-color: steelblue; color: steelblue; }
.qs button.primary { border-color: steelblue; color: steelblue;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, steelblue 35%, transparent); }
.qs button.primary:hover { background: steelblue; color: var(--theme-background, white); }
.qs .weight, .qs .status { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; }
/* the predicted size sits on the right, away from the buttons it describes the result of */
.qs .weight { margin-left: auto; opacity: .6; letter-spacing: .04em; }
.qs .status { opacity: .8; color: steelblue; }
</style>`;
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/editable-md", async () => runtime.module((await import("/@tomlarkworthy/editable-md.js?v=4")).default));
  main.define("module @tomlarkworthy/observablejs-toolchain", async () => runtime.module((await import("/@tomlarkworthy/observablejs-toolchain.js?v=4")).default));
  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));
  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));
  main.define("module @tomlarkworthy/lopepage-urls", async () => runtime.module((await import("/@tomlarkworthy/lopepage-urls.js?v=4")).default));
  main.define("module @tomlarkworthy/themes", async () => runtime.module((await import("/@tomlarkworthy/themes.js?v=4")).default));
  main.define("module @tomlarkworthy/svg-lens", async () => runtime.module((await import("/@tomlarkworthy/svg-lens.js?v=4")).default));
  // pageTitle FIRST: the module title is taken from the first cell defined here.
  $def("_pageTitle", "pageTitle", ["htl"], _pageTitle);
  $def("_heading", "heading", ["svg"], _heading);
  $def("_gallery", "gallery", ["htl","templates","catalogue","spawnNotebook","forkModules","bundleSize","linkTo","navigate","themes","current_theme"], _gallery);
  $def("_drawings", "drawings", ["gallery","heading","iconBlog","iconDataviz","iconUi","iconBlank"], _drawings);
  $def("_iconBlog", "iconBlog", ["svg"], _iconBlog);
  $def("_iconDataviz", "iconDataviz", ["svg"], _iconDataviz);
  $def("_iconUi", "iconUi", ["svg"], _iconUi);
  $def("_iconBlank", "iconBlank", ["svg"], _iconBlank);
  $def("_forkModules", "forkModules", ["catalogue"], _forkModules);
  $def("_bundleSize", "bundleSize", [], _bundleSize);
  $def("_templates", "templates", [], _templates);
  $def("_catalogue", "catalogue", [], _catalogue);
  $def("_guide", "guide", ["catalogue"], _guide);
  $def("_spawnNotebook", "spawnNotebook", ["runtime","compile","exportToHTML","cssForTheme","catalogue","guide","forkModules"], _spawnNotebook);
  main.define("md", ["module @tomlarkworthy/editable-md", "@variable"], (_, v) => v.import("md", _));
  main.define("compile", ["module @tomlarkworthy/observablejs-toolchain", "@variable"], (_, v) => v.import("compile", _));
  main.define("exportToHTML", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("exportToHTML", _));
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));
  main.define("linkTo", ["module @tomlarkworthy/lopepage-urls", "@variable"], (_, v) => v.import("linkTo", _));
  main.define("navigate", ["module @tomlarkworthy/lopepage-urls", "@variable"], (_, v) => v.import("navigate", _));
  main.define("themes", ["module @tomlarkworthy/themes", "@variable"], (_, v) => v.import("themes", _));
  main.define("current_theme", ["module @tomlarkworthy/themes", "@variable"], (_, v) => v.import("current_theme", _));
  main.define("cssForTheme", ["module @tomlarkworthy/themes", "@variable"], (_, v) => v.import("cssForTheme", _));
  // shadows the builtin `svg` in THIS module only — that is how a diagram opts into being editable
  main.define("svg", ["module @tomlarkworthy/svg-lens", "@variable"], (_, v) => v.import("svg", _));
  $def("_pageStyle", "pageStyle", ["htl"], _pageStyle);
  return main;
}
