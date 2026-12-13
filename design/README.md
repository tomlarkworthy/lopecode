# @lopecode/design-system

React wrappers over [Observable Inputs](https://github.com/observablehq/inputs), themed with the twelve [Observable Notebook Kit](https://observablehq.com/notebook-kit/) themes. Built for syncing lopecode's input vocabulary to Claude Design; the wrappers mount the real Inputs DOM, they do not reimplement it.

`npm run build` writes `dist/index.js`, `dist/styles.css` (Notebook Kit global styles + Inputs CSS + the default theme) and `tokens/theme-<name>.css` (each theme scoped to `[data-lc-theme="<name>"]`) from the style sources vendored in `vendor/notebook-kit/`.

## Sync it to Claude

claude.ai/design [closes on 2026-12-14](https://claude.com/changelog/claude-design-has-moved-into-claude). A design system is now an artifact in Claude, and `/design-sync` publishes there from Claude Code 2.1.329 ([help center](https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude)). This directory was last synced to the old site, in August 2026. A sync to Claude has not been tried.

This directory was a complete `/design-sync` source for the old site. What is checked in: the package, `.design-sync/config.json` (shape, build command, token and font locations, preview overrides), `.design-sync/conventions.md` (the header the design agent reads) and 17 authored previews in `.design-sync/previews/`.

```
git clone https://github.com/tomlarkworthy/lopecode
cd lopecode/design
npm ci && npm run build
claude          # then: /design-sync
```

The config names no project, so a run should start a design system of your own (not tried).

`ds-bundle/` is the last verified converter output (the exact files uploaded to the Lopecode Design System project on the old site). `/design-sync` regenerates it.

What the components are: React wrappers that mount the real Observable Inputs DOM and report through `onChange`. `Theme` sets `data-lc-theme` on its subtree and paints the page tokens. Styling is by `var(--theme-…)` tokens only; see `.design-sync/conventions.md`.

## Attribution

The CSS is Observable, Inc.'s work, redistributed under its ISC license:

- `@observablehq/inputs` — ISC, Copyright 2021–2024 Observable, Inc.
- `@observablehq/notebook-kit` — ISC, Copyright 2025 Observable, Inc.

Full texts in [LICENSE-THIRD-PARTY.md](LICENSE-THIRD-PARTY.md). The wrapper code in `src/` is ISC as well.
