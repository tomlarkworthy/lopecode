# Releasing @lopecode/cli

Not part of the npm package (`package.json` `files` leaves it out), so what is written here about
the state before a release does not ship.

## Every release

1. Bump `"version"` in `cli/package.json` and the `VERSION` cell in `cli/lope-cli.js` to the same
   value. `commands.test.mjs` fails when `lope version` and `package.json` disagree.
2. Commit `cli/` together with any change to `notebooks/@tomlarkworthy_exporter-3.html` that it
   needs: `lope-cli.html` is built from that notebook, in CI as well.
3. Push, wait for the `cli` workflow to pass, then tag:
   ```sh
   git tag cli-v0.1.0 && git push origin cli-v0.1.0
   ```
   The `publish` job checks that the tag matches `package.json` and publishes with provenance if
   that version is not on npm yet.

## Before the first release (state on 2026-12-10)

`cli/` and the exporter-3 change it needs were committed together in e8822df.


- **No `NPM_TOKEN` secret on this repository.** `lopecode-plugin` has one (set 2026-08-04), for
  `@lopecode/channel`. Not checked: whether that token still works. npm's current write tokens are
  granular access tokens with an expiry, so a copy may have expired. The token needs publish rights
  to the `@lopecode` scope. After the first publish, npm trusted publishing from this workflow is an
  alternative to a token; the job already has `id-token: write`.
- **No `license` in `package.json`.** This repository has no license file. `lope-cli.html` carries
  third-party code (the Observable runtime and inspector, es-module-shims).
- **The test job passes on GitHub; the publish job has not run.** First run 2026-12-10 on e8822df
  (run 48663645677): Node 22.15.0 and 24, the Bun adapter, and an install of the packed tarball, on
  ubuntu-latest. Before that, a reviewer installed the packed tarball from a local registry with
  `npx`, `bunx`, `bunx --bun` and `npm i -g`, and each ran `lope`.
- After the release, remove the "Not yet on npm" sentence from the "Command line" section of
  `../README.md`.
