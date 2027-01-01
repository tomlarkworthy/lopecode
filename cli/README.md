# lope: lopecode notebooks from the command line

A lopecode notebook is one HTML file. `lope` lists what is inside one, prints any module, cell or
file from it, splits it into a directory of files and joins them back, and runs its tests. It does
not open a browser. `test` runs a notebook's tests; `bundle --prerender` boots it once to take a
snapshot.

```sh
npx @lopecode/cli ls notebook.html            # Node 22.15+ or 23.5+
bunx --bun @lopecode/cli ls notebook.html     # Bun
npm install -g @lopecode/cli                  # then: lope …
```

Started 2026-12-10. To run it from a checkout of this repository instead, see "Developing it".

```sh
lope ls quick_start.html                                    # what boots, the layout, modules and their files
lope ls quick_start.html:@tomlarkworthy/blank-notebook      # cells with their inputs, then imports
lope cat quick_start.html:@tomlarkworthy/blank-notebook     # a module's source
lope cat quick_start.html:@tomlarkworthy/blank-notebook#gallery   # one cell
lope cat quick_start.html:@tomlarkworthy/acorn-8-11-3/acorn-8.11.3.js.gz -o acorn.js.gz
lope cat quick_start.html:bootconf.json                     # any block, by its id
lope ls quick_start.html --spec                             # the notebook spec JSON: md5 per module, dependsOn/dependedBy
lope ls notebooks/ --spec                                   # one spec per notebook under a directory
lope unbundle quick_start.html qs/                          # a directory of files (qs/ must be new or empty)
lope bundle qs/ -o qs.html                                  # and back
lope bundle qs/ --prerender -o qs.html                      # also bake a fresh snapshot, no browser
bunx --bun @lopecode/cli test quick_start.html              # run its test_* cells (needs Bun)
lope diff a.html:@user/mod b.html                           # the cells that differ between two copies of a module
lope outdated nb.html --from modules                        # its modules that are behind a directory of modules
lope update nb.html --from modules                          # take the newer ones
lope publish nb.html:@user/mod --to modules --base <hash>   # put a module into that directory
lope outdated nb.html --from at://did:plc:…                 # the same against the com.lopecode.module records of a repo
lope check nb.html --base before.html                       # the static checks of a commit; only what before.html lacks fails
lope help [command]                                         # also: lope version
```

`ls` takes `--json`. `ls --spec` prints the spec in the format of the sibling `.json` files in lopecode's
`notebooks/`: title, bootconf, files, and per module its md5, files, `dependsOn` and `dependedBy`.
Given a directory, it prints an array with one per `.html` under it that has a module, sorted by
path. Data goes to stdout; progress and errors go to stderr. Exit codes: 0 ok, 1 the
command failed, 2 the command line was wrong (the command's usage is printed), 3 a test failed, a check found something
or a module is outdated.

## Checking a notebook as a commit does

`lope check nb.html` runs the static checks of lopecode-dev's `tools/lope-preflight.ts`, ported, and its pairing-token scan:
every module block parses; every import, bootconf main and file attachment is embedded, a file before its module; a module
imports only names its source defines; each cell's inputs match the parameters and the names its body uses
(`unused-dep`, `undeclared-ref`, `dep-mismatch`, `unbound-param`); and bootconf's hash carries no `&cc=LOPE-…` token. A
finding in a module that bootconf's mains do not reach ends in `-lazy` and does not fail. With `--base before.html`, a
finding that the notebook it was made from has as well does not fail either. `--json` prints `{ notebook, base?, findings:
[{ kind, detail, fails }], failing }`. A block of `data-encoding="text"`, as a page served for download writes them, is read
as text: every command reads it so.

## Modules that several notebooks share

Each notebook carries its own copy of every module it uses. A directory of modules holds the latest of each,
and tells an old copy from a changed one:

```sh
lope publish a.html:@me/plot --to modules     # modules/@me/plot.js, plot.json and plot/<its files>
lope outdated b.html --from modules
```
```
old      @me/plot   code
changed  @me/table  code, theme.css
12 modules also in modules: 10 current, 2 not
```

- **`old`** is a version the directory had before. `plot.json` keeps the hash of each one. `lope update b.html --from modules`
  replaces all the old modules together and adds what they import that `b.html` lacks.
- **`changed`** is a version the directory never had. `update` leaves it until you name it, and then its changes are lost:
  `lope update b.html @me/table --from modules`. To keep them for all, `lope publish b.html:@me/table --to modules --base <hash>`.
- **`--base`** is the hash of the version you changed (`lope ls b.html --spec` before the change). When somebody has published another
  one since, `publish` writes nothing and says so: `lope diff b.html:@me/table modules` names the cells, imports and files that differ,
  and after you bring them in, the base is the latest. It covers the code, not the files.
- `publish` also refuses an earlier version of the code or of a file (`--revert` makes it the latest again; `lope update b.html @me/table --files --from modules` takes the newer files and keeps the code) and a copy without a file
  that the latest has (`--drop <file>` takes it out).
- **Drafts:** `"draft": ["@me/table"]` in `b.json` beside `b.html` says that this copy is meant to be different. `outdated` does not list
  it, and `update` leaves it until you name it.
- `update` writes nothing when a new version imports a module that neither side has. Put that module into the directory, or name the modules to take.
- `update` writes only the blocks of those modules. The order of the others, the page and its prerendered snapshot stay.
- A file listed in `"state"` in `plot.json` holds settings of the notebook it is in, and is never compared or replaced.
- `--from` also takes a notebook. It keeps no earlier versions, so a difference is only `differs`, and `update` needs names.
- `--from at://<did>` reads the `com.lopecode.module` records of that repo (lopecode's CI publishes `modules/` to
  `at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv`). The newest record of an id is the latest; the records its `prev` names are the
  earlier versions. A record names no state, so a file that is neither the latest nor an earlier version is taken for the
  notebook's own and not listed. `update` brings what a new version imports from the same repo, or the version its record
  pins. Each blob is checked against its CID. The DID document comes from `https://plc.directory` (`LOPE_PLC` names another).
- `ls` and `cat` read the directory too: `lope cat modules:@me/plot#chart`.

`outdated` exits 3 when it lists a module. This repository's own directory is [`modules/`](../modules/README.md).

## Running a notebook's tests

A test is a cell whose name starts with `test_`. It passes when it has a value, fails when it throws,
and is skipped when its value is `"skipped: <why>"`. `lope test` needs Bun; under Node it says so and
exits 1.

```sh
lope test nb.html                             # every test in the modules that boot
lope test nb.html:@user/mod                   # one module's
lope test nb.html:@user/mod#test_x            # one cell
lope test nb.html --filter parse              # tests with "parse" in the name
lope test nb.html --boot @user/mod            # boot only this module and its imports
lope test nb.html --hash '#view=…&ui_tests'   # location.hash, for suites that a hash flag turns on
lope test nb.html --timeout 60000             # for each test; default 10000 ms
lope test nb.html --report r.json             # a CTRF report (https://ctrf.io)
lope test nb.html --baseline r.json           # what changed since; a regression exits 3
lope test nb.html --setup setup.js            # run this between boot and the tests
```

It prints one line for each test that did not pass, then the versions and host capabilities in force,
the times and the counts. `--json` prints the CTRF report instead. A test's time is from the end of boot
to its outcome, not its own running time; a cell that settled during boot has 0.

`--timeout` does not end a boot, a setup or a loop that never yields; give a CI job its own limit. The
notebook's code runs with your user's permissions, with no browser sandbox around it.

`--setup` is for a page that goes on loading after it boots, or whose tests wait on a control:

```js
export default async function (runtime, page) {   // page is the notebook's global object
  const view = [...runtime._variables].find((v) => v._name === "viewof run_tests")._value;
  view.value = true;
  view.dispatchEvent(new page.Event("input", { bubbles: true }));
}
```

The host is happy-dom, not a browser: there is no layout (every box is 0 × 0), and scripts in an iframe
do not run. A test that needs either fails here and may pass in a browser.
`headless/capabilities.js` adds eight things that a browser has and happy-dom or Bun lacks, such as
`Worker` and animation frames, and one that happy-dom has at a cost: it searches the whole document on each
read of `baseURI`. To check whether one of the nine causes a result, take it out with `--without <name>`;
`--gc 20` brings out faults that depend on garbage collection.

The design this comes from, with the commands still to build, is
[COMMANDS.md](https://github.com/tomlarkworthy/lopecode-dev/blob/main/tools/lope-cli/COMMANDS.md) in lopecode-dev. The comparison of wrappers (Node, compiled Bun,
QuickJS) is [tools/lope-cli/README.md](https://github.com/tomlarkworthy/lopecode-dev/blob/main/tools/lope-cli/README.md) there.

## Developing it

From the root of this repository:

```sh
(cd cli && npm ci)              # happy-dom and fake-indexeddb, for lope test
node cli/build.mjs              # writes cli/lope-cli.html (git-ignored); again after editing lope-cli.js
node cli/bin/lope.mjs …         # Node; bun cli/bin/lope.mjs … runs the Bun adapter
cd cli && npm test              # commands.test.mjs, test-command.test.mjs (needs Bun), then roundtrip.mjs over every notebook in notebooks/
cd cli && npm run compile       # dist/lope, one 62 MB executable with Bun and the notebook inside (ad-hoc signed on macOS)
node cli/roundtrip.mjs ../lopebooks/notebooks/*.html   # the lopebooks run below; lopebooks is a sibling checkout in lopecode-dev
```

In lopecode-dev, leave out `npm ci`: its root `node_modules` has both packages, and tools there patch that
copy of happy-dom. `tools/lope …` runs this directory's CLI and rebuilds `lope-cli.html` first when
`lope-cli.js`, `build.mjs` or the exporter-3 notebook is newer.

Node versions, measured 2026-12-10 by running `lope ls`: 22.15.0 and 23.5.0 work; 20.19.0,
22.14.0 and 23.4.0 lack `module.registerHooks`, and `lope` says so and exits 1. The tests pass on
22.15.0 (24 of 24, and the round trip over `notebooks/`), 24.23 and 26.7. On Bun 1.4, `lope ls`,
`cat`, `unbundle` and `bundle` were run by hand and gave the same output as Node.

Speed, measured 2026-12-10 on this machine, wall time (`/usr/bin/time -p`): `lope ls
notebooks/quick_start.html` took 0.06 to 0.07 s on Node over three runs, and 0.05 to 0.21 s with
`dist/lope`; a second run the same day, with other work on the machine, measured 0.09 to 0.16 s on
Node. `unbundle` of the same notebook took 0.20 s and `bundle` 0.11 s. The binary and the Node
adapter gave identical output from `unbundle` and `bundle` on `atproto.html`. An unsigned build is
killed by macOS with exit 137; `npm run compile` signs it.

## Publishing

`.github/workflows/cli.yml` tests every change to `cli/` or to the exporter-3 notebook on Node
22.15.0 and 24, with Bun, and by installing the packed tarball and running `ls` and `test` from it. On a `cli-v*` tag it publishes
`@lopecode/cli` to npm if that version is not there yet. The steps are in
[RELEASING.md](RELEASING.md), which is not part of the package.

The package holds `bin/lope.mjs` (Bun adapter under Bun, Node adapter otherwise), `adapters/`,
`headless/`, `core.js`, `blocks.js`, `fs.js`, the module source `lope-cli.js`, and `lope-cli.html`, which
`prepack` builds from `notebooks/@tomlarkworthy_exporter-3.html`: 1.5 MB packed, 3.1 MB unpacked
(0.2.0). It depends on `happy-dom` and `fake-indexeddb`, which only `test` loads; with them an install is
24 MB. happy-dom is pinned to one version because `headless/capabilities.js` patches its internals.

## What it is

The command line is a notebook. `lope-cli.js` is the compiled source of the module
`@tomlarkworthy/lope-cli`. `build.mjs` puts it into a copy of `notebooks/@tomlarkworthy_exporter-3.html`
as the only main, and writes `lope-cli.html`.

The host runs that notebook with no browser:
- `core.js` boots the notebook's own runtime block and resolves module imports between its
  blocks.
- An adapter supplies the engine: Node through `module.registerHooks`, or Bun through
  `vm.SourceTextModule`.
- The host passes file access (`fs.js`) into the notebook as `lopeHost.fs`. Each command is an
  entry of the `commands` cell; `main` dispatches on `argv` and returns a string or
  `{out, err, code}`, which `core.js` writes out.
- `ls` of a module reads its cells by calling the module's `define` against a recorder, so no cell
  of the inspected notebook runs.

`bundle` writes the page with exporter-3's own code, the same code a save from the browser runs.
Exporter-3 was changed for this on 2026-12-10, in both canonical notebooks:
- **`bundle({mains, specs, options, system, bootloaderSource})`** is a new cell. It is the body of
  `book`, moved, with two optional overrides: `system` and `bootloaderSource`. Each defaults to what
  `book` did: exporter-3's own system blocks, and a fetch of the bootloader from Observable. `book`
  now calls it with specs from the live runtime.
- **`lopemodule`** takes a file as `{bytes, mime}` as well as by URL, so it needs no `fetch`.
- **Two tests** cover it: `test_bundle_needs_no_runtime` and `test_lopemodule_bytes_match_fetch`.

`test` and `bundle --prerender` are the commands that run the notebook they are given. `headless/host.js` starts
`headless/run-tests.js` in a process of its own, because `core.js` replaces `Blob`, `Response`, `fetch`
and `URL.createObjectURL`, and a notebook under test needs the real ones. That process boots the
notebook with `headless/load-notebook.js`, runs the cells and writes the outcomes to a file; the
`test` entry of the `commands` cell makes the report from them.

`bundle --prerender` reuses that host and loader, with a browserless snapshot in
`headless/render-prerender.js`. It builds the page once with no snapshot, boots it in happy-dom,
clones `#lopepage-2` (or `#lopepage` for a notebook that still boots the v1 frame) with its head
styles (scripts removed), and passes that as `prerenderHTML` to a second `bundle()`. It runs under Bun and Node; the Node adapter adds `--experimental-vm-modules` for
the child. The compiled binary has no separate script file to spawn and returns an error. The
snapshot goes into `-o` only; `prerender.html` in the directory is unchanged. It uses the hash in
`lopecode.json`; there is no `--hash` flag. The notebook's code runs with your user's permissions,
with no browser sandbox around it. Happy-dom is not a browser: cells that need layout or a real
browser API can error or stay running, and on 2026-12-31 a `headless: true` notebook
(`lopecode-tour.html`) left `#lopepage-2` unconnected until `lp2_page` was appended. Check the
snapshot's text before publishing.

## The unbundled directory

```
lopecode.json      title, description, image, metas, head, bootloader, mains, hash, headless,
                   tick, tickDelayMs, prerender, style ids, system ids, file mimes, unowned files
modules/<id>.js    a module block's text, exactly as the block holds it
files/<id>/<name>  a module's file: decoded from base64, or a text block's whole text
style/<n>.css      the CSS blocks, in order
system/<id>.b64    es-module-shims, the runtime and the inspector, as stored (base64 of gzip)
bootloader.js      the bootloader block, when it is not one of the mains
prerender.html     the prerendered snapshot, when there is one
```

Choices, and why:
- **Module text is kept escaped.** Exporter-3 writes `</script` as `</scr\ipt` inside a block. That
  cannot be undone: exporter-3's own source already contains a literal `</scr\ipt>`. Escaping
  the kept text again changes nothing.
- **System blocks are kept compressed.** Gzipping a decoded block again never reproduced the
  original bytes in the notebooks probed (0 of 21 and 0 of 33; probe in lopecode-dev,
  [`tools/lope-cli/probes/roundtrip-probe.ts`](https://github.com/tomlarkworthy/lopecode-dev/blob/main/tools/lope-cli/probes/roundtrip-probe.ts)).
- **No page HTML is kept.** Exporter-3's `lopebook()` generates the page from the fields in
  `lopecode.json`. The theme CSS inside the prerender is regenerated from `style/`.
- **Block order is not stored.** Exporter-3's `streamingModuleOrder` derives it: the mains first,
  then by ascending block size, with ties broken alphabetically.

What `bundle` takes from the directory:
- every `modules/*.js` is a module. To add a module, add its file. To delete one, delete its file
  and its `files/<id>/` directory, and take it out of `mains` in `lopecode.json`; `bundle` refuses
  a main with no module file. Its entries in `lopecode.json` `files` may stay;
- every file under `files/<module id>/` is that module's file. Its mime comes from `lopecode.json`
  `files`, or, for a file not listed there, from its extension (`application/octet-stream` when the
  extension is unknown). A file listed in `lopecode.json` but missing is an error;
- a file block that a tool put in as text, as `sync-wiki.ts` does with `markdown-wiki`'s `.md`
  files, comes back base64 with the same mime and the same bytes as its `textContent`, which is what
  `contentSync` serves. That includes the newline after the opening tag. That a browser save also
  writes it base64 is read from exporter-3's `lopemodule`, which base64-encodes every attachment; it
  was not checked with an export (`browser-export.ts` needs exporter-3 among the mains). `lope cat`
  prints such a block's exact bytes too.
- what a block is comes from the `blockKinds` cell, which `ls`, `cat` and `unbundle` all use. A
  block whose id is under a module's id (`@user/mod/…`, where `@user/mod` is an
  `application/javascript` text block) is that module's file, whatever its mime, so a `.css` or `.js`
  file stays a file. Otherwise base64 is a file, base64+gzip is a system block, `text/css` is a page
  style, `application/javascript` text is a module, and any other text is a file. No notebook in
  either repo has a module block whose id is under another module's id (checked 2026-12-10), so the
  rule decides nothing differently for an existing module.
- the head: `unbundle` takes out what `lopebook()` writes from fields (charset, viewport, `<title>`,
  the description, image and other `<meta name|property>` tags, and the default favicon) and keeps the
  rest, in order, as `head`. `bundle` writes it back after the metas, so head content that sat
  before them moves, but is kept.
- `unbundle` refuses a notebook whose block ids would write outside the directory (a `..` segment
  or an absolute path), and a file that has no `bootconf.json` block.

## Measured, 2026-12-10

- **Byte-identical round trip.** `bundle(unbundle(nb))` reproduced two fresh browser exports of the
  exporter-3 notebook byte for byte: one without the prerender (2,885,724 characters) and one with
  it (2,922,548). Rechecked after each change to `unbundle` that day, last after the third review. To
  rerun, from a [lopecode-dev](https://github.com/tomlarkworthy/lopecode-dev) checkout:
  ```sh
  bun tools/lope-cli/probes/browser-export.ts lopecode/notebooks/@tomlarkworthy_exporter-3.html e.html [--no-prerender]
  node lopecode/cli/adapters/node.mjs unbundle e.html e && node lopecode/cli/adapters/node.mjs bundle e -o e2.html && cmp e.html e2.html
  ```
- **Older notebooks.** A notebook saved by an older exporter does not come back byte-identical,
  because block order and page template have changed since. `roundtrip.mjs` checks the two things that
  should hold:
  - every block keeps its id, role, `data-mime` and bytes, except the page scripts exporter-3
    regenerates, and no block is added;
  - the bootconf keys exporter-3 writes, the `<title>`, the `<meta>` tags and the rest of the head
    (whitespace collapsed) are the same, apart from the charset tag, `og:title`, `og:type` and the
    default favicon, which `lopebook()` writes itself (older exporters set `og:title` to a module
    id; one lopebooks file, `Source-last programming.html`, declares UTF-8 with
    `http-equiv="Content-Type"`);
  - a block's role is judged by a rule written in `roundtrip.mjs` itself, not taken from the CLI, so
    a block the CLI misfiles (a module's file turned into a page style) fails the check;
  - a second round trip changes nothing.

  All 52 notebooks in `notebooks/` and all 208 in lopebooks pass. Each of three fresh-context reviews
  found a way the check of the time let a bug through:
  - it compared block text only, and passed while 36 `text/markdown` blocks in `quick_start.html`
    came back as JavaScript modules;
  - it took a block's role from the same rule as the CLI, and passed a module's `.css` file turning
    into a page style. Tightening it then found that `atproto.html` (an older head, with `<title>`
    after the metas) came back with two `<title>` elements;
  - it compared only the `<meta>` tags of the head, and passed `Source-last programming.html`
    losing one of the six `<style>` elements in its head.

  All are fixed, and `commands.test.mjs` has a case for each.
- **A re-bundled notebook boots.** Each was opened in headless Chromium with
  `lope-browser-runner.ts --list-cells`, from lopecode-dev:
  - `quick_start.html`, original and bundled with the final code: 4,092 variables and 2,359 ok
    cells each.
  - `@tomlarkworthy_mermaid-lens.html` from lopebooks, the one notebook that boots `markdown-wiki`,
    so its `.md` files are read after being re-encoded: 2,523 variables and 1,297 ok cells each, and
    the same values for `wiki_files`, `wiki_index`, `wiki_selection` and `sift_docs`. The whole
    listing differed in 15 lines; two boots of the original differed in 20, on the same cell names
    (names that several modules share), so that is run-to-run variation. Both notebooks were
    booted again from bundles made with the code after the third review, with the same counts and
    the same `markdown-wiki` values.
  - `soundscript.html` from lopebooks, with the first version of `unbundle`: two runs of the original gave 6,249 and 6,333 variables
    (4,104 and 4,103 ok), and the bundled copy gave 6,387 (4,105 ok). That is within the variation
    of the original.
- **Exporter-3 after the change.** A browser export of its own notebook matched an export from the
  unchanged exporter-3 byte for byte outside the exporter-3 block. `lope-browser-runner.ts
  --run-tests` on the exporter-3 notebook gave 220 passes before the change and 221 after, with the
  same timeouts and failures; the first fresh-context reviewer saw both new tests pass.

## Not done

- **Exporter-3 is changed in the two canonical notebooks only.** Its 258 other copies across both
  repos (228 at the previous version, 30 older) and its Observable replica have not been updated
  (`lope-sync.ts audit`, 2026-12-10).
- **Unbundle assumes exporter-3's page template.** The prerender is read at fixed points of
  `book`'s output. A `<meta name|property>` tag that a notebook's own `head` holds becomes one of
  the `metas` and moves next to them.
- **A file block whose module is missing** is listed under `unowned` and left out of the bundle,
  as a browser save would leave it out, and `unbundle` says so on stderr. One notebook in either repo
  has any: lopebooks' `@tomlarkworthy_vr-hackerspace.html` carries 9 files of
  `@tomlarkworthy/exporter`, a module it does not contain.
- **`d/<hash>@<version>` module ids lose their version suffix** on the way through, because
  exporter-3's `lopemodule` strips it, as a browser save does. `roundtrip.mjs` compares ids with the suffix
  removed. With that, all 208 notebooks in lopebooks also pass. A re-bundled
  `reactive-reflective-testing.html` gave the same `lope-browser-runner.ts --list-cells` output as the
  original: 1,179 lines (run by the first fresh-context reviewer, 2026-12-10).
- **QuickJS** is not set up here; `tools/lope-cli/` in lopecode-dev has it for the prototype.
- **`test --on browser`**, the same selection in Chromium, and `test` under Node.
- **The rest of the plan** (`new`, `add`, `meta`, `open`, `publish` to a server, the registry, completion) is not
  built.
