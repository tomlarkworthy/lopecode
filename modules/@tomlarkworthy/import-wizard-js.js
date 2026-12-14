const _intro = function _intro(md){return(
md`# import-wizard-js

Import wizard for dropped lopecode modules — a \`.js\` file (compiled \`define()\` source), or a tab dragged **directly from another notebook's window**: cross-window drags arrive as strings (\`payload.js\` source + \`payload.leaf\` module name), no intermediate file needed. Registers a probe on the [\`@tomlarkworthy/plugin-registry\`](https://observablehq.com/@tomlarkworthy/plugin-registry) set \`"import_plugins"\`, consumed by lopepage-2's drop dialog.

The wizard offers **Install as module**: pick/confirm the module name (from the drag's leaf name, or prefilled from the filename — \`tomlarkworthy_foo-bar.js\` → \`@tomlarkworthy/foo-bar\`), replacing a live module of the same name if one exists. The install is session-only until the notebook is saved (Save-in-place / Download in the burger menu).

Exports \`installModuleSource(name, source)\` and \`openModule(name)\` for reuse by other wizards (notably \`import-wizard-notebook\`).`
)};
const _parseModuleFilename = function _parseModuleFilename(){return(
(filename) => {
  let m = filename.match(/^at_([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)_([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\.js$/);
  if (m)
    return `@${ m[1] }/${ m[2] }`;
  m = filename.match(/^d_([A-Za-z0-9]+)(@\d+)?\.js$/);
  if (m)
    return `d/${ m[1] }${ m[2] ?? '' }`;
  // first underscore delimits user_module; module names never contain underscores
  m = filename.match(/^([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)_([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\.js$/);
  if (m)
    return `@${ m[1] }/${ m[2] }`;
  return '@user/' + filename.replace(/\.m?js$/i, '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
}
)};
const _installModuleSource = function _installModuleSource(runtime,importShim){return(
async (name, source) => {
  const blob = new Blob([source], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const imported = await importShim(url);
  if (typeof imported.default !== 'function')
    throw new Error('default export is not a define() function');
  const existing = runtime.mains.get(name);
  const replaced = !!existing;
  if (existing) {
    try {
      for (const v of Array.from(existing._scope.values())) {
        try {
          v.delete();
        } catch (e) {
        }
      }
    } catch (e) {
      console.warn('[import-wizard-js] teardown scope:', e);
    }
    runtime.mains.delete(name);
  }
  const mod = runtime.module(imported.default);
  runtime.mains.set(name, mod);
  // DOM block so internal /@user/name.js imports and contentSync resolve
  let el = document.getElementById(name);
  if (!(el && el.tagName === 'SCRIPT' && el.getAttribute('type') === 'text/plain')) {
    el = document.createElement('script');
    el.type = 'text/plain';
    el.id = name;
    el.setAttribute('data-mime', 'application/javascript');
    document.body.appendChild(el);
  }
  el.textContent = source;
  return {
    module: mod,
    replaced
  };
}
)};
const _openModule = function _openModule(linkTo){return(
(name) => {
  // pushState + synthetic hashchange: `location.hash =` is a no-op in blob: forks
  const target = linkTo({ open: name }, { baseURI: window.location.href });
  window.history.pushState(null, '', target);
  window.dispatchEvent(new window.HashChangeEvent('hashchange'));
}
)};
const _jsImportProbe = function _jsImportProbe(parseModuleFilename,runtime,installModuleSource,openModule){return(
async (payload) => {
  // a) a dropped .js file; b) a tab dragged from another notebook window —
  // that arrives as strings: leaf = module name, js/text = compiled source
  let source = null, suggested = null, origin = null;
  const files = (payload.files || []).filter(f => /\.m?js$/i.test(f.name));
  if (files.length === 1) {
    source = await files[0].text();
    suggested = parseModuleFilename(files[0].name);
    origin = files[0].name;
  } else if (!(payload.files || []).length) {
    const text = payload.js || payload.text;
    if (text && /export\s+default/.test(text)) {
      source = text;
      const dlName = payload.downloadURL ? payload.downloadURL.split(':')[1] : null;
      suggested = payload.leaf || (dlName ? parseModuleFilename(dlName) : null) || '@user/dropped-module';
      origin = payload.leaf || dlName || 'dragged module';
    }
  }
  if (!source || !/export\s+default/.test(source))
    return [];
  return [{
    id: 'js-module',
    label: 'Install as module',
    detail: 'Register ' + origin + ' as a live module (session-only until you save)',
    render: ({ close }) => {
      const root = document.createElement('div');
      Object.assign(root.style, {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        font: '13px var(--sans-serif, sans-serif)'
      });
      const row = document.createElement('label');
      Object.assign(row.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      });
      row.append('name');
      const input = document.createElement('input');
      input.type = 'text';
      input.value = suggested;
      input.spellcheck = false;
      Object.assign(input.style, {
        flex: '1',
        padding: '4px 8px',
        border: '1px solid var(--theme-foreground-fainter)',
        borderRadius: '3px',
        font: '12px var(--monospace, monospace)',
        background: 'var(--theme-background, #fff)',
        color: 'var(--theme-foreground)'
      });
      row.appendChild(input);
      const status = document.createElement('div');
      Object.assign(status.style, {
        color: 'var(--theme-foreground-faint)',
        fontSize: '11px',
        minHeight: '14px'
      });
      const updateStatus = () => {
        const name = input.value.trim();
        status.textContent = runtime.mains.has(name) ? 'replaces the live module ' + name : '';
      };
      input.addEventListener('input', () => {
        input.style.borderColor = 'var(--theme-foreground-fainter)';
        updateStatus();
      });
      updateStatus();
      const install = document.createElement('button');
      install.textContent = 'Install';
      Object.assign(install.style, {
        alignSelf: 'flex-end',
        padding: '5px 14px',
        border: '1px solid var(--theme-foreground-fainter)',
        borderRadius: '4px',
        background: 'var(--theme-background-a, #fff)',
        color: 'var(--theme-foreground)',
        cursor: 'pointer',
        font: '13px var(--sans-serif, sans-serif)'
      });
      install.onclick = async () => {
        const name = input.value.trim();
        if (!/^(@[A-Za-z0-9-]+\/[A-Za-z0-9-]+|d\/[A-Za-z0-9]+(@\d+)?)$/.test(name)) {
          input.style.borderColor = '#e5533d';
          status.textContent = 'name must look like @user/module-name';
          return;
        }
        install.disabled = true;
        try {
          await installModuleSource(name, source);
          openModule(name);
          close();
        } catch (e) {
          install.disabled = false;
          status.textContent = 'install failed: ' + (e && e.message || e);
          console.error('[import-wizard-js] install failed:', e);
        }
      };
      root.append(row, status, install);
      return root;
    }
  }];
}
)};
const _register_import_js = function _register_import_js(plugins,jsImportProbe,invalidation)
{
  plugins.add('import_plugins', jsImportProbe, { invalidation });
  return 'registered import_plugins: js module wizard';
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/plugin-registry", async () => runtime.module((await import("/@tomlarkworthy/plugin-registry.js?v=4")).default));
  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));
  main.define("module @tomlarkworthy/lopepage-urls", async () => runtime.module((await import("/@tomlarkworthy/lopepage-urls.js?v=4")).default));
  $def("_iwj1int", "intro", ["md"], _intro);
  $def("_iwj2pmf", "parseModuleFilename", [], _parseModuleFilename);
  $def("_iwj3ims", "installModuleSource", ["runtime","importShim"], _installModuleSource);
  $def("_iwj4opm", "openModule", ["linkTo"], _openModule);
  $def("_iwj5prb", "jsImportProbe", ["parseModuleFilename","runtime","installModuleSource","openModule"], _jsImportProbe);
  $def("_iwj6reg", "register_import_js", ["plugins","jsImportProbe","invalidation"], _register_import_js);
  main.define("plugins", ["module @tomlarkworthy/plugin-registry", "@variable"], (_, v) => v.import("plugins", _));
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));
  main.define("importShim", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("importShim", _));
  main.define("linkTo", ["module @tomlarkworthy/lopepage-urls", "@variable"], (_, v) => v.import("linkTo", _));
  return main;
}
