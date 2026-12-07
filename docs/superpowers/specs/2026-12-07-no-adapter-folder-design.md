# One place to import shadcn components from

Date: 2026-12-07. Builds on PR #353 (`feat/clean-primitive-imports`).

## Intent

A person or an LLM working in an app that installed Niko Table should see one
obvious place to import `Button`, `Popover`, `Checkbox` and the rest from:
their own `@/components/ui/`. Today `components/niko-table/primitives/` looks
like a second copy of shadcn, and both people and LLMs cannot tell which one
to use. Users pick one base (Base UI, Radix UI, React Aria, UI SDK) and stay
on it, so the installed code only has to be right for their base.

The owner's words: "they will have issues which to import", "once a user sets
their theme, they stick to it", "the most recommended way where the users are
not confused, or LLMs".

## Goals

1. **Base UI and Radix UI installs have no adapter folder.** Every Niko Table
   file imports shadcn components from `@/components/ui/<name>` only.
2. **React Aria and UI SDK installs keep adapters, clearly marked internal.**
   The folder is renamed and each file says what it is, so nobody mistakes it
   for a place to import from.
3. **Docs show the code for the picked base**, including the copy button.
4. **LLMs get one rule**, stated where they read: the agent skill,
   `llms.txt` / `llms-full.txt`, and a header in every adapter file.
5. All four bases keep working. Existing installs keep working.

## Non-goals

- Dropping a base.
- Fixing the old `default` style (34 type errors today, not listed as
  supported).
- Fixing single-item installs that do not pull shadcn's `table` (reported by a
  reviewer on `main`, unverified; separate issue).
- Changing this repo's own source layout beyond the rename in goal 2. The
  source stays one Base UI-shaped codebase.

## Anti-goals

- A Radix behaviour regression. Today's Radix adapters do three things that
  must survive: triggers and closes get `asChild`, `indeterminate` becomes
  `checked="indeterminate"`, and popover and dropdown content get a 5px
  `collisionPadding` default.
- A build that silently ships untransformed code. An unsupported shape fails
  the build with the file and line.
- A second source tree per base that has to be kept in step by hand.

## Constraints

- shadcn installs files; it does not rewrite ours. The `{style}` registry URL
  is the only per-base switch, and it already routes to `public/r`,
  `public/r-radix`, `public/r-aria`, `public/r-ui-sdk`.
- `components/ui/**` is the user's (and in this repo, vendored): never edited.
- No new npm dependency for the transform; `typescript` is already installed.
- AGENTS.md rules hold: no barrel exports, semantic tokens, changelog rules,
  v9 clean-break policy (no compatibility shims; document breaks).
- Registry examples and docs examples must stay copy-pasteable for the base
  the reader picked.

## Approaches

1. **Per-build rewrite for Base UI and Radix; internal adapters for the two
   experimental bases. Picked** (owner asked for the recommended way).
   Base UI is the source shape, so its build only needs import rewrites plus
   inlining three tiny wrappers. Radix differs in a few mechanical ways that
   a syntax transform can write into the call sites. React Aria and UI SDK
   adapters are 40 to 355 lines each and rebuild whole components; they stay
   as files. Cost: a build-time transform to maintain and test.
2. **Stop at PR #353 and rename the folder.** Half a day. Radix users, the
   largest existing group, still get eight adapter files. Rejected: does not
   meet the intent for a supported base.
3. **A full source tree per base.** No transform, no adapters, zero confusion.
   Rejected: four copies of about 100 files to keep in step.
4. **Inline everything for all four bases.** Rejected: the React Aria
   adapters are real components (menus built on collections, press handling);
   they cannot be written into call sites.

## Design

### Source (this repo)

- `src/components/niko-table/primitives/` is renamed
  `src/components/niko-table/adapters/`. Same for `registry-aria/` and
  `registry-ui-sdk/`. `registry-radix/` adapters are deleted once the Radix
  transform replaces them. The guard test and AGENTS.md follow the rename.
- Source files keep importing from `adapters/`. That stays the one rule for
  contributors.

### Build (`scripts/build-registry-variants.mjs`)

Per build, after `shadcn build`:

- **Base UI (`public/r`)**: every adapter import becomes
  `@/components/ui/<name>`; no adapter file ships. The three non-pass-through
  bits in the source adapters are inlined at call sites:
  `DropdownMenuPanel` / `CommandPanel` wrappers are removed (children stay),
  `CommandInput` gets `aria-label={placeholder}`, `CommandItem` gets its
  hidden shortcut span.
- **Radix (`public/r-radix`)**: the same, plus a syntax transform using the
  TypeScript compiler API:
  - `render={<El … />}` with children on a trigger or close →
    `asChild` and `<El …>children</El>` as the only child; `render={expr}`
    without children → `asChild` and `{expr}` as the child.
  - `indeterminate={x}` on `Checkbox` → folded into `checked`.
  - `collisionPadding={5}` added to `PopoverContent` and
    `DropdownMenuContent` where not set.
  - Anything it meets on a transformed component that it cannot handle is a
    build error naming file and line.
- **React Aria, UI SDK**: as today (adapters swapped in), under `adapters/`,
  each file starting with a header: internal to Niko Table, generated for
  this base, import `@/components/ui` in your own code.

The transform runs on item files, block files and example files alike.

### Docs

- Code blocks for examples are rendered once per base at build time from the
  same transform, and shown with the existing `data-base-only` CSS. This
  replaces the client script from PR #353, which only swaps import strings
  and cannot show Radix's `asChild`.
- The manual-install tab lists and serves the picked base's files.
- Installation page: a short "Which `Button` do I import?" note: your own
  code imports from `@/components/ui/`.

### LLM surfaces

- `.agents/skills/niko-table-best-practices`: the rule, and that `adapters/`
  exists only on React Aria and UI SDK.
- `llms.txt` and `llms-full.txt`: the rule near the top; code shown is the
  Base UI build.
- Adapter file headers (above).

### Existing users

- Reinstalling over an old install leaves the old `primitives/` folder
  unused. Changelog says: delete it once nothing imports it. On React Aria
  and UI SDK it says the folder moved to `adapters/`. This is a breaking
  change for anyone importing `primitives/` in their own code; both
  changelogs say so with the rename.

- **React Aria and UI SDK: reinstall every Niko Table item together** (author's
  call). Old files import `primitives/`, new ones `adapters/`; a mix gives two
  copies of modules that hold React context, and menus misbehave silently. No
  re-export shim (clean-break rule). The changelog and installation page say
  so. Base UI and Radix are safe to update one item at a time: old and new
  files end at the same `ui/` component.

### Examples on React Aria and UI SDK (owner approved)

Example code on these two bases imports from `adapters/`, so it runs as
copied. The rule for LLMs and people: your own code imports from `ui/`; code
copied from a Niko Table example keeps its imports. The adapter headers, the
agent skill and `llms.txt` use that wording. Base UI and Radix examples import
from `ui/` only.

### Source fixes before the transform (author's call)

- `FacetedTrigger` in `filters/table-filter-menu.tsx` forwards `render` to
  `PopoverTrigger`, and `const FacetedInput = CommandInput` aliases a
  component that gets inlined. Refactor both in the source rather than teach
  the transform.
- Hand-written MDX snippets and the Radix live previews
  (`scripts/vite-base-variants.mjs`) go through the same transform.

### Proof

- Unit tests for the transform, one per rule, plus the failure case.
- The Radix Vitest project runs the transformed source, not adapters.
- A test that no file in `public/r` or `public/r-radix` contains
  `niko-table/adapters` or `niko-table/primitives`.
- The 35-style install run (install, type-check, build, smoke test) and a
  browser pass on one app per base, as done for PR #353.

## Left to the builder

- Internal structure of the transform and its file layout.
- Whether PR #353 is merged first or folded into this work.
- Exact wording of headers, notes and changelog bullets (within AGENTS.md
  changelog rules).
- How example code per base is cached in the docs build.
