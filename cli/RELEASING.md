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

The job has no npm token. It uses npm trusted publishing: the package's settings on npmjs.com (Settings, Trusted
publishing) name the repository `tomlarkworthy/lopecode`, the workflow `cli.yml` and the action `npm publish`. A new
entry there expires if nothing is published through it within 2 days, and npm checks it only at a publish.

## Release log

- **0.1.0, 2026-12-11.** Tag `cli-v0.1.0` on 81115bd. The first attempt failed with a 403: the token
  lacked "bypass 2FA", which a token needs to publish from CI for an account with 2FA. Re-run
  (run 48723335291, attempt 2) published at 06:38:30Z with provenance. npm warns that bypass-2FA
  tokens are being restricted for publishing; trusted publishing from this workflow is the
  replacement (the job already has `id-token: write`). The token expires; renew it before a
  release fails on auth.

- **0.1.1, 2026-12-11.** Under Bun, output larger than a pipe buffer was cut off at 65536 bytes
  when the reader was slow (`lope cat nb.html:@tomlarkworthy/exporter-3 | (sleep 1; wc -c)` gave
  65536, Node 233108). The Bun adapter exited in `process.stdout.write("", cb)`'s callback, which Bun
  1.4 runs before the pipe drains; it now sets `process.exitCode` and lets the process end. Guarded
  by the test "large output through a slow pipe arrives whole", which fails on the old adapter
  (65536 against 233108), and CI now runs all command tests under Bun (`npm run test:bun`), not one
  `ls`. 0.1.0 under `bunx --bun` has the bug; under Node it does not. Also new: `ls --spec`, the
  notebook spec of lope-reader.ts `--compute-imports` (and its `--manifest` for a directory). Tag
  `cli-v0.1.1` on bee9755; run 48758311728 published at 09:54:21Z with provenance on the first attempt.

- **0.2.0, 2026-12-12.** New: `lope test`. The package gets its first dependencies, `happy-dom` and
  `fake-indexeddb`, both pinned. A new happy-dom needs `test-command.test.mjs` run against it: three of
  the capabilities patch its internals, and each has a test that fails when its patch does nothing. Tag
  `cli-v0.2.0` on 693ddc3; run 49003487412 sent it at 17:25:43Z and npm made it public at 17:30:52Z. Until then the
  registry gives 404 for the version, and a second run of the job ends in `E409 Cannot publish over previously
  staged version`, which is why attempt 2 of that run is red. Wait; do not re-run.

- **0.4.0, 2026-12-19.** New: `lope check` (`--base` fails only what the base lacks), and `at://DID` as a source of
  `outdated` and `update`. A block of `data-encoding="text"` is read as text by every command. Written by a Cloud Brain
  worker (issue `draft-publish-runs-commit-checks`) and applied from its patch. Tag `cli-v0.4.0` on 368044b; run
  50458351281 sent it at 07:13:06Z and the registry answered 404 for it until between 07:16:58Z and 07:17:29Z. Then run
  with `bunx` on the Fly machine.

- **0.4.1, 2026-12-19.** The same CLI as 0.4.0; the first release by npm trusted publishing. Tag `cli-v0.4.1` on dd6ffdc,
  run 50464664947, attempt 2. The attempts before it ended in `E404 … could not be found or you do not have permission`,
  which is what npm says when the OIDC exchange is refused. With `--loglevel verbose`, which the job now has, the line before it was
  `oidc Failed token exchange request with body message: OIDC token exchange error - package not found`: npmjs.com had
  no trusted publisher that matched this repository and workflow. Once the owner had corrected it, a re-run published.

- **0.5.0, 2026-12-31.** New: `lope bundle <dir> --prerender` builds a page, boots it without a browser in the
  happy-dom host of `lope test` (`headless/render-prerender.js`), and writes a fresh exporter-3 prerender snapshot
  into `-o`. The compiled binary returns an error; happy-dom is not a browser and a few cells can still error.
  The first push (`5448eb0`) failed CI's round trip on `notebooks/ledger.html`: its head still held `&#x27;` from
  the metadata backfill where `lopebook()` writes `'`. Fixed in `34f32fc`, which `cli-v0.5.0` tags. Run
  53000665914 passed both Node versions and published with provenance at 16:37:49Z on the first attempt.

- **0.5.1, 2026-12-31.** `bundle --prerender` snapshots were not centred before boot:
  happy-dom 20.8.4's `CSSStyleDeclaration` has no `inset` descriptor, so `load-notebook.js` dropped
  `inset: 0` when the page cloned `#lopepage-2`, and `.lp2-host` (position: absolute) shrank to
  content width instead of filling the 1280x800 viewport. `load-notebook.js` now defines the `inset`
  accessor; `commands.test.mjs` asserts `inset: 0` on `#lopepage-2` and `.lp2-host`. Tag
  `cli-v0.5.1` on 0f85414; run 53048694341 passed both Node versions and published at 22:31:55Z on
  the first attempt.

## Checking a release from a machine with a registry filter

On a machine running Aikido Device Protection, a package published in the last day or so looks
missing: `npm view` lists no versions, `npx` fails with `ETARGET`, and the tarball URL returns
`403 Install blocked by Aikido Device Protection … published too recently to be vetted`. Check the
release from elsewhere (CI, or `https://registry.npmjs.org/@lopecode/cli` from another network).
A `bunx` that still works there may be running a cached install from `$TMPDIR/bunx-*-@lopecode/`.
