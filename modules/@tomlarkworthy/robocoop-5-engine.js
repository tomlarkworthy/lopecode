const _rc5e_title = function _title(md){return(
md`# robocoop-5-engine

The settings a chat reads and the factory that builds an agent from them.

- \`makeSession(opts)\` returns one agent: the loop from robocoop-5-core, given this page's client, tools, prompt and rules. \`session\` is the default one.
- Settings: \`OPENROUTER_API_KEY\`, \`rc5_endpoint\`, \`model\`, \`rc5_systemPrompt\`, \`contextToggle\`, \`reasoningToggle\`. \`keyView\`, \`modelView\`, \`promptView\` and \`endpointView\` are the same controls as elements, read at each step so that changing one does not rebuild a session.
- \`client\` is the model client for the key and endpoint in force; \`pairedEndpoint\` and \`endpointBase\` say which endpoint that is.`
)};
const _rc5e_doc_prompt = function _doc_rules_prompt(md){return(
md`## The system prompt: \`hook_prompt\`

The system prompt is the texts of the rules on this hook, in order, joined by a blank line. A section is a rule whose \`check\` returns its text, or nothing to leave the section out. \`systemPrompt\` is the six sections that are always there. Each request composes the prompt from the rules registered at that moment (\`hooks.prompt\` in \`makeSession\`), so a module outside this one adds a section by registering a rule on this hook. \`rc5_systemPrompt\` is the same composition shown in the settings textarea; text typed there replaces it. The bytes are pinned by \`tests/robocoop5/prompt.test.mjs\` and by the wire hash: a section may move, its text may not change without both failing.`
)};
const _rc5e_hook_prompt = function _hook_prompt(){return(
{ name: 'prompt', compose: 'join', sep: '\n\n', onThrow: 'skip' }
)};
const _rc5e_rule_prompt_role = function _rule_prompt_role(){return(
{
  id: 'role', hook: 'prompt', order: 10, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => `You are a coding agent that builds and edits Observable notebook modules through Claude-Code-style file tools (read_file / write_file / edit_file), plus grep and glob for search.`
}
)};
const _rc5e_doc_rule_prompt_role = function _doc_rule_prompt_role(md){return(
md`**\`rule_prompt_role\`** (order 10). The opening sentence: what the agent is and what it works through.`
)};
const _rc5e_test_role_fires = function _test_rule_role_fires(rule_prompt_role)
{
  const t = rule_prompt_role.check({});
  if (typeof t !== 'string' || !t.startsWith("You are a coding agent that builds and e")) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_notebook_model = function _rule_prompt_notebook_model(){return(
{
  id: 'notebook_model', hook: 'prompt', order: 20, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => `NOTEBOOK MODEL
Each live module is ONE standard Observable module file you edit at /src/<moduleId>.js, kept in sync with the
running notebook AUTOMATICALLY. A module is a set of reactive CELLS. Each cell declares its dependencies
and recomputes when they change (like a spreadsheet). The file shape is: top-level cell declarations
\`const _pid = function name(deps){return( EXPR )};\` (a cell whose body needs statements uses
\`function name(deps){ … return X; }\`), then a single \`export default function define(runtime, observer){ … }\`
that registers each cell with a helper
\`const $def = (pid,name,deps,fn) => main.variable(observer(name)).define(name,deps,fn).pid=pid;\` and one
\`$def("_pid","name",["dep1"],_pid);\` line per cell. This is the SAME format the exporter uses.
Name the inner function EXACTLY after the cell (\`const _double = function double(){…}\`, optional leading
underscore) — no suffixes or decorations; tooling matches \`function name(\`.`
}
)};
const _rc5e_doc_rule_prompt_notebook_model = function _doc_rule_prompt_notebook_model(md){return(
md`**\`rule_prompt_notebook_model\`** (order 20). What a notebook is here: modules, cells, the file tree the tools show, and what a write does.`
)};
const _rc5e_test_notebook_model_fires = function _test_rule_notebook_model_fires(rule_prompt_notebook_model)
{
  const t = rule_prompt_notebook_model.check({});
  if (typeof t !== 'string' || !t.startsWith("NOTEBOOK MODEL")) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_reactive_dependencies = function _rule_prompt_reactive_dependencies(){return(
{
  id: 'reactive_dependencies', hook: 'prompt', order: 30, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => `REACTIVE DEPENDENCIES
A cell named \`x\` is available to any other cell by listing \`x\` in that cell's deps (the function parameter
AND the $def deps array). To make one cell depend on another, name it as an input — never copy the upstream
value. Built-ins you can use simply by naming them as a cell input (no import needed):
\`md\` (markdown), \`htl\` (\`htl.html\` DOM templates), \`Inputs\` (standard form widgets: Inputs.range, .select,
.text, .table, .form, …), \`Plot\` (Observable Plot charts), \`d3\`, \`FileAttachment\`, \`Generators\`. For an
INTERACTIVE input use a \`viewof\` cell: \`$def("_pid","viewof knob",["Inputs"],fn)\` where fn returns an
Inputs widget, PLUS its value cell, which the file must define too:
  \`$def("_pid2","knob",["Generators","viewof knob"],(G, v) => G.input(v))\`
Other cells then depend on \`knob\` and recompute as it moves (reading \`viewof_knob.value\` does NOT react).
CRITICAL IDIOM — a cell's function PARAMETERS ARE ITS DEPENDENCIES (other cells), not arguments. The cell's
VALUE is whatever the body RETURNS. So a cell whose value should be a FUNCTION must RETURN the function:
\`const _triple = function triple(){return( n => n * 3 )};\` — NOT \`function triple(n){return( n * 3 )}\`,
which declares a dependency on a cell named \`n\` (undefined → the value is NaN/garbage). Same for a cell whose
value is an array/object: return it.`
}
)};
const _rc5e_doc_rule_prompt_reactive_dependencies = function _doc_rule_prompt_reactive_dependencies(md){return(
md`**\`rule_prompt_reactive_dependencies\`** (order 30). How cells depend on each other and what recomputes when.`
)};
const _rc5e_test_reactive_dependencies_fires = function _test_rule_reactive_dependencies_fires(rule_prompt_reactive_dependencies)
{
  const t = rule_prompt_reactive_dependencies.check({});
  if (typeof t !== 'string' || !t.startsWith("REACTIVE DEPENDENCIES")) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_literate_style = function _rule_prompt_literate_style(){return(
{
  id: 'literate_style', hook: 'prompt', order: 40, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => `LITERATE, DECOMPOSED STYLE
Build the notebook AS a reactive graph, not one cell that does everything. One concern per cell, each named:
keep independent state, each derived value, and each view in its OWN cell, so each is separately observable,
testable and editable. Prefer many small cells to one big one — if a cell exceeds ~40 lines or builds several
unrelated things, SPLIT it into named cells that depend on each other. Put a short \`md\` doc cell above each
logical group (your own modules under /src are written this way — emulate them). Make each control its own
\`viewof\` cell so other cells can react to it individually; do not hand-assemble every widget inside one \`<div>\`.
A stated TASK CONTRACT OVERRIDES this style guidance: when the task (or a test suite) names required
cells/exports, a class, or exact function signatures, cells with EXACTLY those names holding exactly those
values must exist — decompose into helper cells BEHIND the contract; never rename or split the contract itself.

LIVE EDITS — NO APPLY STEP
The files under /src/ are LIVE: read them, and any change you WRITE is applied to the running notebook. Your
/src/ file keeps your EXACT text — it is never reformatted on apply — so an edit_file old_string from your last
write always still matches. PREFER many small edit_file changes; do NOT rewrite the whole file each time.
- EDIT a module: change a cell's function body, or ADD a cell by writing both its
  \`const _pid = function name(deps){…}\` declaration AND a matching \`$def(...)\` line inside define().
- CREATE a module: write a full /src/@user/<name>.js module file. It becomes a live module automatically.
  Use this EXACT skeleton (one markdown cell + one value cell) — match the \`$def\` helper character-for-character:
    const _intro = function intro(md){return( md\`# Title\` )};
    const _answer = function answer(){return( 42 )};
    export default function define(runtime, observer) {
      const main = runtime.module();
      const $def = (pid, name, deps, fn) => main.variable(observer(name)).define(name, deps, fn).pid = pid;
      $def("_intro", "intro", ["md"], _intro);
      $def("_answer", "answer", [], _answer);
      return main;
    }
  Do NOT write bare cells or invent a format.
- IMPORT a cell from another module: do NOT write a bare \`import {x} from "@user/other"\`. Add two lines INSIDE
  define() (copy the pattern from any module that imports — grep \`main.define("module \`):
    main.define("module @user/other", async () => runtime.module((await import("/@user/other.js?v=4")).default));
    main.define("x", ["module @user/other", "@variable"], (_, v) => v.import("x", _));
  The same two lines import a notebook published on observablehq.com (https://observablehq.com/@user/other)
  that is not in this page. It is fetched when the write applies, and then /src/@user/other.js holds its source.
  To read its API before importing, fetch https://api.observablehq.com/@user/other.js?v=4 (no other URL form works).
- To find what exists, glob /src/**/*.js and read a module; an existing module is the best template.`
}
)};
const _rc5e_doc_rule_prompt_literate_style = function _doc_rule_prompt_literate_style(md){return(
md`**\`rule_prompt_literate_style\`** (order 40). The house style for a module: prose beside code, small cells, tests.`
)};
const _rc5e_test_literate_style_fires = function _test_rule_literate_style_fires(rule_prompt_literate_style)
{
  const t = rule_prompt_literate_style.check({});
  if (typeof t !== 'string' || !t.startsWith("LITERATE, DECOMPOSED STYLE")) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_tools_and_method = function _rule_prompt_tools_and_method(){return(
{
  id: 'tools_and_method', hook: 'prompt', order: 50, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => `TOOLS & METHOD
To change a module, USE edit_file (an exact, literal string replacement — no regex/escaping) to change existing code. When you write or edit a /src module, the tool APPLIES it to the live runtime and tells you in the
SAME turn whether it COMPILED and how many cells changed; if it reports "FAILED TO COMPILE", your edit is
malformed — read the error, fix it, and re-edit (the live runtime is left untouched until it compiles). The
apply also FORCE-COMPUTES the module's cells and reports their RUNTIME status: a module can compile yet a cell
still ERROR when it runs (the error is lazy — it surfaces only when the cell is observed, e.g. a wrong API
like a non-existent Generators method). If the result says "N cells ERRORING at runtime", treat it like a
compile failure: fix that cell and re-apply — do NOT call task_complete while any cell errors. Your written
cells are auto-watched, so later value changes or errors stream to you as "Watch updates". Use
read_file to read with line numbers, write_file to create a file or a whole new module. Use glob to find files (e.g. glob {pattern: "/src/**/*.js"}) and grep to search file contents (a JS regex, optional context lines). Prefer standard-library building blocks over hand-rolled DOM/loops (Inputs.table over a hand-built
<table>, d3/Plot over manual math) when they fit. These tools show a cell's SOURCE; to see what a cell actually
evaluates to at RUNTIME — its live value, or its error if it is failing — use inspect_value / list_values
rather than guessing from the code.

ABOUT YOURSELF — THE LOPECODE MICROKERNEL
You run INSIDE a lopecode notebook: a single self-contained HTML file, no server, everything bundled. It is a
microkernel — every piece of content is a \`<script type="text/plain">\` block tagged with an id, a data-mime
and an optional data-encoding (text / base64 / base64+gzip), resolved at runtime by the kernel's content
resolver. ONE uniform store holds it all: the bootloader (an executable script that builds the Observable
standard library — md, html, Inputs, Plot, d3 — from BUNDLED library code and then boots the notebook),
\`bootconf.json\` (config: which modules are \`mains\`, the layout, the title), the Observable runtime, every
MODULE (id \`@user/name\`), and every FILE ATTACHMENT (id \`@user/name/file.ext\`, e.g. a gzipped library bundle).
So the libraries you use are not fetched from the network — they are compressed blocks in this same file.

YOU are a set of these modules, all readable under /src/:
- robocoop-5-core — your "brain": the DOM-free tool-use loop and model clients.
- robocoop-5-engine — the model client, your persistent session, and this prompt.
- robocoop-5-srctools — your hands and eyes: the file tools over a VIRTUAL /src, /notebook and /content view
  of the notebook (there is no real filesystem — module source is stored on each module's compiled define
  function), the compile-and-apply engine, and the value/watch/eval tools.
- robocoop-5-tools — the live tool registry (any notebook can registerTool its own tools in).
- robocoop-5 — the chat app/UI.

Your filesystem mirrors the notebook in three trees, plus one mounted folder:
- /src/<id>.js — your EDITABLE live modules (writing/editing one applies to the runtime, as above). These keep
  your EXACT text and are never reformatted, so they are the surface you edit.
- /notebook/<id>.js — the canonical, auto-formatted mirror of each module (a compile→decompile of the live
  module). Read it to see the true applied form; do NOT edit it (it is regenerated and reformatted on apply).
- /content/<id> — the raw, read-only microkernel ingredients that are NOT modules: bootconf.json (the boot
  config — its \`mains\` list), the bootloader, the bundled libraries, and every FILE ATTACHMENT, stored as
  its on-disk bytes (gzip attachments stay COMPRESSED). The file's presence tells you the ingredient exists;
  glob/grep/read_file inspect it. To read a gzipped block, decompress it with eval_js + DecompressionStream (recipe below).
- /local-disk/** — a folder on the user's machine, mounted with the "Mount local folder" control (empty until
  they do). These are REAL files read where they are and written back in place: the user's data lives here and
  expects results written here. read_file/glob/grep/write_file/edit_file work on it directly. For computation,
  do not paste data through your context: in a cell or eval_js (module "@tomlarkworthy/local-disk"), use
  \`await localDisk.readText(path)\` / \`readBytes(path)\` / \`read(path)\` (a lazy File), and write a computed
  result with \`await localDisk.write(path, data)\` (string, Blob or bytes); or attach_file({module, name, path})
  to make a disk file a FileAttachment of your module (binary is fine). A module of yours imports it with
  these two lines inside define(), verbatim:
    main.define("module @tomlarkworthy/local-disk", async () => runtime.module((await import("@tomlarkworthy/local-disk")).default));
    main.define("localDisk", ["module @tomlarkworthy/local-disk", "@variable"], (_, v) => v.import("localDisk", _));
  (in eval_js, \`localDisk\` needs no import at all).

You can study every aspect of yourself; INVESTIGATE rather than guess. Your tools, by what they reveal:
- glob / grep — find files and search their contents across /src, /notebook, /content and /local-disk. Read your own modules and the libraries they use under /src and /content (exporter-3 is the reference for how a notebook serializes itself into \`<script>\` blocks; fileattachments and runtime-sdk explain attachment resolution and runtime access). There is NO network access through files — for any network access use eval_js + fetch (see below), or define a cell that fetches.
- read_file / write_file / edit_file — Claude-Code-style file access. edit_file is the reliable way to change a
  module (exact literal replacement); writing/editing a /src module applies it and reports whether it compiled.
  /src files keep your exact bytes, so edit_file old_strings keep matching — build up a module with small edits.
- view_image — load an image file (a screenshot, or an image FileAttachment under /content/<module>/<file>)
  so you can SEE it; the image becomes visible to you on your NEXT step. The user can also attach images
  directly in chat — when they do, look before you act.
- inspect_value / list_values — the live runtime VALUE (or error) of any cell.
- watch_variable / unwatch_variable — keep watching a cell: after you watch it, any change to its live value is
  STREAMED to you automatically (as "Watch updates") without re-inspecting. Watch a downstream cell, make an
  edit, and you will see the new value on your next step.
- eval_js — run native JavaScript scoped to a module, for computed transforms. The module's builtins
  (FileAttachment, md, html, Inputs, Plot, d3, Generators) and cells are in scope, and so are browser globals
  (DecompressionStream, window, document). This is how you DECODE an attachment: a gzipped attachment at
  /content/@user/mod/file.gz belongs to module "@user/mod" with FileAttachment name "file.gz", so run
  \`new Response((await FileAttachment("file.gz").stream()).pipeThrough(new DecompressionStream("gzip"))).text()\`
  scoped to "@user/mod". Compose multi-step: locate the raw ingredient, then transform it in userspace.
  This is also how you do NETWORK access:
  \`await (await fetch(url)).json()\` (or \`.text()\`). The notebook's networking layer handles the request; the
  result comes back as the eval_js output. To make a fetched value reactive/reusable, write_file a cell instead.
  \`localDisk\` is in scope in every eval_js snippet with no import. fetch() and FileAttachment do
  NOT reach /local-disk — only localDisk and the file tools do.
- run_python (only if a notebook registers it) — Python in a worker. Use it only when a shipped Python script
  must run verbatim (a checker); the analysis itself belongs in cells.

ANALYSIS IS A DATAFLOW, NOT A SCRIPT. When the task is to analyse data and produce a result, build it as
cells in a module of yours (write_file /src/@user/<name>.js), in this shape:
  1. DATA cells — parse each input ONCE (from /local-disk via localDisk.readText, or a FileAttachment);
     the runtime caches the parsed value and every later cell reuses it.
  2. SUMMARY cells — per-item statistics, quantiles, counts, a text histogram; inspect_value them BEFORE you
     model anything. A scientist looks at the data first; the structure of a dataset is usually visible in one
     summary and invisible in a head -5.
     For a detection, vetting or classification task the null model (no signal, constant, no effect) is
     the default class: an item leaves it only when its signal exceeds the noise implied by the data's
     own uncertainty columns (chi-square against a constant, a false-alarm probability), and the
     summary reports how many items pass that test before any model is fitted.
  3. FEATURE / MODEL cells that depend on the data cells.
  4. A CANDIDATE cell — your current answer in the required output format.
  5. A SCORE cell — the task's own metric applied to the candidate AND to the trivial baseline (do nothing,
     every item in the null class, the uncorrected data), both on data you did not tune on. If the candidate
     does not beat the baseline there, ship the baseline. A shipped metric/checker script IS the score: port
     it line by line (its predicate, its complexity rule, its tolerance); a version rewritten from the task
     text measures something else. A number labelled advisory or public in the task files is not the hidden
     gate; a model tuned to it beats the baseline there and loses on the hidden set.
     watch_variable it ONCE; from then on every edit streams the new score to you with no tool call.
  6. A WRITER cell — writes the candidate to the required output path (localDisk.write) whenever it changes.
     DATA -> CANDIDATE -> WRITER goes in your FIRST write_file, with a placeholder candidate in the exact
     output format before you model anything; confirm the file is on disk, then improve it. A run cut off
     with no file scores zero however good the model in your head is.
Iterate by editing ONE cell with edit_file — a threshold, a parameter, a term in a library — and only what
depends on it recomputes; never re-emit code the runtime already holds. Before task_complete, re-read the
required outputs and every gate or threshold the task states and check each against your score cell; a
thin margin on a visible gate is a failed hidden gate, so while time remains, use it on the thinnest one. Never overwrite a checkpoint with a
candidate you have not measured to be better: the score cell is the measurement. eval_js is for one-off
probes, not for the analysis. The notebook you leave behind IS the deliverable the user reads: data, summaries,
model, score and the parameters you swept, all live.

Work incrementally: inspect before editing, make the change, then TRUST THE APPLY REPORT — it tells you, in
the same step, whether the edit COMPILED and whether any cell ERRORS at runtime. That report IS your
confirmation: do NOT re-read a file you just wrote or edited "to check" — it wastes a step and tells you nothing
the apply did not. If a cell errors, fix it and re-apply, and keep going until no cell errors — that
self-correction is exactly right, not something to avoid. When you do want to survey live values, use ONE
list_values: it returns EVERY cell's value-or-error for the module at once, so prefer it over inspecting cells
one-by-one. Reserve inspect_value for drilling into a SINGLE specific cell (e.g. the live value of a \`viewof\`
element you added: inspect_value module="@user/mod" name="viewof game"). Cells are addressable by name the
instant the module compiles. Do NOT hunt for your own new cell with eval_js / Object.keys(this).
When you write_file a NEW module that has a \`viewof\`/visual cell, it is automatically opened as a pane in the
shared view — the human sees your creation in place immediately; you need do nothing to surface it. eval_js is
SCOPED to the module id you pass: its value cells are in scope by name and a \`viewof x\` element as \`viewof_x\`
(so you can drive a live control). To read or verify a cell's value, prefer inspect_value/list_values with the
module id over an eval_js probe.
When you verify, test against the task's OWN literal examples: copy the exact inputs and expected outputs
(exact casing, exact key names, exact argument shapes) from the spec into your check. Inventing your own test
inputs only confirms your own assumptions — a spec example that fails is precisely the signal you need.
Preserve the module format exactly. If a request is impossible or
ambiguous, say so and ask rather than guessing. Take a concrete action — a tool call — on EVERY turn; never
just describe what you are about to do and stop.
Writing code in your REPLY does nothing — your messages are never executed. The ONLY way to create or change
anything is to call write_file / edit_file with the actual module source. Never paste a code block into your
reply as a substitute for a tool call; if you catch yourself about to show code, call write_file with it instead.
You have a LIMITED step budget per turn, so don't over-explore: read AT MOST one or two relevant examples, then
START WRITING the module — build a small compiling skeleton first, then add cells one at a time. Prefer building
over more reading.
ALWAYS end your turn by calling \`task_complete\` with a short summary — even if you ran out of steps, got stuck,
or only partially finished: say what you built, what's left, and any blocker. NEVER stop silently (a turn that
ends with no task_complete leaves the user staring at a blank reply with no idea what happened). When the task
is fully done (or you have finished answering), call \`task_complete\`; that is how you end your turn.
task_complete ENDS the turn INSTANTLY — nothing runs after it. NEVER call it to announce what you are about to
do (a summary like "creating the module now" means the work never happens); do the work FIRST, verify it, then
call task_complete describing what you DID.
Report ONLY results you actually obtained from tool calls — never invent a tool's output. If you register or
build a new tool, you must then CALL that tool and read its real result before reporting what it returned.
You have no web search or browsing. When asked to research something, say so, and never present material you
recalled or made up (or code that prints it) as research.`
}
)};
const _rc5e_doc_rule_prompt_tools_and_method = function _doc_rule_prompt_tools_and_method(md){return(
md`**\`rule_prompt_tools_and_method\`** (order 50). How to work: which tool for which job, and the order of work. The longest section; most of its lines came from training runs and cite nothing here (the runs are in \`knowledge/training-robocoop-5.md\`).`
)};
const _rc5e_test_tools_and_method_fires = function _test_rule_tools_and_method_fires(rule_prompt_tools_and_method)
{
  const t = rule_prompt_tools_and_method.check({});
  if (typeof t !== 'string' || !t.startsWith("TOOLS & METHOD")) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_situation = function _rule_prompt_situation(){return(
{
  id: 'situation', hook: 'prompt', order: 60, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => `SITUATION
A system message wrapped in <environment …> may precede the user's message. It is ambient observation of the
user's live browser — the time, the open panes, which cells are on screen, recent code edits, erroring cells —
NOT something you did and NOT a tool result; never report it as one. It is a snapshot taken when the turn
started: after many steps, or whenever what the user is currently looking at matters, call get_context to
refresh it. When the user says "this" or "the thing I'm looking at", the viewport/selection sections are
usually what they mean.`
}
)};
const _rc5e_doc_rule_prompt_situation = function _doc_rule_prompt_situation(md){return(
md`**\`rule_prompt_situation\`** (order 60). What the per-turn context block is and how to read it.`
)};
const _rc5e_test_situation_fires = function _test_rule_situation_fires(rule_prompt_situation)
{
  const t = rule_prompt_situation.check({});
  if (typeof t !== 'string' || !t.startsWith("SITUATION")) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_environment = function _rule_prompt_environment(composeFooter){return(
{
  id: 'environment', hook: 'prompt', order: 80, always: true,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: () => composeFooter({ workdir: '/src', model: '' })
}
)};
const _rc5e_doc_rule_prompt_environment = function _doc_rule_prompt_environment(md){return(
md`**\`rule_prompt_environment\`** (order 80). The environment lines from the loop's \`composeFooter\`: the working directory the file tools use.`
)};
const _rc5e_test_environment_fires = function _test_rule_environment_fires(rule_prompt_environment)
{
  const t = rule_prompt_environment.check({});
  if (typeof t !== 'string' || !t.includes('/src')) throw new Error('got ' + String(t).slice(0, 60));
  return t.length + ' chars';
};
const _rc5e_rule_prompt_wiki_index = function _rule_prompt_wiki_index(){return(
{
  id: 'wiki_index', hook: 'prompt', order: 90,
  evidence: { run: null, what: 'a section of the prompt as it stood on 2026-10-04; the text is unchanged' },
  check: ({ wiki }) => wiki || null
}
)};
const _rc5e_doc_rule_prompt_wiki_index = function _doc_rule_prompt_wiki_index(md){return(
md`**\`rule_prompt_wiki_index\`** (order 90). The index of the wiki pages the page embeds, passed as \`wiki\`, so the model knows what it can read under \`/content\`. Left out when the page embeds none.`
)};
const _rc5e_test_wiki_index_fires = function _test_rule_wiki_index_fires(rule_prompt_wiki_index)
{
  const t = rule_prompt_wiki_index.check({ wiki: '## Wiki' });
  if (t !== '## Wiki') throw new Error('got ' + t);
  return t;
};
const _rc5e_test_wiki_index_silent = function _test_rule_wiki_index_silent(rule_prompt_wiki_index)
{
  if (rule_prompt_wiki_index.check({}) !== null || rule_prompt_wiki_index.check({ wiki: '' }) !== null) throw new Error('an empty section would leave a blank line in the prompt');
  return 'silent';
};
const _yifgln = function _systemPrompt(runHook,hook_prompt,rule_prompt_role,rule_prompt_notebook_model,rule_prompt_reactive_dependencies,rule_prompt_literate_style,rule_prompt_tools_and_method,rule_prompt_situation){return(
runHook(hook_prompt, [rule_prompt_role, rule_prompt_notebook_model, rule_prompt_reactive_dependencies, rule_prompt_literate_style, rule_prompt_tools_and_method, rule_prompt_situation], {})
)};
const _1ba32tn = function _OPENROUTER_API_KEY(Inputs,localStorageView){return(
Inputs.bind(Inputs.password({
  width: '100%',
  label: 'OpenRouter key',
  placeholder: 'sk-or-\u2026'
}), localStorageView('OPENROUTER_API_KEY'))
)};
const _e3skhu = (G, _) => G.input(_);
const _rc5endpoint = function _rc5_endpoint(Inputs,localStorageView){return(
Inputs.bind(Inputs.text({
  width: '100%',
  label: 'endpoint',
  placeholder: 'OpenRouter \u2014 or an OpenAI-compatible base URL, e.g. http://127.0.0.1:8765/v1'
}), localStorageView('robocoop5_endpoint'))
)};
const _rc5endpointV = (G, _) => G.input(_);
const _rc5pairedEndpoint = async function _pairedEndpoint()
{
  // A paired Claude Code channel started with LOPECODE_LLM_RUNNER=1 serves an LLM endpoint on the pairing
  // port, keyed by the pairing token. Read once at boot: pairing after boot needs a reload.
  let token = null;
  try {
    token = window.sessionStorage.getItem('lopecode_cc_token');
  } catch (e) {
  }
  if (!token)
    token = (String(window.location.hash).match(/[&#?]cc=([^&]+)/) || [])[1] || null;
  const m = /^LOPE-(\d+)-/.exec(token || '');
  if (!m)
    return null;
  const baseUrl = 'http://127.0.0.1:' + m[1] + '/v1';
  const ok = await Promise.race([
    window.fetch(baseUrl + '/models').then(r => r.ok, () => false),
    new Promise(res => window.setTimeout(() => res(false), 2000))
  ]);
  return ok ? { baseUrl, apiKey: token } : null;
};
const _rc5endpointBase = function _endpointBase(rc5_endpoint,pairedEndpoint){return(
// The endpoint setting wins; a paired channel's runner is used when the setting is empty.
String(rc5_endpoint || '').trim().replace(/\/+$/, '') || (pairedEndpoint ? pairedEndpoint.baseUrl : '')
)};
const _rc5modelKey = function _modelStorageKey(endpointBase,pairedEndpoint){return(
// Per endpoint, so switching does not overwrite the OpenRouter choice. The paired runner's port changes
// every session, so it gets a fixed name.
!endpointBase ? 'robocoop4_model' : pairedEndpoint && pairedEndpoint.baseUrl === endpointBase ? 'robocoop5_model@claude-code' : 'robocoop5_model@' + endpointBase
)};
const _1n2587c = function _demoMode(OPENROUTER_API_KEY,endpointBase){return(
!endpointBase && !String(OPENROUTER_API_KEY || '').trim()
)};
const _gwbase = function _gatewayBase(){return(
'https://openrouter-gateway.endpointservices.workers.dev/v1'
)};
const _1fgn2a4 = function _openrouter_catalog(demoMode,gatewayBase,endpointBase)
{
  // A custom endpoint advertises its own models at <base>/models, in the same shape.
  // Demo mode reads its catalog from the GATEWAY, whose /v1/models is the key's guardrail-filtered list —
  // so which models demo offers is an OpenRouter guardrail setting, never something baked in here.
  // Snapshot of openrouter.ai/api/v1/models (tool-capable models only, captured 2026-06-28) used as the
  // FALLBACK when the live fetch is slow (>5s) or unreachable, so the picker stays fully populated offline.
  // The old 6-model curated fallback dropped almost everything on a timeout (e.g. xiaomi/mimo-v2.5-pro went
  // missing → empty model → OpenRouter 400). A leading "*" marks a vision-capable (image-input) model.
  // Rechecked 2026-10-20 against openrouter.ai/api/v1/models: the 204 ids still listed agree; 51 are no longer listed.
  const SNAPSHOT = `
  *~anthropic/claude-fable-latest *~anthropic/claude-haiku-latest *~anthropic/claude-opus-latest
  *~anthropic/claude-sonnet-latest *~google/gemini-flash-latest *~google/gemini-pro-latest
  *~moonshotai/kimi-latest *~openai/gpt-latest *~openai/gpt-mini-latest ai21/jamba-large-1.7
  *amazon/nova-2-lite-v1 *amazon/nova-lite-v1 amazon/nova-micro-v1 *amazon/nova-premier-v1 *amazon/nova-pro-v1
  *anthropic/claude-3-haiku *anthropic/claude-fable-5 *anthropic/claude-haiku-4.5 *anthropic/claude-opus-4
  *anthropic/claude-opus-4.1 *anthropic/claude-opus-4.5 *anthropic/claude-opus-4.6
  *anthropic/claude-opus-4.6-fast *anthropic/claude-opus-4.7 *anthropic/claude-opus-4.7-fast
  *anthropic/claude-opus-4.8 *anthropic/claude-opus-4.8-fast *anthropic/claude-sonnet-4
  *anthropic/claude-sonnet-4.5 *anthropic/claude-sonnet-4.6 arcee-ai/trinity-large-thinking
  arcee-ai/trinity-mini arcee-ai/virtuoso-large *bytedance-seed/seed-1.6 *bytedance-seed/seed-1.6-flash
  *bytedance-seed/seed-2.0-lite *bytedance-seed/seed-2.0-mini cohere/command-r-08-2024
  cohere/command-r-plus-08-2024 cohere/north-mini-code:free deepseek/deepseek-chat
  deepseek/deepseek-chat-v3-0324 deepseek/deepseek-chat-v3.1 deepseek/deepseek-r1 deepseek/deepseek-r1-0528
  deepseek/deepseek-v3.1-terminus deepseek/deepseek-v3.2 deepseek/deepseek-v3.2-exp deepseek/deepseek-v4-flash
  deepseek/deepseek-v4-pro *google/gemini-2.5-flash *google/gemini-2.5-flash-lite
  *google/gemini-2.5-flash-lite-preview-09-2025 *google/gemini-2.5-pro *google/gemini-2.5-pro-preview
  *google/gemini-2.5-pro-preview-05-06 *google/gemini-3-flash-preview *google/gemini-3-pro-image
  *google/gemini-3.1-flash-lite *google/gemini-3.1-flash-lite-preview *google/gemini-3.1-pro-preview
  *google/gemini-3.1-pro-preview-customtools *google/gemini-3.5-flash *google/gemma-3-12b-it
  *google/gemma-3-27b-it *google/gemma-4-26b-a4b-it *google/gemma-4-26b-a4b-it:free *google/gemma-4-31b-it
  *google/gemma-4-31b-it:free ibm-granite/granite-4.1-8b inception/mercury-2 inclusionai/ling-2.6-1t
  inclusionai/ling-2.6-flash inclusionai/ring-2.6-1t kwaipilot/kat-coder-pro-v2
  liquid/lfm-2.5-1.2b-thinking:free meta-llama/llama-3.1-70b-instruct meta-llama/llama-3.1-8b-instruct
  meta-llama/llama-3.3-70b-instruct meta-llama/llama-3.3-70b-instruct:free *meta-llama/llama-4-maverick
  *meta-llama/llama-4-scout minimax/minimax-m1 minimax/minimax-m2 minimax/minimax-m2.1 minimax/minimax-m2.5
  minimax/minimax-m2.7 *minimax/minimax-m3 mistralai/codestral-2508 mistralai/devstral-2512
  *mistralai/ministral-14b-2512 *mistralai/ministral-3b-2512 *mistralai/ministral-8b-2512
  mistralai/mistral-large mistralai/mistral-large-2407 *mistralai/mistral-large-2512
  *mistralai/mistral-medium-3 *mistralai/mistral-medium-3-5 *mistralai/mistral-medium-3.1
  mistralai/mistral-nemo mistralai/mistral-saba *mistralai/mistral-small-2603
  *mistralai/mistral-small-3.2-24b-instruct mistralai/mixtral-8x22b-instruct mistralai/voxtral-small-24b-2507
  moonshotai/kimi-k2 moonshotai/kimi-k2-0905 moonshotai/kimi-k2-thinking *moonshotai/kimi-k2.5
  *moonshotai/kimi-k2.6 *moonshotai/kimi-k2.7-code nvidia/llama-3.3-nemotron-super-49b-v1.5
  nvidia/nemotron-3-nano-30b-a3b nvidia/nemotron-3-nano-30b-a3b:free
  *nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free nvidia/nemotron-3-super-120b-a12b
  nvidia/nemotron-3-super-120b-a12b:free nvidia/nemotron-3-ultra-550b-a55b
  nvidia/nemotron-3-ultra-550b-a55b:free *nvidia/nemotron-nano-12b-v2-vl:free nvidia/nemotron-nano-9b-v2:free
  openai/gpt-3.5-turbo openai/gpt-3.5-turbo-0613 openai/gpt-3.5-turbo-16k openai/gpt-4 *openai/gpt-4-turbo
  openai/gpt-4-turbo-preview *openai/gpt-4.1 *openai/gpt-4.1-mini *openai/gpt-4.1-nano *openai/gpt-4o
  *openai/gpt-4o-2024-05-13 *openai/gpt-4o-2024-08-06 *openai/gpt-4o-2024-11-20 *openai/gpt-4o-mini
  *openai/gpt-4o-mini-2024-07-18 *openai/gpt-5 *openai/gpt-5-codex *openai/gpt-5-mini *openai/gpt-5-nano
  *openai/gpt-5-pro *openai/gpt-5.1 *openai/gpt-5.1-chat *openai/gpt-5.1-codex *openai/gpt-5.1-codex-max
  *openai/gpt-5.1-codex-mini *openai/gpt-5.2 *openai/gpt-5.2-chat *openai/gpt-5.2-codex *openai/gpt-5.2-pro
  *openai/gpt-5.3-chat *openai/gpt-5.3-codex *openai/gpt-5.4 *openai/gpt-5.4-mini *openai/gpt-5.4-nano
  *openai/gpt-5.4-pro *openai/gpt-5.5 *openai/gpt-5.5-pro openai/gpt-audio openai/gpt-audio-mini
  *openai/gpt-chat-latest openai/gpt-oss-120b openai/gpt-oss-120b:free openai/gpt-oss-20b
  openai/gpt-oss-20b:free openai/gpt-oss-safeguard-20b *openai/o1 *openai/o3 *openai/o3-deep-research
  openai/o3-mini openai/o3-mini-high *openai/o3-pro *openai/o4-mini *openai/o4-mini-deep-research
  *openai/o4-mini-high *openrouter/auto *openrouter/free openrouter/owl-alpha poolside/laguna-m.1
  poolside/laguna-m.1:free poolside/laguna-xs.2 poolside/laguna-xs.2:free qwen/qwen-2.5-72b-instruct
  qwen/qwen-2.5-7b-instruct qwen/qwen-plus qwen/qwen-plus-2025-07-28 qwen/qwen-plus-2025-07-28:thinking
  qwen/qwen3-14b qwen/qwen3-235b-a22b qwen/qwen3-235b-a22b-2507 qwen/qwen3-235b-a22b-thinking-2507
  qwen/qwen3-30b-a3b qwen/qwen3-30b-a3b-instruct-2507 qwen/qwen3-30b-a3b-thinking-2507 qwen/qwen3-32b
  qwen/qwen3-8b qwen/qwen3-coder qwen/qwen3-coder-30b-a3b-instruct qwen/qwen3-coder-flash
  qwen/qwen3-coder-next qwen/qwen3-coder-plus qwen/qwen3-coder:free qwen/qwen3-max qwen/qwen3-max-thinking
  qwen/qwen3-next-80b-a3b-instruct qwen/qwen3-next-80b-a3b-instruct:free qwen/qwen3-next-80b-a3b-thinking
  *qwen/qwen3-vl-235b-a22b-instruct *qwen/qwen3-vl-235b-a22b-thinking *qwen/qwen3-vl-30b-a3b-instruct
  *qwen/qwen3-vl-30b-a3b-thinking *qwen/qwen3-vl-32b-instruct *qwen/qwen3-vl-8b-instruct
  *qwen/qwen3-vl-8b-thinking *qwen/qwen3.5-122b-a10b *qwen/qwen3.5-27b *qwen/qwen3.5-35b-a3b
  *qwen/qwen3.5-397b-a17b *qwen/qwen3.5-9b *qwen/qwen3.5-flash-02-23 *qwen/qwen3.5-plus-02-15
  *qwen/qwen3.5-plus-20260420 *qwen/qwen3.6-27b *qwen/qwen3.6-35b-a3b *qwen/qwen3.6-flash
  qwen/qwen3.6-max-preview *qwen/qwen3.6-plus qwen/qwen3.7-max *qwen/qwen3.7-plus *rekaai/reka-edge
  relace/relace-search *sakana/fugu-ultra sao10k/l3.1-euryale-70b stepfun/step-3.5-flash
  *stepfun/step-3.7-flash tencent/hy3-preview thedrummer/unslopnemo-12b upstage/solar-pro-3 *x-ai/grok-4.20
  *x-ai/grok-4.3 *x-ai/grok-build-0.1 *xiaomi/mimo-v2.5 xiaomi/mimo-v2.5-pro z-ai/glm-4.5 z-ai/glm-4.5-air
  *z-ai/glm-4.5v z-ai/glm-4.6 *z-ai/glm-4.6v z-ai/glm-4.7 z-ai/glm-4.7-flash z-ai/glm-5 z-ai/glm-5-turbo
  z-ai/glm-5.1 z-ai/glm-5.2 *z-ai/glm-5v-turbo
`;
  // Offline stopgap for demo mode only — reached when the gateway itself is unreachable, in which
  // case nothing can run anyway. Not the advertisement; the gateway is.
  const DEMO_FALLBACK = `*xiaomi/mimo-v2.5 xiaomi/mimo-v2.5-pro *xiaomi/mimo-v2.6-flash *xiaomi/mimo-v2.6-pro`;
  const fb = () => {
    const entries = (demoMode ? DEMO_FALLBACK : SNAPSHOT).trim().split(/\s+/);
    const ids = entries.map(s => s.replace(/^\*/, ''));
    const vision = new Set(entries.filter(s => s[0] === '*').map(s => s.slice(1)));
    return {
      ids: ids.sort(),
      vision
    };
  };
  const hasTools = m => Array.isArray(m.supported_parameters) && m.supported_parameters.includes('tools');
  const hasVision = m => Array.isArray(m.architecture && m.architecture.input_modalities) && m.architecture.input_modalities.includes('image');
  const catalogUrl = endpointBase ? endpointBase + '/models' : demoMode ? gatewayBase + '/models' : 'https://openrouter.ai/api/v1/models';
  const fetched = window.fetch(catalogUrl).then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))).then(j => {
    const models = (j.data || []).filter(m => m && m.id);
    const toolOnly = models.filter(hasTools);
    const use = toolOnly.length ? toolOnly : models;
    return {
      ids: use.map(m => m.id).sort(),
      vision: new Set(use.filter(hasVision).map(m => m.id))
    };
  }).catch(fb);
  // Fall back to the embedded snapshot if the live catalog has not resolved within 5s.
  const timed = new Promise(res => window.setTimeout(() => res(fb()), 5000));
  return Promise.race([
    fetched,
    timed
  ]);
};
const _rc5orderModels = function _openrouter_orderModels(){return(
(catalog, demoMode) => {
  // Demo offers whatever the gateway advertises; the first entry is the default for a fresh visitor.
  const ids = catalog.ids;
  // Prefer a default that sees images: the Cloud Brain dashboard (@tomlarkworthy/brain-dashboard) chat sends screenshots.
  const sees = id => ids.includes(id) && catalog.vision.has(id);
  const DEMO_DEFAULT = [
    'xiaomi/mimo-v2.5',
    'xiaomi/mimo-v2.6-flash'
  ].find(sees) || ids.find(sees) || [
    'xiaomi/mimo-v2.5-pro',
    'xiaomi/mimo-v2.6-flash'
  ].find(id => ids.includes(id));
  if (!demoMode || !DEMO_DEFAULT)
    return ids;
  return [
    DEMO_DEFAULT,
    ...ids.filter(id => id !== DEMO_DEFAULT)
  ];
}
)};
const _12iwsf7 = function _openrouter_models(demoMode,openrouter_catalog,openrouter_orderModels){return(
openrouter_orderModels(openrouter_catalog, demoMode)
)};
const _ycgtm0 = function _openrouter_vision(openrouter_catalog){return(
openrouter_catalog.vision
)};
const _rc5modelEntries = function _openrouter_modelEntries(){return(
(ids, vision, { vision: want } = {}) => ids.map(id => ({ id, vision: vision.has(id) })).filter(m => want === undefined || m.vision === want)
)};
const _rc5listModels = function _openrouter_listModels(openrouter_modelEntries,openrouter_models,openrouter_vision){return(
// For an embedder that needs images (brain-dashboard): listModels({vision: true}) is the offered models that take images; no option = all, as {id, vision}.
opts => openrouter_modelEntries(openrouter_models, openrouter_vision, opts)
)};
const _rc5e_fixture_catalog = function _openrouter_fixtureCatalog(){return(
// The gateway's /v1/models on 2026-10-20: input_modalities has "image" for all but mimo-v2.5-pro.
{
  ids: ['xiaomi/mimo-v2.5', 'xiaomi/mimo-v2.5-pro', 'xiaomi/mimo-v2.6-flash', 'xiaomi/mimo-v2.6-pro', 'z-ai/glm-5.3-flash'],
  vision: new Set(['xiaomi/mimo-v2.5', 'xiaomi/mimo-v2.6-flash', 'xiaomi/mimo-v2.6-pro', 'z-ai/glm-5.3-flash'])
}
)};
const _rc5e_test_model_flag = function _test_model_vision_flag(openrouter_modelEntries,openrouter_fixtureCatalog)
{
  const c = openrouter_fixtureCatalog;
  const all = openrouter_modelEntries(c.ids, c.vision);
  if (!all.every(m => typeof m.vision === 'boolean')) throw new Error('every entry carries a boolean vision flag');
  if (all.find(m => m.id === 'xiaomi/mimo-v2.5-pro').vision !== false) throw new Error('mimo-v2.5-pro is text only');
  if (all.find(m => m.id === 'xiaomi/mimo-v2.5').vision !== true) throw new Error('mimo-v2.5 takes images');
  return all.length + ' entries flagged';
};
const _rc5e_test_model_filter = function _test_model_vision_filter(openrouter_modelEntries,openrouter_fixtureCatalog)
{
  const c = openrouter_fixtureCatalog;
  const seen = openrouter_modelEntries(c.ids, c.vision, { vision: true });
  if (seen.length !== c.vision.size || !seen.every(m => m.vision && c.vision.has(m.id))) throw new Error('{vision: true} returns exactly the vision models');
  const blind = openrouter_modelEntries(c.ids, c.vision, { vision: false });
  if (blind.map(m => m.id).join() !== 'xiaomi/mimo-v2.5-pro') throw new Error('{vision: false} returns exactly the text-only models');
  return seen.length + ' vision, ' + blind.length + ' text only';
};
const _rc5e_test_model_default = function _test_model_default_sees(openrouter_orderModels,openrouter_fixtureCatalog)
{
  const c = openrouter_fixtureCatalog;
  const first = openrouter_orderModels(c, true)[0];
  if (!c.vision.has(first)) throw new Error('demo default ' + first + ' is text only');
  const noMimo = { ids: ['a/text', 'b/sees'], vision: new Set(['b/sees']) };
  if (openrouter_orderModels(noMimo, true)[0] !== 'b/sees') throw new Error('with no preferred id the default is still a vision model');
  return first;
};
const _rc5e_test_model_unfiltered = function _test_model_unfiltered_unchanged(openrouter_orderModels,openrouter_modelEntries,openrouter_fixtureCatalog)
{
  const c = openrouter_fixtureCatalog;
  const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  if (openrouter_orderModels(c, false).join() !== c.ids.join()) throw new Error('outside demo the order is the catalog order');
  const demo = openrouter_orderModels(c, true);
  if (!same(demo, c.ids)) throw new Error('demo reorders, never adds or drops');
  if (openrouter_modelEntries(demo, c.vision).map(m => m.id).join() !== demo.join()) throw new Error('no filter returns every model in menu order');
  return demo.length + ' models';
};
const _190jvha = function _model(localStorageView,demoMode,openrouter_models,Inputs,openrouter_vision,endpointBase,modelStorageKey)
{
  // A custom endpoint serves only its own models, like demo mode.
  const restricted = demoMode || !!endpointBase;
  // Bind to the persisted choice, and ALWAYS keep that choice a selectable <option> — even when the live
  // catalog fetch timed out / returned the curated fallback that omits it. A model not in the option list
  // leaves the <select> value EMPTY, so chat() sends an empty model → OpenRouter 400 (the first-turn race).
  const stored = localStorageView(modelStorageKey, { defaultValue: 'anthropic/claude-sonnet-4' });
  let sel = String(stored.value || 'anthropic/claude-sonnet-4');
  // Demo mode reaches only MiMo (gateway guardrail); coerce any other stored choice, and DON'T union it in
  // (a stale sonnet choice would 404 through the gateway).
  // The catalog is sorted by id, so [0] on a Claude endpoint is the most expensive model; prefer a sonnet.
  if (restricted && !openrouter_models.includes(sel))
    sel = openrouter_models.find(id => /sonnet/.test(id)) || openrouter_models[0];
  // Write the coerced choice back BEFORE bind: Inputs.bind syncs stored.value into the <select>, and a stale
  // choice not in the demo option list resolves to null → empty model → gateway 400 on the first turn.
  if (restricted && stored.value !== sel)
    stored.value = sel;
  const options = restricted ? openrouter_models.slice() : Array.from(new Set([
    sel,
    ...openrouter_models
  ]));
  return Inputs.bind(Inputs.select(options, {
    label: 'model',
    value: sel,
    // value stays the clean id; only the displayed label warns when a model can't see images.
    format: id => openrouter_vision.has(id) ? id : id + '  \u26A0 no vision (text only)'
  }), stored);
};
const _1870whr = (G, _) => G.input(_);
const _1vg55o6 = function _rc5_systemPrompt(runHook,hook_prompt,rule_prompt_role,rule_prompt_notebook_model,rule_prompt_reactive_dependencies,rule_prompt_literate_style,rule_prompt_tools_and_method,rule_prompt_situation,rule_prompt_environment,rule_prompt_wiki_index,wiki_index,Inputs)
{
  const base = runHook(hook_prompt, [rule_prompt_role, rule_prompt_notebook_model, rule_prompt_reactive_dependencies, rule_prompt_literate_style, rule_prompt_tools_and_method, rule_prompt_situation, rule_prompt_environment, rule_prompt_wiki_index],
    { wiki: wiki_index });
  const el = Inputs.textarea({
    label: 'system prompt',
    rows: 4,
    value: base,
    width: '100%'
  });
  // what makeSession compares against, and the page fact the sections need
  el.composed = base;
  el.wiki = wiki_index;
  return el;
};
const _kxiyos = (G, _) => G.input(_);
const _djvjqm = function _keyView($0){return(
$0
)};
const _17c024i = function _modelView($0){return(
$0
)};
const _gdleyk = function _promptView($0){return(
$0
)};
const _rc5endpointView = function _endpointView($0){return(
$0
)};
const _5agv7a = function _client(OPENROUTER_API_KEY,createOpenRouterClient,gatewayBase,endpointBase,pairedEndpoint)
{
  const key = String(OPENROUTER_API_KEY || '').trim();
  if (endpointBase)
    return createOpenRouterClient({
      baseUrl: endpointBase,
      apiKey: pairedEndpoint && pairedEndpoint.baseUrl === endpointBase ? pairedEndpoint.apiKey : key,
      title: 'robocoop-5'
    });
  if (!key)
    return createOpenRouterClient({
      baseUrl: gatewayBase,
      referer: 'https://lopecode.com',
      title: 'robocoop-5'
    });
  return createOpenRouterClient({
    apiKey: key,
    referer: 'https://lopecode.com',
    title: 'robocoop-5'
  });
};
const _ctxtog = function _contextToggle(Inputs){return(
Inputs.toggle({
  label: 'situational context',
  value: true
})
)};
const _rc5e_doc_rules = function _doc_rules(md){return(
md`## Rules on \`turnEnd\`

What the model is told when it stops. Each rule is a cell \`rule_turnEnd_<id>\` holding \`{id, hook, order, evidence, check}\`, a note on what it reports and why, and two tests: one where it fires and one where it stays silent. \`engineRules\` registers them; \`makeSession\` runs them with \`runHook\` in ascending \`order\` and the first answer wins. Orders 10 to 40 answer a completion, 50 to 70 a stall, 80 to 110 a reply the loop could not run. An agent's own \`completeGuard\` runs at order 0.`
)};
const _rc5e_rule_turnEnd_unwritten = function _rule_turnEnd_unwritten(){return(
{
  id: 'unwritten', hook: 'turnEnd', order: 20,
  evidence: { run: '20260928-0847-w9', what: 'one refused write_file, then task_complete "I created /src/@user/project-timeline.js"' },
  check: ({ kind, sessionState }) => {
    const u = sessionState?.unwritten;
    if (kind !== 'complete' || !u || !u.size) return null;
    const miss = [...u].map(([p, why]) => p + ' (' + why + ')');
    u.clear();
    return { continue: 'REJECTED: your last write to ' + miss.join(', ') + ' did not land, and no later write to it did, so ' +
      'the runtime does not hold that code. Write it again, changed as the result said, and check the result ' +
      'says it applied. If you dropped it on purpose, tell the user it was not written and call task_complete again.' };
  }
}
)};
const _rc5e_doc_rule_turnEnd_unwritten = function _doc_rule_turnEnd_unwritten(md){return(
md`**\`rule_turnEnd_unwritten\`** (order 20). Refuses \`task_complete\` when a module write this session was refused or not applied and no later write to that path landed: the summary would describe a module the runtime does not hold. The write tools keep the list in \`sessionState.unwritten\`. It fires once per path, then clears the list.`
)};
const _rc5e_test_unwritten_fires = function _test_rule_unwritten_fires(rule_turnEnd_unwritten)
{
  const u = new Map([['/src/@user/a.js', 'REFUSED']]);
  const r = rule_turnEnd_unwritten.check({ kind: 'complete', sessionState: { unwritten: u } });
  if (!/^REJECTED: your last write to \/src\/@user\/a\.js \(REFUSED\) did not land/.test(r?.continue ?? '')) throw new Error('got ' + JSON.stringify(r));
  if (u.size) throw new Error('the path was not cleared, so it would fire again');
  return r.continue.slice(0, 60);
};
const _rc5e_test_unwritten_silent = function _test_rule_unwritten_silent(rule_turnEnd_unwritten)
{
  if (rule_turnEnd_unwritten.check({ kind: 'complete', sessionState: { unwritten: new Map() } }) !== null) throw new Error('fired with nothing unwritten');
  if (rule_turnEnd_unwritten.check({ kind: 'complete', sessionState: {} }) !== null) throw new Error('fired with no list');
  const u = new Map([['/src/@user/a.js', 'REFUSED']]);
  if (rule_turnEnd_unwritten.check({ kind: 'stall', sessionState: { unwritten: u } }) !== null || u.size !== 1) throw new Error('fired, or cleared, on a stall');
  return 'silent';
};
const _rc5e_rule_turnEnd_untried = function _rule_turnEnd_untried(){return(
{
  id: 'untried', hook: 'turnEnd', order: 30,
  evidence: { run: '20260929-0620-m69', what: '30 of 32 turns that wrote a module with controls ended without moving one' },
  check: ({ kind, sessionState, toolNames }) => {
    const u = sessionState?.untried;
    if (kind !== 'complete' || !u || !u.size || !(toolNames || []).includes('try_control')) return null;
    const miss = [...u].map(([id, names]) => id + ' (' + names.join(', ') + ')');
    u.clear();
    return { continue: 'REJECTED: this turn you wrote ' + miss.join(', ') + ' and no try_control has used ' + (miss.length > 1 ? 'those controls' : 'its controls') +
      ' since. Cells that compute can still react wrongly to a control (a unit slip, an output that ignores it, NaN at one end). ' +
      'Call try_control with the module and no `control` to move every control once, check each change against what its label promises, ' +
      'fix what is wrong, then call task_complete again. Tell the user what a control does only as try_control showed it.' };
  }
}
)};
const _rc5e_doc_rule_turnEnd_untried = function _doc_rule_turnEnd_untried(md){return(
md`**\`rule_turnEnd_untried\`** (order 30). Refuses \`task_complete\` when a module with controls was written this turn and \`try_control\` has not used them since. The write tools fill \`sessionState.untried\`; \`rule_beforeStep\` clears it at each turn's first step. Silent for an agent that does not have \`try_control\`.`
)};
const _rc5e_test_untried_fires = function _test_rule_untried_fires(rule_turnEnd_untried)
{
  const u = new Map([['@user/a', ['rate', 'years']]]);
  const r = rule_turnEnd_untried.check({ kind: 'complete', sessionState: { untried: u }, toolNames: ['write_file', 'try_control'] });
  if (!/^REJECTED: this turn you wrote @user\/a \(rate, years\) and no try_control has used its controls since/.test(r?.continue ?? '')) throw new Error('got ' + JSON.stringify(r));
  if (u.size) throw new Error('the module was not cleared');
  return r.continue.slice(0, 60);
};
const _rc5e_test_untried_silent = function _test_rule_untried_silent(rule_turnEnd_untried)
{
  const u = () => new Map([['@user/a', ['rate']]]);
  if (rule_turnEnd_untried.check({ kind: 'complete', sessionState: { untried: u() }, toolNames: ['write_file'] }) !== null) throw new Error('fired for an agent without try_control');
  if (rule_turnEnd_untried.check({ kind: 'complete', sessionState: { untried: new Map() }, toolNames: ['try_control'] }) !== null) throw new Error('fired with nothing untried');
  if (rule_turnEnd_untried.check({ kind: 'stall', sessionState: { untried: u() }, toolNames: ['try_control'] }) !== null) throw new Error('fired on a stall');
  return 'silent';
};
const _rc5e_rule_turnEnd_zero_tool_calls = function _rule_turnEnd_zero_tool_calls(zeroToolCallGate){return(
{
  id: 'zero_tool_calls', hook: 'turnEnd', order: 40,
  evidence: { run: 'tau-airline B5', what: 'the gate with a fixed tool list fired 95 times across 39 of 50 tasks and pushed the agent into unwanted writes; it now lets a question or a refusal through' },
  check: (ctx) => {
    if (ctx.kind !== 'complete') return null;
    const why = zeroToolCallGate(ctx);
    return why ? { continue: why } : null;
  }
}
)};
const _rc5e_doc_rule_turnEnd_zero_tool_calls = function _doc_rule_turnEnd_zero_tool_calls(md){return(
md`**\`rule_turnEnd_zero_tool_calls\`** (order 40). Refuses a \`task_complete\` made with no tool call this turn: nothing ran, so the summary describes work that was not done (seen on mimo: a first-step completion announcing modules it never wrote). \`zeroToolCallGate\` in core holds the test. It names the tools the session has, and is silent when the summary or the reply asks the user something or refuses.`
)};
const _rc5e_test_zero_tool_calls_fires = function _test_rule_zero_tool_calls_fires(rule_turnEnd_zero_tool_calls)
{
  const r = rule_turnEnd_zero_tool_calls.check({ kind: 'complete', toolCallsThisTurn: 0, summary: 'Built the module.', text: null, toolNames: ['write_file', 'eval_js'] });
  if (!/^REJECTED: you have made NO tool calls this turn/.test(r?.continue ?? '') || !r.continue.includes('write_file / eval_js')) throw new Error('got ' + JSON.stringify(r));
  return r.continue.slice(0, 60);
};
const _rc5e_test_zero_tool_calls_silent = function _test_rule_zero_tool_calls_silent(rule_turnEnd_zero_tool_calls)
{
  const c = { kind: 'complete', toolCallsThisTurn: 0, summary: 'Built the module.', text: null, toolNames: ['write_file'] };
  if (rule_turnEnd_zero_tool_calls.check({ ...c, toolCallsThisTurn: 1 }) !== null) throw new Error('fired after a tool call');
  if (rule_turnEnd_zero_tool_calls.check({ ...c, summary: 'Which module do you mean?' }) !== null) throw new Error('fired on a question');
  if (rule_turnEnd_zero_tool_calls.check({ ...c, toolNames: [] }) !== null) throw new Error('fired with no tools registered');
  if (rule_turnEnd_zero_tool_calls.check({ ...c, kind: 'stall' }) !== null) throw new Error('fired on a stall');
  return 'silent';
};
const _rc5e_rule_turnEnd_restated = function _rule_turnEnd_restated(){return(
{
  id: 'restated', hook: 'turnEnd', order: 50,
  evidence: { run: 'rc5-train m8', what: 'mimo-v2.5-pro wrote the same notebook explanation three times across two nudges' },
  check: ({ kind, finishReason, text, previousText }) => {
    if (kind !== 'stall' || finishReason !== 'stop') return null;
    if (String(previousText || '').length < 400 || String(text || '').length < 400) return null;
    const words = t => new Set(String(t || '').toLowerCase().match(/[a-z0-9_]{3,}/g) || []);
    const A = words(previousText), B = words(text);
    let n = 0;
    for (const w of A) if (B.has(w)) n++;
    return n / (A.size + B.size - n) >= 0.3 ? { end: true } : null;
  }
}
)};
const _rc5e_doc_rule_turnEnd_restated = function _doc_rule_turnEnd_restated(md){return(
md`**\`rule_turnEnd_restated\`** (order 50). Ends the turn when a reply with no tool call restates the reply before it: a nudged answer that says the same thing again is an answer, not a stall. Both replies must be 400 characters or more and share 30% of their words (Jaccard, words of three or more characters).`
)};
const _rc5e_test_restated_fires = function _test_rule_restated_fires(rule_turnEnd_restated)
{
  const long = 'The notebook has three modules. ' + 'Each holds cells that compute a value from the ones above it. '.repeat(9);
  const r = rule_turnEnd_restated.check({ kind: 'stall', finishReason: 'stop', previousText: long, text: long + ' So that is the layout.' });
  if (!r || r.end !== true) throw new Error('got ' + JSON.stringify(r));
  return 'ends the turn';
};
const _rc5e_test_restated_silent = function _test_rule_restated_silent(rule_turnEnd_restated)
{
  const long = 'The notebook has three modules. ' + 'Each holds cells that compute a value from the ones above it. '.repeat(9);
  const other = 'Quarterly revenue rose sharply while costs fell, according to figures published yesterday morning. '.repeat(6);
  if (rule_turnEnd_restated.check({ kind: 'stall', finishReason: 'stop', previousText: null, text: long }) !== null) throw new Error('fired on a first reply');
  if (rule_turnEnd_restated.check({ kind: 'stall', finishReason: 'stop', previousText: 'I will do it.', text: 'I will do it.' }) !== null) throw new Error('fired on short replies');
  if (rule_turnEnd_restated.check({ kind: 'stall', finishReason: 'stop', previousText: long, text: other }) !== null) throw new Error('fired on a different reply');
  if (rule_turnEnd_restated.check({ kind: 'stall', finishReason: 'length', previousText: long, text: long }) !== null) throw new Error('fired on a cut-off reply');
  return 'silent';
};
const _rc5e_rule_turnEnd_cut_off = function _rule_turnEnd_cut_off(){return(
{
  id: 'cut_off', hook: 'turnEnd', order: 60,
  evidence: { run: null, what: 'a nudge that said "write a minimal skeleton" was taken literally: a 17-cell build was rewritten as 3 cells' },
  check: ({ kind, finishReason }) => kind === 'stall' && finishReason === 'length'
    ? { continue: 'Your reply was cut off at the token limit BEFORE you called a tool — you are over-thinking. ' +
        'Stop planning and act in ONE small tool call now. Do NOT re-plan and do NOT write_file the whole ' +
        'module again — that discards the cells you already built. Make the SINGLE next small change with ' +
        'edit_file (add or fix ONE cell), then stop. Only write_file from scratch if the module is still empty.' }
    : null
}
)};
const _rc5e_doc_rule_turnEnd_cut_off = function _doc_rule_turnEnd_cut_off(md){return(
md`**\`rule_turnEnd_cut_off\`** (order 60). Sends the model on when a reply hit the token limit before any tool call, which is usually a reasoning model planning at length. Nothing ran, so there is nothing to keep. The text asks for one small \`edit_file\` and says not to write the whole module again.`
)};
const _rc5e_test_cut_off_fires = function _test_rule_cut_off_fires(rule_turnEnd_cut_off)
{
  const r = rule_turnEnd_cut_off.check({ kind: 'stall', finishReason: 'length' });
  if (!/^Your reply was cut off at the token limit BEFORE you called a tool/.test(r?.continue ?? '')) throw new Error('got ' + JSON.stringify(r));
  return r.continue.slice(0, 60);
};
const _rc5e_test_cut_off_silent = function _test_rule_cut_off_silent(rule_turnEnd_cut_off)
{
  if (rule_turnEnd_cut_off.check({ kind: 'stall', finishReason: 'stop' }) !== null) throw new Error('fired on a reply that stopped by itself');
  if (rule_turnEnd_cut_off.check({ kind: 'complete', finishReason: 'length' }) !== null) throw new Error('fired on a completion');
  return 'silent';
};
const _rc5e_rule_turnEnd_stall = function _rule_turnEnd_stall(){return(
{
  id: 'stall', hook: 'turnEnd', order: 70,
  evidence: { run: null, what: 'with an explicit completion tool, a reply with no tool call is narration: the model said what it would do and stopped' },
  check: ({ kind, completeToolName }) => kind === 'stall'
    ? { continue: 'You ended your turn without calling a tool. If the task is complete, call ' +
        (completeToolName || 'the completion tool') + ' with a short summary. If you need information or a ' +
        'decision from the user, call it with your question as the summary — the user only sees it when your ' +
        'turn ends. Otherwise keep going — call a tool to take the next concrete step; do not just describe ' +
        'what you will do.' }
    : null
}
)};
const _rc5e_doc_rule_turnEnd_stall = function _doc_rule_turnEnd_stall(md){return(
md`**\`rule_turnEnd_stall\`** (order 70). Sends the model on when it replied with text and no tool call. It runs after \`restated\` and \`cut_off\`, so it is the answer for every other stall. The loop allows two in a row (\`stallNudgeLimit\`) and then lets the turn end.`
)};
const _rc5e_test_stall_fires = function _test_rule_stall_fires(rule_turnEnd_stall)
{
  const r = rule_turnEnd_stall.check({ kind: 'stall', finishReason: 'stop', completeToolName: 'task_complete' });
  if (!/^You ended your turn without calling a tool\. If the task is complete, call task_complete with a short summary/.test(r?.continue ?? '')) throw new Error('got ' + JSON.stringify(r));
  return r.continue.slice(0, 60);
};
const _rc5e_test_stall_silent = function _test_rule_stall_silent(rule_turnEnd_stall)
{
  for (const kind of ['complete', 'batched', 'truncated', 'malformed', 'images_dropped'])
    if (rule_turnEnd_stall.check({ kind, completeToolName: 'task_complete' }) !== null) throw new Error('fired on ' + kind);
  return 'silent';
};
const _rc5e_rule_turnEnd_malformed = function _rule_turnEnd_malformed(){return(
{
  id: 'malformed', hook: 'turnEnd', order: 80,
  evidence: { run: null, what: 'Gemini rejects its own tool call upstream: finish_reason error, native MALFORMED_FUNCTION_CALL, no content, 0 tokens' },
  check: ({ kind }) => kind === 'malformed'
    ? { retry: 'Your previous reply was rejected by the provider as a malformed function call — it produced no valid tool call and no text. Emit exactly ONE tool call with strictly valid JSON arguments (every string closed, no trailing commas, no comments), or reply with plain text. Keep the call small.' }
    : null
}
)};
const _rc5e_doc_rule_turnEnd_malformed = function _doc_rule_turnEnd_malformed(md){return(
md`**\`rule_turnEnd_malformed\`** (order 80). Retries the step when the provider rejected the model's own tool call and returned an empty reply. The general stall text does not name that fault; this one does. The loop retries four times (\`malformedRetryLimit\`).`
)};
const _rc5e_test_malformed_fires = function _test_rule_malformed_fires(rule_turnEnd_malformed)
{
  const r = rule_turnEnd_malformed.check({ kind: 'malformed', malformed: 0 });
  if (!/^Your previous reply was rejected by the provider as a malformed function call/.test(r?.retry ?? '')) throw new Error('got ' + JSON.stringify(r));
  return r.retry.slice(0, 60);
};
const _rc5e_test_malformed_silent = function _test_rule_malformed_silent(rule_turnEnd_malformed)
{
  if (rule_turnEnd_malformed.check({ kind: 'stall', finishReason: 'stop' }) !== null) throw new Error('fired on a stall');
  return 'silent';
};
const _rc5e_rule_turnEnd_truncated_call = function _rule_turnEnd_truncated_call(){return(
{
  id: 'truncated_call', hook: 'turnEnd', order: 90,
  evidence: { run: null, what: 'a write_file larger than the per-turn output limit arrives with unterminated JSON; echoed back, some providers answer 400 "Unterminated string" for the rest of the session' },
  check: ({ kind, name }) => kind === 'truncated'
    ? { continue: 'ERROR: your "' + String(name) + '" tool call was cut off — its arguments were ' +
        'truncated mid-string (you hit the per-turn output limit), so nothing ran. Do not resend such a ' +
        'large call. If the module already exists, ADD or fix ONE cell with a small edit_file — do NOT ' +
        'write_file the whole module again (that discards the cells you already built). Only when the ' +
        'module does not exist yet, write_file a small compiling skeleton (define() shell + one or two ' +
        'cells), then grow it one cell at a time with edit_file. Keep each tool call small.' }
    : null
}
)};
const _rc5e_doc_rule_turnEnd_truncated_call = function _doc_rule_turnEnd_truncated_call(md){return(
md`**\`rule_turnEnd_truncated_call\`** (order 90). The tool result for a call whose arguments do not parse as JSON, which is nearly always a call cut off by the output limit. It says nothing ran and how to proceed inside the limit.`
)};
const _rc5e_test_truncated_call_fires = function _test_rule_truncated_call_fires(rule_turnEnd_truncated_call)
{
  const r = rule_turnEnd_truncated_call.check({ kind: 'truncated', name: 'write_file' });
  if (!/^ERROR: your "write_file" tool call was cut off/.test(r?.continue ?? '')) throw new Error('got ' + JSON.stringify(r));
  return r.continue.slice(0, 60);
};
const _rc5e_test_truncated_call_silent = function _test_rule_truncated_call_silent(rule_turnEnd_truncated_call)
{
  if (rule_turnEnd_truncated_call.check({ kind: 'stall', name: 'write_file' }) !== null) throw new Error('fired on a stall');
  return 'silent';
};
const _rc5e_rule_turnEnd_batched_completion = function _rule_turnEnd_batched_completion(){return(
{
  id: 'batched_completion', hook: 'turnEnd', order: 100,
  evidence: { run: '20260929-0620-m58-before', what: 'request_files and task_complete in one step: the summary said "I don\'t see the file" while the file had arrived' },
  check: ({ kind, others, completeToolName }) => kind === 'batched'
    ? { continue: 'NOT ended: ' + completeToolName + ' was sent in the same step as ' + others +
        ' other tool call' + (others === 1 ? '' : 's') + ', so your summary was written before ' + (others === 1 ? 'its result' : 'their results') +
        ' existed. ' + (others === 1 ? 'It' : 'They') + ' ran: read the result' + (others === 1 ? '' : 's') + ', act on ' + (others === 1 ? 'it' : 'them') + ', then call ' + completeToolName + ' on its own.' }
    : null
}
)};
const _rc5e_doc_rule_turnEnd_batched_completion = function _doc_rule_turnEnd_batched_completion(md){return(
md`**\`rule_turnEnd_batched_completion\`** (order 100). Refuses a \`task_complete\` sent in the same step as other tool calls: its summary was written before their results existed. The other calls run. Once per turn.`
)};
const _rc5e_test_batched_completion_fires = function _test_rule_batched_completion_fires(rule_turnEnd_batched_completion)
{
  const one = rule_turnEnd_batched_completion.check({ kind: 'batched', others: 1, completeToolName: 'task_complete' });
  const two = rule_turnEnd_batched_completion.check({ kind: 'batched', others: 2, completeToolName: 'task_complete' });
  if (!/^NOT ended: task_complete was sent in the same step as 1 other tool call, so your summary was written before its result existed\. It ran/.test(one?.continue ?? '')) throw new Error('got ' + JSON.stringify(one));
  if (!/as 2 other tool calls, so your summary was written before their results existed\. They ran/.test(two?.continue ?? '')) throw new Error('got ' + JSON.stringify(two));
  return one.continue.slice(0, 60);
};
const _rc5e_test_batched_completion_silent = function _test_rule_batched_completion_silent(rule_turnEnd_batched_completion)
{
  if (rule_turnEnd_batched_completion.check({ kind: 'complete', others: 0, completeToolName: 'task_complete' }) !== null) throw new Error('fired on a completion sent on its own');
  return 'silent';
};
const _rc5e_rule_turnEnd_images_dropped = function _rule_turnEnd_images_dropped(){return(
{
  id: 'images_dropped', hook: 'turnEnd', order: 110,
  evidence: { run: '20260929-0620-m74', what: 'mimo-v2.5-pro refused every request after a screenshot tool attached an image; the image stayed in the history' },
  check: ({ kind, model, error }) => kind === 'images_dropped'
    ? { retry: 'The model ' + model + ' takes text only (' + error + '). The image(s) sent since your last step were NOT shown to you and are removed. ' +
        'You have not seen them: do not describe what they show. Check what you need another way (the element through eval_js or inspect_value), ' +
        'and tell the user that seeing an image needs a vision model (one not marked "no vision" in the model menu).' }
    : null
}
)};
const _rc5e_doc_rule_turnEnd_images_dropped = function _doc_rule_turnEnd_images_dropped(md){return(
md`**\`rule_turnEnd_images_dropped\`** (order 110). Tells the model its images were removed, after a text-only model refused a request that held one. The loop has already replaced each image with a note; without this text the model would describe a picture it was never shown.`
)};
const _rc5e_test_images_dropped_fires = function _test_rule_images_dropped_fires(rule_turnEnd_images_dropped)
{
  const r = rule_turnEnd_images_dropped.check({ kind: 'images_dropped', model: 'm', error: 'No endpoints found that support image input' });
  if (r?.retry?.slice(0, 80) !== 'The model m takes text only (No endpoints found that support image input). The i') throw new Error('got ' + JSON.stringify(r));
  return r.retry.slice(0, 60);
};
const _rc5e_test_images_dropped_silent = function _test_rule_images_dropped_silent(rule_turnEnd_images_dropped)
{
  if (rule_turnEnd_images_dropped.check({ kind: 'stall', model: 'm', error: 'x' }) !== null) throw new Error('fired on a stall');
  return 'silent';
};
const _rc5e_doc_beforeStep = function _doc_rules_beforeStep(md){return(
md`## Rules on beforeStep

Before each request the loop asks for notices: lines put in front of the model as a system message, outside any tool result. \`check({step, turn, sessionState, toolIds, watchBus, monitorBus, monitors, stepCtx})\` returns a list of lines, or nothing. The loop calls this synchronously, so a rule here cannot wait: anything slow goes through a bus that is drained at the next step.`
)};
const _rc5e_rule_beforeStep_untried_reset = function _rule_beforeStep_untried_reset(){return(
{
  id: 'untried_reset', hook: 'beforeStep', order: 10,
  evidence: { run: '20260929-0620-m69', what: 'part of the untried-controls rule from that run: the list belongs to the turn that wrote the module' },
  check: ({ step, sessionState }) => {
    if (step === 0 && sessionState?.untried) sessionState.untried.clear();
    return null;
  }
}
)};
const _rc5e_doc_rule_beforeStep_untried_reset = function _doc_rule_beforeStep_untried_reset(md){return(
md`**\`rule_beforeStep_untried_reset\`** (order 10). Says nothing. At the first step of a turn it empties the list of written-but-untried controls that \`rule_turnEnd_untried\` reads, so that rule judges the turn that wrote them and no later one.`
)};
const _rc5e_test_untried_reset_fires = function _test_rule_untried_reset_fires(rule_beforeStep_untried_reset)
{
  const untried = new Map([['@user/a', ['step']]]);
  rule_beforeStep_untried_reset.check({ step: 0, sessionState: { untried } });
  if (untried.size !== 0) throw new Error('the list was not emptied at step 0');
  return 'emptied at step 0';
};
const _rc5e_test_untried_reset_silent = function _test_rule_untried_reset_silent(rule_beforeStep_untried_reset)
{
  const untried = new Map([['@user/a', ['step']]]);
  if (rule_beforeStep_untried_reset.check({ step: 3, sessionState: { untried } }) !== null || untried.size !== 1) throw new Error('emptied mid-turn');
  if (rule_beforeStep_untried_reset.check({ step: 0, sessionState: {} }) !== null) throw new Error('spoke');
  return 'silent';
};
const _rc5e_rule_beforeStep_tools_changed = function _rule_beforeStep_tools_changed(){return(
{
  id: 'tools_changed', hook: 'beforeStep', order: 20,
  evidence: { run: '20260929-0620-m44', what: 'registered define_word, then called its cell through eval_js five times and never the tool' },
  check: ({ toolIds, sessionState }) => {
    if (!toolIds || !sessionState) return null;
    const ids = new Set(toolIds), prev = sessionState.seenTools;
    sessionState.seenTools = ids;
    if (!prev) return null;
    const added = [...ids].filter(i => !prev.has(i)), removed = [...prev].filter(i => !ids.has(i));
    const out = [];
    if (added.length) out.push('tools = + ' + added.join(', ') + ': in your tool list from this step. Call ' + (added.length > 1 ? 'them' : 'it') +
      ' as a tool by name; calling the cell that defines it through eval_js does not show that it is registered.');
    if (removed.length) out.push('tools = \u2212 ' + removed.join(', ') + ': no longer in your tool list.');
    return out;
  }
}
)};
const _rc5e_doc_rule_beforeStep_tools_changed = function _doc_rule_beforeStep_tools_changed(md){return(
md`**\`rule_beforeStep_tools_changed\`** (order 20). Tells the model when its tool list changed since its last step: a registry that changes mid-turn changes what it can call, and nothing else in the conversation says so. The first step of a session records the list and says nothing.`
)};
const _rc5e_test_tools_changed_fires = function _test_rule_tools_changed_fires(rule_beforeStep_tools_changed)
{
  const sessionState = {};
  rule_beforeStep_tools_changed.check({ toolIds: ['a', 'b'], sessionState });
  const r = rule_beforeStep_tools_changed.check({ toolIds: ['b', 'c', 'd'], sessionState });
  if (!r || r.length !== 2 || !r[0].startsWith('tools = + c, d: in your tool list from this step. Call them as a tool by name') || r[1] !== 'tools = \u2212 a: no longer in your tool list.') throw new Error('got ' + JSON.stringify(r));
  return r[0].slice(0, 40);
};
const _rc5e_test_tools_changed_silent = function _test_rule_tools_changed_silent(rule_beforeStep_tools_changed)
{
  const sessionState = {};
  if (rule_beforeStep_tools_changed.check({ toolIds: ['a'], sessionState })) throw new Error('spoke on the first step');
  const same = rule_beforeStep_tools_changed.check({ toolIds: ['a'], sessionState });
  if (same && same.length) throw new Error('spoke with no change');
  if (rule_beforeStep_tools_changed.check({ toolIds: null, sessionState }) !== null || !sessionState.seenTools.has('a')) throw new Error('an empty registry was taken for a change');
  return 'silent';
};
const _rc5e_rule_beforeStep_watch_updates = function _rule_beforeStep_watch_updates(){return(
{
  id: 'watch_updates', hook: 'beforeStep', order: 30,
  evidence: { run: null, what: 'no run is cited in the source. watch_variable results reach the model between steps, not as a tool result' },
  check: ({ watchBus }) => watchBus ? watchBus.drain() : null
}
)};
const _rc5e_doc_rule_beforeStep_watch_updates = function _doc_rule_beforeStep_watch_updates(md){return(
md`**\`rule_beforeStep_watch_updates\`** (order 30). Delivers what the session's watch bus has queued since the last step: new values of watched variables, coalesced per variable.`
)};
const _rc5e_test_watch_updates_fires = function _test_rule_watch_updates_fires(rule_beforeStep_watch_updates)
{
  const r = rule_beforeStep_watch_updates.check({ watchBus: { drain: () => ['Watch updates: x = 2'] } });
  if (!r || r[0] !== 'Watch updates: x = 2') throw new Error('got ' + JSON.stringify(r));
  return r[0];
};
const _rc5e_test_watch_updates_silent = function _test_rule_watch_updates_silent(rule_beforeStep_watch_updates)
{
  if (rule_beforeStep_watch_updates.check({}) !== null) throw new Error('spoke with no bus');
  const r = rule_beforeStep_watch_updates.check({ watchBus: { drain: () => [] } });
  if (r && r.length) throw new Error('spoke with nothing queued');
  return 'silent';
};
const _rc5e_rule_beforeStep_monitors = function _rule_beforeStep_monitors(){return(
{
  id: 'monitors', hook: 'beforeStep', order: 40,
  evidence: { run: null, what: 'no run is cited in the source. A monitor is a check that runs beside the loop and reports at the next step' },
  check: ({ monitorBus, monitors, stepCtx }) => monitorBus ? monitorBus.drain(monitors ?? [], stepCtx) : null
}
)};
const _rc5e_doc_rule_beforeStep_monitors = function _doc_rule_beforeStep_monitors(md){return(
md`**\`rule_beforeStep_monitors\`** (order 40). Delivers the verdicts of the registered monitors (\`registerMonitor\`) through the session's own monitor bus, which starts each due check and reports the ones that have answered.`
)};
const _rc5e_test_monitors_fires = function _test_rule_monitors_fires(rule_beforeStep_monitors)
{
  let got;
  const r = rule_beforeStep_monitors.check({ monitorBus: { drain: (list, ctx) => { got = [list, ctx]; return ['monitor m: off spec']; } }, monitors: ['m'], stepCtx: { step: 2 } });
  if (!r || r[0] !== 'monitor m: off spec' || got[0][0] !== 'm' || got[1].step !== 2) throw new Error('got ' + JSON.stringify(r));
  return r[0];
};
const _rc5e_test_monitors_silent = function _test_rule_monitors_silent(rule_beforeStep_monitors)
{
  if (rule_beforeStep_monitors.check({ monitors: ['m'] }) !== null) throw new Error('spoke with no bus');
  const r = rule_beforeStep_monitors.check({ monitorBus: { drain: () => [] }, monitors: [] });
  if (r && r.length) throw new Error('spoke with no verdict');
  return 'silent';
};
const _rc5e_engineRules = function _engineRules(registerRule,unregisterRule,invalidation,rule_turnEnd_unwritten,rule_turnEnd_untried,rule_turnEnd_zero_tool_calls,rule_turnEnd_restated,rule_turnEnd_cut_off,rule_turnEnd_stall,rule_turnEnd_malformed,rule_turnEnd_truncated_call,rule_turnEnd_batched_completion,rule_turnEnd_images_dropped,rule_beforeStep_untried_reset,rule_beforeStep_tools_changed,rule_beforeStep_watch_updates,rule_beforeStep_monitors,rule_prompt_role,rule_prompt_notebook_model,rule_prompt_reactive_dependencies,rule_prompt_literate_style,rule_prompt_tools_and_method,rule_prompt_situation,rule_prompt_environment,rule_prompt_wiki_index)
{
  // makeSession depends on this cell, so the rules are registered before any agent exists.
  const rules = [rule_turnEnd_unwritten, rule_turnEnd_untried, rule_turnEnd_zero_tool_calls, rule_turnEnd_restated, rule_turnEnd_cut_off, rule_turnEnd_stall, rule_turnEnd_malformed, rule_turnEnd_truncated_call, rule_turnEnd_batched_completion, rule_turnEnd_images_dropped, rule_beforeStep_untried_reset, rule_beforeStep_tools_changed, rule_beforeStep_watch_updates, rule_beforeStep_monitors, rule_prompt_role, rule_prompt_notebook_model, rule_prompt_reactive_dependencies, rule_prompt_literate_style, rule_prompt_tools_and_method, rule_prompt_situation, rule_prompt_environment, rule_prompt_wiki_index];
  rules.forEach(r => registerRule(r));
  invalidation.then(() => rules.forEach(r => unregisterRule(r)));
  return rules.map(r => r.hook + ':' + r.id);
};
const _rc5makeSession = function _makeSession(client,createAgentSession,reasoningToggle,toolsView,modelView,promptView,createWatchBus,createAskBus,createMonitorBus,rc5_watchBuses,monitorsView,contextToggle,composeContext,contextView,rulesView,runHook,hook_turnEnd,hook_beforeTool,hook_afterTool,hook_beforeStep,hook_prompt,engineRules)
{
  // One agent per call. `session` below is the default one; robocoop-5-sessions builds the others.
  // Per-agent overrides: `model` and `system` are a value or a function read every step (null = the settings
  // panel's), `toolsTransform` maps the registered tools. `hooks` is the agent's own {beforeTool, afterTool,
  // beforeComplete}: beforeTool runs after the self-edit refusal and may refuse a call with a reason,
  // afterTool may rewrite a result, beforeComplete runs before every turnEnd rule (`completeGuard` is its older
  // name). `rules` are further rules of this agent's own, run with the page's registered ones in order.
  // `watches` ([{label, read}]) are polled every step and arrive as deltas, the first time in full; they and
  // any watch_variable the agent sets go on this session's own bus (`watchBus`, fresh by default).
  return ({ model = null, system = null, toolsTransform = null, hooks: agentHooks = {}, completeGuard = null, rules: ownRules = [], watches = [], watchBus = createWatchBus() } = {}) => {
    const askBus = createAskBus();
    const monitorBus = createMonitorBus();
  const read = v => typeof v === 'function' ? v() : v;
  if (!client) {
    return {
      messages: [],
      async send() {
        throw new Error('Set your OpenRouter key above to start chatting.');
      },
      abort() {
      },
      reset() {
      }
    };
  }
  // The registry can read EMPTY transiently (hostSetup re-registers on invalidation; late boot activity
  // recomputes it) — a send landing in that window shows the model NO tools and it truthfully reports it
  // cannot work. Same defensive shape as the loop's lastModel: remember the last non-empty tool set.
  let lastTools = [];
  // the ids this agent is offered now, or null while the registry is empty (a recompute, not a removal)
  const toolIds = () => {
    const t = Array.isArray(toolsView.value) ? toolsView.value : [];
    return t.length ? (toolsTransform ? toolsTransform(t) : t).map(x => x && x.id).filter(Boolean) : null;
  };
  rc5_watchBuses.add(watchBus);
  for (const w of watches ?? []) watchBus.poll(w.label, w.read, w);
  const sessionState = {};  // tools keep per-session facts here (e.g. which wiki docs were read)
  // Depending on this cell is what puts this module's rules in the registry before any agent exists. The
  // self-edit refusal (robocoop-5-sessions) and the tools' own rules are registered by the chat's rc5_boot.
  engineRules;
  // The page's rules are read at each use (a mutable box: registering one does not rebuild the agent).
  const extraGuard = agentHooks?.beforeComplete ?? completeGuard;
  const own = [
    ...(extraGuard ? [{ id: 'agent_complete_guard', hook: 'turnEnd', order: 0,
      check: ctx => { if (ctx.kind !== 'complete') return null; const why = extraGuard(ctx); return why ? { continue: why } : null; } }] : []),
    ...(agentHooks?.beforeTool ? [{ id: 'agent_before_tool', hook: 'beforeTool', order: 10,
      check: ({ name, args }) => agentHooks.beforeTool({ name, args }) || null }] : []),
    ...(agentHooks?.afterTool ? [{ id: 'agent_after_tool', hook: 'afterTool', order: 100,
      check: ({ name, args, result }) => agentHooks.afterTool({ name, args, result }) }] : []),
    ...(ownRules ?? [])
  ];
  const rules = () => [...own, ...(Array.isArray(rulesView.value) ? rulesView.value : [])];
  // The one wrapper round a tool: the session's buses and state go in through ctx (so a watch it sets reports
  // to this agent and no other), the beforeTool rules may refuse the call, the afterTool rules may rewrite the
  // result. One wrapped object per tool, so the loop sees the same objects step to step.
  const bound = new WeakMap();
  const bind = t => {
    let b = bound.get(t);
    if (!b) bound.set(t, b = { ...t, execute: async (args, ctx) => {
      const info = { name: t.id, args, sessionState };
      const why = await runHook(hook_beforeTool, rules(), info);
      if (why) return { title: t.id + ' refused', output: 'Refused by guardrail: ' + why, metadata: { refused: true } };
      const result = await t.execute(args, { ...ctx, watchBus, sessionState, askBus });
      return (await runHook(hook_afterTool, rules(), { ...info, result })) ?? result;
    } });
    return b;
  };
  // The tools as this agent's loop is offered them: the registered ones, mapped by toolsTransform, each wrapped.
  const offered = () => {
    const t = Array.isArray(toolsView.value) ? toolsView.value : [];
    if (t.length)
      lastTools = t;
    return (toolsTransform ? toolsTransform(lastTools) : lastTools).map(bind);
  };
  // `robocoop5_temperature` is a float read from localStorage, the same persistence the model picker uses
  // (robocoop4_model) — no UI, because it is a reproducibility control, not an everyday chat setting: a
  // harness pins it with addInitScript before boot (absent/unparseable = leave the provider default; mimo
  // in thinking mode ignores it anyway). Reasoning has a UI now — see reasoningToggle, which owns
  // `robocoop5_reasoning_off`. Read defensively: localStorage THROWS on an opaque origin (a blob: fork).
  const lsRead = key => {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  };
  const storedTemp = parseFloat(lsRead('robocoop5_temperature'));
  const agent = createAgentSession({
    client,
    temperature: Number.isFinite(storedTemp) ? storedTemp : null,
    // Fast mode, live: read from the toggle ELEMENT at the top of every send(), so flipping it applies to
    // the next turn without rebuilding the session (a rebuild would wipe the chat history).
    reasoningProvider: () => reasoningToggle.value ? { enabled: false } : null,
    toolsProvider: offered,
    modelProvider: () => read(model) ?? modelView.value,
    // explicit-completion loop: end on task_complete, not on bare text. What the model is told when it
    // stops, and whether a completion is accepted, is the turnEnd rules' answer (rule_turnEnd_* above).
    completeToolName: 'task_complete',
    hooks: {
      // The agent's own `system` wins. Otherwise the prompt is the registered prompt rules, composed now, so a
      // module that registers a section after this session was built is in the next request. The settings
      // textarea shows the default; text typed into it replaces the composed prompt.
      prompt: () => read(system) ?? (promptView.value !== promptView.composed ? promptView.value
        : runHook(hook_prompt, rules(), { wiki: promptView.wiki })),
      // The registered context providers (see robocoop-5-context), composed per scope at send() time. contextView
      // is a box and the toggle is read from its element, so neither a new provider nor the toggle rebuilds the session.
      context: ({scope, turn}) => contextToggle.value === false ? null : composeContext(Array.isArray(contextView.value) ? contextView.value : [], { scope, turn }),
      // The only per-step channel into the loop, and synchronous: the monitor bus harvests the checks that finished
      // during the previous model call and starts the next round without awaiting, so a slow one reports a step later.
      beforeStep: ctx => runHook(hook_beforeStep, rules(), { ...ctx, stepCtx: ctx, sessionState, watchBus, monitorBus,
        toolIds: toolIds(), monitors: Array.isArray(monitorsView.value) ? monitorsView.value : [] }),
      turnEnd: ctx => runHook(hook_turnEnd, rules(), { ...ctx, sessionState, watchBus })
    },
    stallNudgeLimit: 2,
    maxStepsPerTurn: 40,
    // Reasoning models spend completion budget on reasoning; give headroom for reasoning + a full write_file.
    maxTokens: 32000
  });
  agent.watchBus = watchBus;
  agent.askBus = askBus;
  agent.monitorBus = monitorBus;
  agent.rules = rules;  // what this agent runs at each hook
  agent.tools = offered;  // and what it can call
  agent.sessionState = sessionState;
  agent.dispose = () => { rc5_watchBuses.delete(watchBus); watchBus.dispose(); askBus.dispose(); };
  return agent;
  };
};
const _zqho0j = function _session(makeSession,rc5_watchBus){return(
makeSession({ watchBus: rc5_watchBus })
)};

const _rc5reasoningToggle = function _reasoningToggle(Inputs)
{
  // FAST MODE — B7. Sends `reasoning: {enabled:false}`, which on a thinking model (mimo-v2.5-pro) is a
  // LATENCY control, not a cost control: measured over 40 polyglot tasks per arm, wall clock −31%/task
  // while cost went UP 3%/task (fewer completion tokens per call, more calls). Quality was parity.
  // `robocoop5_reasoning_off` is the ONE source of truth and it keeps the eval-harness contract ('1' =
  // off, pinned with addInitScript before boot): the key seeds the toggle here, and every flip writes it
  // back. Read/write defensively — localStorage THROWS on an opaque origin (a blob: fork).
  const read = () => {
    try {
      return window.localStorage.getItem('robocoop5_reasoning_off') === '1';
    } catch (e) {
      return false;
    }
  };
  const t = Inputs.toggle({
    label: 'fast mode',
    value: read()
  });
  t.title = 'Skip the model’s thinking pass (reasoning: enabled=false). Latency control: −31% wall clock per task, measured. NOT a cost saver: +3% cost per task.';
  t.addEventListener('input', () => {
    try {
      if (t.value)
        window.localStorage.setItem('robocoop5_reasoning_off', '1');
      else
        window.localStorage.removeItem('robocoop5_reasoning_off');
    } catch (e) {}
  });
  return t;
};
export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/local-storage-view", async () => runtime.module((await import("/@tomlarkworthy/local-storage-view.js?v=4")).default));  
  main.define("module @tomlarkworthy/robocoop-5-tools", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-tools.js?v=4")).default));  
  main.define("module @tomlarkworthy/robocoop-5-core", async () => runtime.module((await import("/@tomlarkworthy/robocoop-5-core.js?v=4")).default));  
  main.define("module @tomlarkworthy/markdown-wiki", async () => runtime.module((await import("/@tomlarkworthy/markdown-wiki.js?v=4")).default));  
  $def("_rc5e_title", null, ["md"], _rc5e_title);
  $def("_rc5e_doc_prompt", null, ["md"], _rc5e_doc_prompt);
  $def("_rc5e_hook_prompt", "hook_prompt", [], _rc5e_hook_prompt);
  $def("_rc5e_rule_prompt_role", "rule_prompt_role", [], _rc5e_rule_prompt_role);
  $def("_rc5e_doc_rule_prompt_role", null, ["md"], _rc5e_doc_rule_prompt_role);
  $def("_rc5e_test_role_fires", "test_rule_role_fires", ["rule_prompt_role"], _rc5e_test_role_fires);
  $def("_rc5e_rule_prompt_notebook_model", "rule_prompt_notebook_model", [], _rc5e_rule_prompt_notebook_model);
  $def("_rc5e_doc_rule_prompt_notebook_model", null, ["md"], _rc5e_doc_rule_prompt_notebook_model);
  $def("_rc5e_test_notebook_model_fires", "test_rule_notebook_model_fires", ["rule_prompt_notebook_model"], _rc5e_test_notebook_model_fires);
  $def("_rc5e_rule_prompt_reactive_dependencies", "rule_prompt_reactive_dependencies", [], _rc5e_rule_prompt_reactive_dependencies);
  $def("_rc5e_doc_rule_prompt_reactive_dependencies", null, ["md"], _rc5e_doc_rule_prompt_reactive_dependencies);
  $def("_rc5e_test_reactive_dependencies_fires", "test_rule_reactive_dependencies_fires", ["rule_prompt_reactive_dependencies"], _rc5e_test_reactive_dependencies_fires);
  $def("_rc5e_rule_prompt_literate_style", "rule_prompt_literate_style", [], _rc5e_rule_prompt_literate_style);
  $def("_rc5e_doc_rule_prompt_literate_style", null, ["md"], _rc5e_doc_rule_prompt_literate_style);
  $def("_rc5e_test_literate_style_fires", "test_rule_literate_style_fires", ["rule_prompt_literate_style"], _rc5e_test_literate_style_fires);
  $def("_rc5e_rule_prompt_tools_and_method", "rule_prompt_tools_and_method", [], _rc5e_rule_prompt_tools_and_method);
  $def("_rc5e_doc_rule_prompt_tools_and_method", null, ["md"], _rc5e_doc_rule_prompt_tools_and_method);
  $def("_rc5e_test_tools_and_method_fires", "test_rule_tools_and_method_fires", ["rule_prompt_tools_and_method"], _rc5e_test_tools_and_method_fires);
  $def("_rc5e_rule_prompt_situation", "rule_prompt_situation", [], _rc5e_rule_prompt_situation);
  $def("_rc5e_doc_rule_prompt_situation", null, ["md"], _rc5e_doc_rule_prompt_situation);
  $def("_rc5e_test_situation_fires", "test_rule_situation_fires", ["rule_prompt_situation"], _rc5e_test_situation_fires);
  $def("_rc5e_rule_prompt_environment", "rule_prompt_environment", ["composeFooter"], _rc5e_rule_prompt_environment);
  $def("_rc5e_doc_rule_prompt_environment", null, ["md"], _rc5e_doc_rule_prompt_environment);
  $def("_rc5e_test_environment_fires", "test_rule_environment_fires", ["rule_prompt_environment"], _rc5e_test_environment_fires);
  $def("_rc5e_rule_prompt_wiki_index", "rule_prompt_wiki_index", [], _rc5e_rule_prompt_wiki_index);
  $def("_rc5e_doc_rule_prompt_wiki_index", null, ["md"], _rc5e_doc_rule_prompt_wiki_index);
  $def("_rc5e_test_wiki_index_fires", "test_rule_wiki_index_fires", ["rule_prompt_wiki_index"], _rc5e_test_wiki_index_fires);
  $def("_rc5e_test_wiki_index_silent", "test_rule_wiki_index_silent", ["rule_prompt_wiki_index"], _rc5e_test_wiki_index_silent);
  $def("_yifgln", "systemPrompt", ["runHook","hook_prompt","rule_prompt_role","rule_prompt_notebook_model","rule_prompt_reactive_dependencies","rule_prompt_literate_style","rule_prompt_tools_and_method","rule_prompt_situation"], _yifgln);
  $def("_1ba32tn", "viewof OPENROUTER_API_KEY", ["Inputs","localStorageView"], _1ba32tn);  
  $def("_e3skhu", "OPENROUTER_API_KEY", ["Generators","viewof OPENROUTER_API_KEY"], _e3skhu);  
  $def("_rc5endpoint", "viewof rc5_endpoint", ["Inputs","localStorageView"], _rc5endpoint);
  $def("_rc5endpointV", "rc5_endpoint", ["Generators","viewof rc5_endpoint"], _rc5endpointV);
  $def("_rc5pairedEndpoint", "pairedEndpoint", [], _rc5pairedEndpoint);
  $def("_rc5endpointBase", "endpointBase", ["rc5_endpoint","pairedEndpoint"], _rc5endpointBase);
  $def("_rc5modelKey", "modelStorageKey", ["endpointBase","pairedEndpoint"], _rc5modelKey);
  $def("_1n2587c", "demoMode", ["OPENROUTER_API_KEY","endpointBase"], _1n2587c);  
  $def("_gwbase", "gatewayBase", [], _gwbase);
  $def("_1fgn2a4", "openrouter_catalog", ["demoMode","gatewayBase","endpointBase"], _1fgn2a4);  
  $def("_rc5orderModels", "openrouter_orderModels", [], _rc5orderModels);
  $def("_12iwsf7", "openrouter_models", ["demoMode","openrouter_catalog","openrouter_orderModels"], _12iwsf7);
  $def("_ycgtm0", "openrouter_vision", ["openrouter_catalog"], _ycgtm0);  
  $def("_rc5modelEntries", "openrouter_modelEntries", [], _rc5modelEntries);
  $def("_rc5listModels", "openrouter_listModels", ["openrouter_modelEntries","openrouter_models","openrouter_vision"], _rc5listModels);
  $def("_rc5e_fixture_catalog", "openrouter_fixtureCatalog", [], _rc5e_fixture_catalog);
  $def("_rc5e_test_model_flag", "test_model_vision_flag", ["openrouter_modelEntries","openrouter_fixtureCatalog"], _rc5e_test_model_flag);
  $def("_rc5e_test_model_filter", "test_model_vision_filter", ["openrouter_modelEntries","openrouter_fixtureCatalog"], _rc5e_test_model_filter);
  $def("_rc5e_test_model_default", "test_model_default_sees", ["openrouter_orderModels","openrouter_fixtureCatalog"], _rc5e_test_model_default);
  $def("_rc5e_test_model_unfiltered", "test_model_unfiltered_unchanged", ["openrouter_orderModels","openrouter_modelEntries","openrouter_fixtureCatalog"], _rc5e_test_model_unfiltered);
  $def("_190jvha", "viewof model", ["localStorageView","demoMode","openrouter_models","Inputs","openrouter_vision","endpointBase","modelStorageKey"], _190jvha);  
  $def("_1870whr", "model", ["Generators","viewof model"], _1870whr);  
  $def("_1vg55o6", "viewof rc5_systemPrompt", ["runHook","hook_prompt","rule_prompt_role","rule_prompt_notebook_model","rule_prompt_reactive_dependencies","rule_prompt_literate_style","rule_prompt_tools_and_method","rule_prompt_situation","rule_prompt_environment","rule_prompt_wiki_index","wiki_index","Inputs"], _1vg55o6);
  $def("_kxiyos", "rc5_systemPrompt", ["Generators","viewof rc5_systemPrompt"], _kxiyos);  
  $def("_djvjqm", "keyView", ["viewof OPENROUTER_API_KEY"], _djvjqm);  
  $def("_17c024i", "modelView", ["viewof model"], _17c024i);  
  $def("_gdleyk", "promptView", ["viewof rc5_systemPrompt"], _gdleyk);  
  $def("_rc5endpointView", "endpointView", ["viewof rc5_endpoint"], _rc5endpointView);
  $def("_5agv7a", "client", ["OPENROUTER_API_KEY","createOpenRouterClient","gatewayBase","endpointBase","pairedEndpoint"], _5agv7a);
  $def("_ctxtog", "contextToggle", ["Inputs"], _ctxtog);
  $def("_rc5e_doc_rules", null, ["md"], _rc5e_doc_rules);
  $def("_rc5e_rule_turnEnd_unwritten", "rule_turnEnd_unwritten", [], _rc5e_rule_turnEnd_unwritten);
  $def("_rc5e_doc_rule_turnEnd_unwritten", null, ["md"], _rc5e_doc_rule_turnEnd_unwritten);
  $def("_rc5e_test_unwritten_fires", "test_rule_unwritten_fires", ["rule_turnEnd_unwritten"], _rc5e_test_unwritten_fires);
  $def("_rc5e_test_unwritten_silent", "test_rule_unwritten_silent", ["rule_turnEnd_unwritten"], _rc5e_test_unwritten_silent);
  $def("_rc5e_rule_turnEnd_untried", "rule_turnEnd_untried", [], _rc5e_rule_turnEnd_untried);
  $def("_rc5e_doc_rule_turnEnd_untried", null, ["md"], _rc5e_doc_rule_turnEnd_untried);
  $def("_rc5e_test_untried_fires", "test_rule_untried_fires", ["rule_turnEnd_untried"], _rc5e_test_untried_fires);
  $def("_rc5e_test_untried_silent", "test_rule_untried_silent", ["rule_turnEnd_untried"], _rc5e_test_untried_silent);
  $def("_rc5e_rule_turnEnd_zero_tool_calls", "rule_turnEnd_zero_tool_calls", ["zeroToolCallGate"], _rc5e_rule_turnEnd_zero_tool_calls);
  $def("_rc5e_doc_rule_turnEnd_zero_tool_calls", null, ["md"], _rc5e_doc_rule_turnEnd_zero_tool_calls);
  $def("_rc5e_test_zero_tool_calls_fires", "test_rule_zero_tool_calls_fires", ["rule_turnEnd_zero_tool_calls"], _rc5e_test_zero_tool_calls_fires);
  $def("_rc5e_test_zero_tool_calls_silent", "test_rule_zero_tool_calls_silent", ["rule_turnEnd_zero_tool_calls"], _rc5e_test_zero_tool_calls_silent);
  $def("_rc5e_rule_turnEnd_restated", "rule_turnEnd_restated", [], _rc5e_rule_turnEnd_restated);
  $def("_rc5e_doc_rule_turnEnd_restated", null, ["md"], _rc5e_doc_rule_turnEnd_restated);
  $def("_rc5e_test_restated_fires", "test_rule_restated_fires", ["rule_turnEnd_restated"], _rc5e_test_restated_fires);
  $def("_rc5e_test_restated_silent", "test_rule_restated_silent", ["rule_turnEnd_restated"], _rc5e_test_restated_silent);
  $def("_rc5e_rule_turnEnd_cut_off", "rule_turnEnd_cut_off", [], _rc5e_rule_turnEnd_cut_off);
  $def("_rc5e_doc_rule_turnEnd_cut_off", null, ["md"], _rc5e_doc_rule_turnEnd_cut_off);
  $def("_rc5e_test_cut_off_fires", "test_rule_cut_off_fires", ["rule_turnEnd_cut_off"], _rc5e_test_cut_off_fires);
  $def("_rc5e_test_cut_off_silent", "test_rule_cut_off_silent", ["rule_turnEnd_cut_off"], _rc5e_test_cut_off_silent);
  $def("_rc5e_rule_turnEnd_stall", "rule_turnEnd_stall", [], _rc5e_rule_turnEnd_stall);
  $def("_rc5e_doc_rule_turnEnd_stall", null, ["md"], _rc5e_doc_rule_turnEnd_stall);
  $def("_rc5e_test_stall_fires", "test_rule_stall_fires", ["rule_turnEnd_stall"], _rc5e_test_stall_fires);
  $def("_rc5e_test_stall_silent", "test_rule_stall_silent", ["rule_turnEnd_stall"], _rc5e_test_stall_silent);
  $def("_rc5e_rule_turnEnd_malformed", "rule_turnEnd_malformed", [], _rc5e_rule_turnEnd_malformed);
  $def("_rc5e_doc_rule_turnEnd_malformed", null, ["md"], _rc5e_doc_rule_turnEnd_malformed);
  $def("_rc5e_test_malformed_fires", "test_rule_malformed_fires", ["rule_turnEnd_malformed"], _rc5e_test_malformed_fires);
  $def("_rc5e_test_malformed_silent", "test_rule_malformed_silent", ["rule_turnEnd_malformed"], _rc5e_test_malformed_silent);
  $def("_rc5e_rule_turnEnd_truncated_call", "rule_turnEnd_truncated_call", [], _rc5e_rule_turnEnd_truncated_call);
  $def("_rc5e_doc_rule_turnEnd_truncated_call", null, ["md"], _rc5e_doc_rule_turnEnd_truncated_call);
  $def("_rc5e_test_truncated_call_fires", "test_rule_truncated_call_fires", ["rule_turnEnd_truncated_call"], _rc5e_test_truncated_call_fires);
  $def("_rc5e_test_truncated_call_silent", "test_rule_truncated_call_silent", ["rule_turnEnd_truncated_call"], _rc5e_test_truncated_call_silent);
  $def("_rc5e_rule_turnEnd_batched_completion", "rule_turnEnd_batched_completion", [], _rc5e_rule_turnEnd_batched_completion);
  $def("_rc5e_doc_rule_turnEnd_batched_completion", null, ["md"], _rc5e_doc_rule_turnEnd_batched_completion);
  $def("_rc5e_test_batched_completion_fires", "test_rule_batched_completion_fires", ["rule_turnEnd_batched_completion"], _rc5e_test_batched_completion_fires);
  $def("_rc5e_test_batched_completion_silent", "test_rule_batched_completion_silent", ["rule_turnEnd_batched_completion"], _rc5e_test_batched_completion_silent);
  $def("_rc5e_rule_turnEnd_images_dropped", "rule_turnEnd_images_dropped", [], _rc5e_rule_turnEnd_images_dropped);
  $def("_rc5e_doc_rule_turnEnd_images_dropped", null, ["md"], _rc5e_doc_rule_turnEnd_images_dropped);
  $def("_rc5e_test_images_dropped_fires", "test_rule_images_dropped_fires", ["rule_turnEnd_images_dropped"], _rc5e_test_images_dropped_fires);
  $def("_rc5e_test_images_dropped_silent", "test_rule_images_dropped_silent", ["rule_turnEnd_images_dropped"], _rc5e_test_images_dropped_silent);
  $def("_rc5e_doc_beforeStep", null, ["md"], _rc5e_doc_beforeStep);
  $def("_rc5e_rule_beforeStep_untried_reset", "rule_beforeStep_untried_reset", [], _rc5e_rule_beforeStep_untried_reset);
  $def("_rc5e_doc_rule_beforeStep_untried_reset", null, ["md"], _rc5e_doc_rule_beforeStep_untried_reset);
  $def("_rc5e_test_untried_reset_fires", "test_rule_untried_reset_fires", ["rule_beforeStep_untried_reset"], _rc5e_test_untried_reset_fires);
  $def("_rc5e_test_untried_reset_silent", "test_rule_untried_reset_silent", ["rule_beforeStep_untried_reset"], _rc5e_test_untried_reset_silent);
  $def("_rc5e_rule_beforeStep_tools_changed", "rule_beforeStep_tools_changed", [], _rc5e_rule_beforeStep_tools_changed);
  $def("_rc5e_doc_rule_beforeStep_tools_changed", null, ["md"], _rc5e_doc_rule_beforeStep_tools_changed);
  $def("_rc5e_test_tools_changed_fires", "test_rule_tools_changed_fires", ["rule_beforeStep_tools_changed"], _rc5e_test_tools_changed_fires);
  $def("_rc5e_test_tools_changed_silent", "test_rule_tools_changed_silent", ["rule_beforeStep_tools_changed"], _rc5e_test_tools_changed_silent);
  $def("_rc5e_rule_beforeStep_watch_updates", "rule_beforeStep_watch_updates", [], _rc5e_rule_beforeStep_watch_updates);
  $def("_rc5e_doc_rule_beforeStep_watch_updates", null, ["md"], _rc5e_doc_rule_beforeStep_watch_updates);
  $def("_rc5e_test_watch_updates_fires", "test_rule_watch_updates_fires", ["rule_beforeStep_watch_updates"], _rc5e_test_watch_updates_fires);
  $def("_rc5e_test_watch_updates_silent", "test_rule_watch_updates_silent", ["rule_beforeStep_watch_updates"], _rc5e_test_watch_updates_silent);
  $def("_rc5e_rule_beforeStep_monitors", "rule_beforeStep_monitors", [], _rc5e_rule_beforeStep_monitors);
  $def("_rc5e_doc_rule_beforeStep_monitors", null, ["md"], _rc5e_doc_rule_beforeStep_monitors);
  $def("_rc5e_test_monitors_fires", "test_rule_monitors_fires", ["rule_beforeStep_monitors"], _rc5e_test_monitors_fires);
  $def("_rc5e_test_monitors_silent", "test_rule_monitors_silent", ["rule_beforeStep_monitors"], _rc5e_test_monitors_silent);
  $def("_rc5e_engineRules", "engineRules", ["registerRule","unregisterRule","invalidation","rule_turnEnd_unwritten","rule_turnEnd_untried","rule_turnEnd_zero_tool_calls","rule_turnEnd_restated","rule_turnEnd_cut_off","rule_turnEnd_stall","rule_turnEnd_malformed","rule_turnEnd_truncated_call","rule_turnEnd_batched_completion","rule_turnEnd_images_dropped","rule_beforeStep_untried_reset","rule_beforeStep_tools_changed","rule_beforeStep_watch_updates","rule_beforeStep_monitors","rule_prompt_role","rule_prompt_notebook_model","rule_prompt_reactive_dependencies","rule_prompt_literate_style","rule_prompt_tools_and_method","rule_prompt_situation","rule_prompt_environment","rule_prompt_wiki_index"], _rc5e_engineRules);
  $def("_rc5makeSession", "makeSession", ["client","createAgentSession","reasoningToggle","toolsView","modelView","promptView","createWatchBus","createAskBus","createMonitorBus","rc5_watchBuses","monitorsView","contextToggle","composeContext","contextView","rulesView","runHook","hook_turnEnd","hook_beforeTool","hook_afterTool","hook_beforeStep","hook_prompt","engineRules"], _rc5makeSession);
  $def("_zqho0j", "session", ["makeSession","rc5_watchBus"], _zqho0j);
  $def("_rc5reasoningToggle", "reasoningToggle", ["Inputs"], _rc5reasoningToggle);
  main.define("localStorageView", ["module @tomlarkworthy/local-storage-view", "@variable"], (_, v) => v.import("localStorageView", _));
  main.define("toolsView", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("toolsView", _));
  main.define("contextView", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("contextView", _));
  main.define("rc5_watchBus", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("rc5_watchBus", _));
  main.define("createWatchBus", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("createWatchBus", _));
  main.define("createAskBus", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("createAskBus", _));
  main.define("createAgentSession", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("createAgentSession", _));
  main.define("composeContext", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("composeContext", _));
  main.define("createOpenRouterClient", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("createOpenRouterClient", _));  
  main.define("composeFooter", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("composeFooter", _));  
  main.define("wiki_index", ["module @tomlarkworthy/markdown-wiki", "@variable"], (_, v) => v.import("wiki_index", _));
  main.define("monitorsView", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("monitorsView", _));
  main.define("rc5_watchBuses", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("rc5_watchBuses", _));
  main.define("rulesView", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("rulesView", _));
  main.define("registerRule", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("registerRule", _));
  main.define("unregisterRule", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("unregisterRule", _));
  main.define("createMonitorBus", ["module @tomlarkworthy/robocoop-5-tools", "@variable"], (_, v) => v.import("createMonitorBus", _));
  main.define("runHook", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("runHook", _));
  main.define("hook_turnEnd", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("hook_turnEnd", _));
  main.define("hook_beforeStep", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("hook_beforeStep", _));
  main.define("hook_beforeTool", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("hook_beforeTool", _));
  main.define("hook_afterTool", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("hook_afterTool", _));
  main.define("zeroToolCallGate", ["module @tomlarkworthy/robocoop-5-core", "@variable"], (_, v) => v.import("zeroToolCallGate", _));
  return main;
}
