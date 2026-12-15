# modules/

The latest version of each module that many notebooks share. A notebook carries its own copy of every
module it uses; this directory is what a copy is compared with. A module that is not here belongs to the
notebook that holds it, and nothing checks it.

```
@user/name.js       the module's text, as a notebook's block holds it
@user/name.json     hash, dependsOn, files, state, versions
@user/name/<file>   its file attachments
```

- `versions` has the hash of every earlier version, oldest first. That is how an old copy is told from a changed one.
- `state` names files that hold a notebook's own settings, such as `editor-5`'s `cell_options.json`. They are never compared or replaced.

`lope` is the command line in [`cli/`](../cli/README.md). From this repository: `node cli/build.mjs` once, then `node cli/bin/lope.mjs …`.
From lopebooks the directory is `../lopecode/modules`.

## When a notebook is committed

The pre-commit hook and the publish job (for notebooks with `publish.atproto.auto`) run `scripts/check-modules.mjs` on the notebooks in the commit, and on no others.
A changed `.json` counts for a published notebook, because it is published again.
It reports two things:

| reported | do |
|---|---|
| older than `modules/` | `lope update nb.html --from modules`, then `lope test nb.html`. All its old modules are replaced together; the rest of the file does not change |
| changed here | put it in `modules/` (below), or keep it for this notebook only (Drafts) |

A notebook that nobody commits keeps the versions it has.

## To change a shared module

Change it in a notebook, test it there, then run the check before you commit:

```sh
node scripts/check-modules.mjs notebooks/nb.html
```

It prints the `lope publish … --base <hash>` command to run. When the notebook's last commit does not have the latest version, it
says first to compare the two with `lope diff`, because somebody may have changed the module since. `publish` writes the files above,
adds the version it replaces to `versions`, and refuses when `--base` is not the latest any more.

| `publish` or `update` refuses | do |
|---|---|
| the module was changed since the base | `lope diff`, bring the changes in, publish on the new base |
| the code is an earlier version | `lope update`; or `--revert`, to undo the newer version for all |
| a file is an earlier version | `lope update nb.html @user/name --files --from modules`, which keeps your code; or `--revert` |
| the copy lacks a file | add it to the notebook; or `--drop <file>` |
| a new version imports a module that neither has | publish that module here too; or update the others by name |

Commit the notebook and `modules/` together. Do not edit the files here by hand: `node scripts/check-modules.mjs --library` fails
when a `.js` is not the version its `.json` names.

A push to `main` also publishes each changed module on atproto, as a new `com.lopecode.module` record that names the one before. When the
newest record there is a version that `versions` does not list, somebody published it from elsewhere, and the job stops for that module.

## Drafts

A notebook that tries a different version of a shared module lists it in its sibling `.json`:

```json
"draft": ["@tomlarkworthy/editor-5"]
```

The check leaves those out. `soundscript.html` in lopebooks does this for three modules.

## Where these came from

Made 2026-12-14 from the source notebook of each module that 10 or more notebooks had, and of four that those import
(`isomorphic-git-1-30-1`, `lightning-fs-4-6-0`, `jszip-3-10-1`, `reconcile-nanomorph`). `versions` is every version in the git history of
lopecode and lopebooks, except those made only in the SoundScript notebooks. `markdown-wiki` is left out: `tools/sync-wiki.ts` in
lopecode-dev writes its documents into notebooks.
