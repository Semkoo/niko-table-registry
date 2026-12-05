# Base UI as the default, plus UI SDK support

Status: draft, waiting for approval. Written 2026-12-04.

## Intent

- Niko Table's real source becomes Base UI style, matching the base shadcn now recommends.
- Niko Table installs and works on shadcn's new `ui-sdk` base.
- Radix and React Aria keep working.

The reason is assumed, not stated by the owner: stay current with shadcn's bases.

## What was tested (2026-12-04, `shadcn@4.24.1`, all registry items, Vite apps)

| App           | Type errors |
| ------------- | ----------- |
| `base-nova`   | 0           |
| `ui-sdk-nova` | 95          |

- 57 of the 95 mention `asChild`. The CLI rewrites `asChild` to `render` for Base UI only.
- The other 38 come from UI SDK's calendar, command, select and tooltip having a different shape, plus some number values typed as text (`table-slider-filter.tsx`, `table-column-slider-filter.tsx`).
- A small popover written with `render` worked unchanged on Base UI and UI SDK. It failed on Radix: the CLI does not convert back.

Only types were checked. Nothing was tried in a browser.

## Goals

1. Niko Table source, examples, blocks, docs and the demo site use Base UI.
2. Every registry item installs with 0 type errors and builds on all four bases: Base UI, UI SDK, Radix, React Aria.
3. One `registries` line (`https://niko-table.com/r/{style}/{name}.json`) gives every user the right version.

## Non-goals

- New table features, or any change to how tables look or behave on Base UI.
- Replacing TanStack Table, TanStack Virtual or dnd-kit with UI SDK behaviors.
- Changing the shadcn directory entry for `@niko-table`. It already uses the `{style}` link.

## Anti-goals

- Separate full copies of Niko Table per base. Only the small primitive files may differ.
- A Radix user silently getting broken code with no explanation in the docs.

## Constraints

- UI SDK is a beta and changes often. Its build is labelled **experimental**, like React Aria, with known gaps listed in the docs.
- Follow `CLAUDE.md`: primitives rule, both changelogs, no barrel exports.
- `public/r*` output is committed, and CI fails when it differs from a fresh build.

## Approaches

**Picked by the owner: Base UI is the real source.** Other bases swap the primitive files, as React Aria does today.

- Gain: the default is truly Base UI, and UI SDK shares most of its code.
- Cost: Radix users on the old plain link must switch to the `{style}` link before they next install or update.

**Not picked: keep the Radix source, present Base UI as the default.** No links break, but the main code stays Radix and UI SDK needs a converted copy.

## How it works

`public/_redirects` sends each style to its build:

| Style                                     | Build             | Primitive files            |
| ----------------------------------------- | ----------------- | -------------------------- |
| `base-*`, and no style                    | `public/r`        | the source as written      |
| `ui-sdk-*`                                | `public/r-ui-sdk` | `registry-ui-sdk/`         |
| `new-york`, `radix-*`, other Radix styles | `public/r-radix`  | `registry-radix/`          |
| `aria-*`                                  | `public/r-aria`   | `registry-aria/` (updated) |

- Niko Table source passes `render` to shadcn components, never `asChild`.
- One exception: `DataTableAsideTrigger` keeps its own `asChild` prop. It is Niko Table's public API, does not use Radix, and works on every base.
- Every swapped primitive accepts the same `render` prop. The Radix files turn it into `asChild`. The React Aria files move from `asChild` to `render`.
- `scripts/build-registry-aria.mjs` becomes one script that builds all three swapped versions.

## What users see

- **Base UI:** nothing to do.
- **UI SDK:** add the `registries` line and install.
- **Radix with the `{style}` line or shadcn's directory entry:** nothing to do.
- **Radix with the plain link** (`/r/<name>.json`): add the `registries` line before the next install or update. Tables already in their project keep working.
- `installation.mdx` still says the directory entry installs the Radix version. Correct that line.
- The install page and both changelogs call this a breaking change and show the line to add.

## Done when

- The local install test passes for `base`, `ui-sdk`, `radix` and `aria`: install, typecheck, build.
- The existing test suite passes, running on Base UI. `dual-generation-compat.test.ts` guards the new rule (no `asChild` in the source, except `DataTableAsideTrigger`).
- The weekly style check covers `ui-sdk-*` and Radix styles as well as `aria-*`.
- On Base UI and UI SDK, a person or browser test has checked: filter menu, sort menu, column view menu, date filter, row right-click menu, grid editing, keyboard-only use, 390px width. UI SDK is also checked in Safari and by touch.
- Gaps found on UI SDK are fixed or listed on the install page.

## Calls made for the owner

- **Demo site style:** `base-vega`, the closest to today's `new-york` look.
- **Order:** Base UI source with the Radix and React Aria builds first, in one release so no base is left broken. UI SDK follows in its own pull request.
- **Plain link:** serves the Base UI version.
- **`DataTableAsideTrigger`:** keeps `asChild`, so nobody's code breaks on update.

## Left to the builder

- Whether number props that UI SDK types as text are fixed in the source or through a new primitive file.
- Names and layout of the build script and swapped-file folders.
- Whether the `src/registry/new-york` folder is renamed. Keep it unless renaming is free.
