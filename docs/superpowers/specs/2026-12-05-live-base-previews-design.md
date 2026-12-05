# Live previews on every base

Approved by the owner on 2026-12-05 (approach: all bases inside the site).

## Why

The base switch (PRs #264, #265) changes the install command, but every preview still runs Base UI. The owner wants each preview to really run the picked base (Base UI, Radix UI, React Aria, UI SDK), so a reader sees and tries the build they will install, and the site proves every example works on every base.

## What the reader sees

- Picking a base swaps every preview on the page (example pages, the homepage hero, block pages) to that base's real build within a moment. A skeleton shows while it loads.
- The first paint stays Base UI (server-rendered). A saved pick swaps it right after load.
- The "preview runs Base UI" lines go away. The preview's top bar names the base it is running.
- If a base fails to load, the preview falls back to Base UI and says so in one line.
- Site chrome (the picker, tabs, search) stays Base UI. Only previews change.

## How it works

- **One example source, four builds.** The examples are already base-neutral. A small Vite plugin compiles each example a second time per base: importing `example.tsx?base=radix` resolves every `@/components/ui/*` and `@/components/niko-table/*` import to that base's file when one exists, otherwise to the shared file. It carries `?base=radix` through the whole import graph, so the four copies never mix.
- **Per-base files:**
  - Niko Table swaps come from `registry-radix/`, `registry-aria/` and `registry-ui-sdk/`, the same files the registry ships.
  - Each base's shadcn ui components live in `src/previews/<base>/ui/`. A script generates them with the shadcn CLI for that base's style and commits them; CI fails if they drift.
- **Only the picked base downloads.** Each base's copy of an example is its own lazily loaded chunk, so a page that never switches is no heavier than today.
- **Styling:** Tailwind scans the per-base folders. One theme applies to all bases. Only one base is mounted in a preview at a time, so portals and popups do not compete.

## Proof

- A test renders every example on every base (63 × 4) in a browser and fails on any console error or blank preview.
- Screenshots of a few key examples on each base go in the PR.
- The existing install tests stay. They prove the registry builds; this proves the docs previews.

## Approaches considered

1. Per-base preview apps in iframes: very isolated, but four extra builds per deploy, and iframes on every page.
2. **All bases inside the site (picked by the owner):** instant in-page swap with no iframes. The risk is clashes between libraries, kept down by mounting one base at a time and by the 63 × 4 test.
3. Keep the Base UI preview: the cheapest option, but no proof for the other bases.

## Risks to watch

- **UI SDK or React Aria global CSS** could leak into the site chrome. If it does, scope it to the preview container.
- **Bigger build:** about 4× the example chunks. They load lazily, so pages stay the same size, but the build takes longer.
- **A base-only bug** that appears in a preview is a real bug in that base's build. Fix it in `registry-<base>/`, not with a preview workaround.

## Not now

- Different code per base in the Code tab (the code is the same on every base).
