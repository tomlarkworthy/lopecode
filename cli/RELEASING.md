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

## Release log

- **0.1.0, 2026-12-11.** Tag `cli-v0.1.0` on 81115bd. The first attempt failed with a 403: the token
  lacked "bypass 2FA", which a token needs to publish from CI for an account with 2FA. Re-run
  (run 48723335291, attempt 2) published at 06:38:30Z with provenance. npm warns that bypass-2FA
  tokens are being restricted for publishing; trusted publishing from this workflow is the
  replacement (the job already has `id-token: write`). The token expires; renew it before a
  release fails on auth.

## Checking a release from a machine with a registry filter

On a machine running Aikido Device Protection, a package published in the last day or so looks
missing: `npm view` lists no versions, `npx` fails with `ETARGET`, and the tarball URL returns
`403 Install blocked by Aikido Device Protection … published too recently to be vetted`. Check the
release from elsewhere (CI, or `https://registry.npmjs.org/@lopecode/cli` from another network).
A `bunx` that still works there may be running a cached install from `$TMPDIR/bunx-*-@lopecode/`.
