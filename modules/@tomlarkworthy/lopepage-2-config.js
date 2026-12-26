const _lp2cfg0 = function _lp2ConfigDoc(md){return(
md`# lopepage-2 config

The header and the CSS of this page. Change them here and press **Apply**. Save the notebook to keep them.`
)};
const _lp2cfg1 = function _lp2ConfigEditor(htl,lp2ConfigText,lp2Css,lp2SaveConfig)
{
  const area = (value, rows) => Object.assign(htl.html`<textarea spellcheck="false" style="display:block;box-sizing:border-box;width:100%;font:13px var(--monospace, monospace)"></textarea>`, { value, rows });
  const json = area(lp2ConfigText, 12), css = area(lp2Css, 16);
  const said = htl.html`<output style="margin-left:8px">`;
  const apply = async () => {
    try {
      await lp2SaveConfig({ config: JSON.parse(json.value), css: css.value });
    } catch (e) {
      said.textContent = e.message;
    }
  };
  return htl.html`<div>
<label>config.json ${json}</label>
<label style="display:block;margin-top:12px">custom.css ${css}</label>
<p><button onclick=${apply}>Apply</button>${said}</p>
</div>`;
};
const _lp2cfg2 = function _lp2ConfigReference(md){return(
md`## config.json

\`\`\`json
{
  "labels": { "@me/intro": "Overview" },
  "start": [{ "label": "My site", "href": "/", "className": "name" }],
  "end": [{ "label": "Sign in", "href": "/login" }]
}
\`\`\`

| key | what it does |
|---|---|
| \`labels\` | the text of a module's tab, in place of the module's name after the slash |
| \`start\` | items after the menu button |
| \`end\` | items at the right edge, which stay in view when the tabs do not fit |

An item is \`{label, href, className}\`. With no \`href\` it is text. Items are in the first tab bar only. Every key is optional.

## custom.css

These rules come after the ones of [\`lopepage-2\`](https://observablehq.com/@tomlarkworthy/lopepage-2), so a rule with the selector below wins with no \`!important\`.

| selector | what it is |
|---|---|
| \`.lp2-stack > .lp2-tabs\` | the bar of one stack; a split layout has several |
| \`.lp2-tabs .lp2-tab\` | a tab; \`data-module\` holds the module name |
| \`.lp2-tabs .lp2-tab[aria-current]\` | the tab in front |
| \`.lp2-tabs .lp2-tab-close\` | the × of a tab |
| \`.lp2-tabs .lp2-burger\`, \`.lp2-tabs .lp2-add-module\` | the menu button and the + |
| \`.lp2-tabs .lp2-header-item\` | an item of \`start\` or \`end\` |
| \`.lp2-tabs .lp2-header-start\`, \`.lp2-tabs .lp2-header-end\` | the boxes that hold the items |

\`\`\`css
.lp2-stack > .lp2-tabs { min-height: 64px; align-items: center }
.lp2-tabs .lp2-tab { font: 600 16px Georgia, serif }
.lp2-tabs .lp2-tab-close, .lp2-tabs .lp2-add-module { display: none }
\`\`\`

## From code

\`\`\`js
import {lp2SaveConfig} from "@tomlarkworthy/lopepage-2-config"
\`\`\`

\`lp2SaveConfig({config, css})\` writes one or both and draws the header again. It throws, and writes nothing, when \`config\` has the wrong shape.

## How it works

\`config.json\` and \`custom.css\` are file attachments of this module, so an export carries them. \`lopepage-2\` imports \`lp2Config\` and \`lp2Css\` and draws nothing before both have a value. A key of the wrong shape is left out, with a warning in the console. In the shared module library both files are listed as state: an update of this module or of \`lopepage-2\` leaves them as they are.`
)};
const _lp2cfg3 = function _lp2ConfigText(FileAttachment){return(
FileAttachment("config.json").text()
)};
const _lp2cfg4 = function _lp2Css(FileAttachment){return(
FileAttachment("custom.css").text()
)};
const _lp2cfg5 = function _lp2Config(lp2ConfigText,lp2ConfigProblems)
{
  // the page is not drawn before this has a value, and the editor is on the page: a bad file must not stop it
  let config = {};
  try {
    config = JSON.parse(lp2ConfigText);
  } catch (e) {
    console.warn('lopepage-2-config: config.json is not JSON', e);
  }
  const problems = lp2ConfigProblems(config);
  if (!problems.length)
    return config;
  console.warn('lopepage-2-config: left out of config.json:', problems.join('; '));
  return Object.fromEntries(Object.entries(config ?? {}).filter(([key, value]) => !lp2ConfigProblems({ [key]: value }).length));
};
const _lp2cfg9 = function _lp2ConfigProblems(){return(
config => {
  const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  if (!isObject(config))
    return ['config.json must be an object'];
  const { labels = {}, start = [], end = [] } = config;
  const problems = isObject(labels) ? [] : ['labels must be an object'];
  for (const [key, items] of Object.entries({ start, end }))
    if (!Array.isArray(items) || !items.every(isObject))
      problems.push(key + ' must be a list of {label, href, className}');
  return problems;
}
)};
const _lp2cfg6 = function _lp2ConfigModule(thisModule){return(
thisModule()
)};
const _lp2cfg7 = (G, _) => G.input(_);
const _lp2cfg8 = function _lp2SaveConfig(lp2ConfigProblems,setFileAttachment,lp2ConfigModule){return(
async ({ config, css }) => {
  const problems = config === undefined ? [] : lp2ConfigProblems(config);
  if (problems.length)
    throw new Error(problems.join('; '));
  const write = (text, name, type) => setFileAttachment(new File([text], name, { type }), lp2ConfigModule);
  if (config !== undefined)
    await write(JSON.stringify(config, null, 2), 'config.json', 'application/json');
  if (css !== undefined)
    await write(css, 'custom.css', 'text/css');
}
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  const fileAttachments = new Map(["config.json","custom.css"].map((name) => {
    const module_name = "@tomlarkworthy/lopepage-2-config";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));

  main.define("module @tomlarkworthy/fileattachments", async () => runtime.module((await import("/@tomlarkworthy/fileattachments.js?v=4")).default));  
  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));  
  $def("_lp2cfg0", "lp2ConfigDoc", ["md"], _lp2cfg0);  
  $def("_lp2cfg1", "lp2ConfigEditor", ["htl","lp2ConfigText","lp2Css","lp2SaveConfig"], _lp2cfg1);  
  $def("_lp2cfg2", "lp2ConfigReference", ["md"], _lp2cfg2);  
  $def("_lp2cfg3", "lp2ConfigText", ["FileAttachment"], _lp2cfg3);  
  $def("_lp2cfg4", "lp2Css", ["FileAttachment"], _lp2cfg4);  
  $def("_lp2cfg5", "lp2Config", ["lp2ConfigText","lp2ConfigProblems"], _lp2cfg5);  
  $def("_lp2cfg9", "lp2ConfigProblems", [], _lp2cfg9);  
  $def("_lp2cfg6", "viewof lp2ConfigModule", ["thisModule"], _lp2cfg6);  
  $def("_lp2cfg7", "lp2ConfigModule", ["Generators","viewof lp2ConfigModule"], _lp2cfg7);  
  $def("_lp2cfg8", "lp2SaveConfig", ["lp2ConfigProblems","setFileAttachment","lp2ConfigModule"], _lp2cfg8);  
  main.define("setFileAttachment", ["module @tomlarkworthy/fileattachments", "@variable"], (_, v) => v.import("setFileAttachment", _));  
  main.define("thisModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("thisModule", _));
  return main;
}
