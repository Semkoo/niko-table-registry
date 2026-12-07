# No Adapter Folder on Base UI and Radix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Base UI and Radix installs import shadcn components from `@/components/ui/` only; React Aria and UI SDK keep adapter files, renamed `adapters/` and marked internal.

**Architecture:** The source stays one Base UI-shaped codebase that imports `niko-table/adapters/*`. At registry build time a TypeScript-compiler-API transform writes the adapters away for Base UI and Radix. The docs run the same transform to show each base's real code.

**Tech Stack:** Node ESM scripts, `typescript` (already installed), `prettier` (already installed), Vitest, Vite, Astro Starlight.

**Spec:** `docs/superpowers/specs/2026-12-07-no-adapter-folder-design.md`

**Branch:** `feat/no-adapter-folder-base-radix`, stacked on `feat/clean-primitive-imports` (PR #353). Merge #353 first, or open this PR with #353's branch as its base.

## Global Constraints

- No new npm dependency.
- Never edit `components/ui/**` or `src/previews/*/ui/**`.
- No barrel exports. No compatibility shim for the old `primitives/` path.
- Radix behaviour must survive: triggers and closes get `asChild`; `indeterminate` becomes `checked="indeterminate"`; `PopoverContent` and `DropdownMenuContent` default to `collisionPadding={5}`.
- A shape the transform cannot handle fails the build with file and line. It never ships untransformed code.
- Both changelogs; the public one follows AGENTS.md Changelog Rules (no em dashes, no file names).
- Commits carry no AI attribution.

## Review Focus

1. A trigger whose `render` element has its own children **and** the trigger has children: the trigger's children win, as `cloneElement` does today (Task 3).
2. A call site that already sets `collisionPadding`, `checked` or `aria-label`: its value is kept (Task 3).
3. A trigger or panel component used as a value or alias (`const X = PopoverTrigger`): build error (Task 3).
4. A wrapper typed `ComponentProps<typeof PopoverTrigger>` that forwards `{...props}`: on Radix a forwarded `render` would be ignored silently, so build error (Tasks 2 and 3).
5. Transformed output that parses but does not type-check against real shadcn Radix components (Task 8).

---

### Task 1: Rename `primitives/` to `adapters/`

**Files:**

- Move: `src/components/niko-table/primitives/` → `.../adapters/`; same under `registry-radix/niko-table/`, `registry-aria/niko-table/`, `registry-ui-sdk/niko-table/`
- Modify: every importer; `registry.json`; `vitest.config.ts`; `scripts/{build-registry-variants,vite-base-variants,sync-preview-ui,test-install-local}.mjs`; `scripts/fixtures/smoke/smoke.test.tsx`; the guard tests under `src/components/niko-table/__tests__/`, `src/registry/__tests__/`, `registry-*/__tests__/`; `src/components/overrides/head.astro`; `AGENTS.md`, `ARCHITECTURE.md`, `src/components/niko-table/EMPTY_STATE_COMPOSITION.md`, `registry-*/README.md`; MDX snippets in `src/content/docs/examples/`
- Not modified: past entries in `CHANGELOG.md`, `changelog.mdx`, older files in `docs/superpowers/`

**Interfaces:**

- Produces: import specifier `@/components/niko-table/adapters/<name>`; the `VARIANTS[].primitives` field is renamed `adapters`; test file `primitives-guard.test.ts` → `adapters-guard.test.ts`.

- [ ] **Step 1:** `git mv` the four folders, then replace `niko-table/primitives` → `niko-table/adapters` (including the escaped regex form `niko-table\/primitives`) in the files listed above.
- [ ] **Step 2:** Run `grep -rn 'niko-table/primitives\|niko-table\\/primitives' src scripts registry-* registry.json vitest.config.ts AGENTS.md ARCHITECTURE.md`. Expected: only changelog history.
- [ ] **Step 3:** Run `pnpm run registry:build && pnpm test && pnpm astro check`. Expected: all pass, 0 errors.
- [ ] **Step 4:** Commit `refactor(registry): rename primitives to adapters`.

### Task 2: Remove the two source shapes the transform will reject

**Files:**

- Modify: `src/components/niko-table/filters/table-filter-menu.tsx:224-240` (`FacetedTrigger`), `:329` (`FacetedInput`)
- Test: existing filter menu tests

**Interfaces:**

- Produces: no `typeof <Trigger|Close>` type and no component alias of a trigger, close, `Checkbox`, `PopoverContent`, `DropdownMenuContent`, `DropdownMenuPanel`, `CommandPanel`, `CommandInput` or `CommandItem` anywhere in `src/components/niko-table` or `src/registry`.

- [ ] **Step 1:** Replace `FacetedTrigger`'s forwarding so each call site renders `<PopoverTrigger render={...}>` itself with the same classes (`cn("justify-between text-left", …)`); replace `const FacetedInput = CommandInput` with direct `<CommandInput>` use.
- [ ] **Step 2:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 3:** Commit `refactor(filter-menu): render the trigger and input directly`.

### Task 3: The transform

**Files:**

- Create: `scripts/inline-adapters.mjs`
- Test: `src/registry/__tests__/inline-adapters.test.ts`

**Interfaces:**

- Produces: `inlineAdapters(source: string, base: "base" | "radix", fileName: string): string`. Synchronous. Splices text at AST node positions (no reprint). Returns `source` unchanged when it imports no adapter. Throws `Error` whose message starts `<fileName>:<line>: `.

Rules, both bases:

- Every `@/components/niko-table/adapters/<name>` specifier → `@/components/ui/<name>`.
- `<DropdownMenuPanel>` / `<CommandPanel>`: tags removed, children kept (a fragment when more than one); import specifier removed.
- `<CommandInput>`: with `aria-label`, unchanged; else with `placeholder`, add `aria-label` with the same value; else, if it spreads props, throw.
- `<CommandItem>`: append `<span data-slot="command-shortcut" hidden />` as the last child (opening a self-closing tag).
- Any other use of those names as a value (alias, object entry, argument) → throw.

Radix only, on `PopoverTrigger`, `TooltipTrigger`, `DropdownMenuTrigger`, `ContextMenuTrigger`, `DialogTrigger`, `DialogClose`, `SheetClose`:

- `render={<El/>}` → `asChild`, with `<El/>` as the only child; the trigger's children, when present, replace `El`'s children.
- `render={expr}` (not a JSX literal) without children → `asChild` and `{expr}` as the child; with children → throw.
- A value use or `typeof` type query of these names → throw.
- `Checkbox` with `indeterminate={x}`: remove it and set `checked={x ? "indeterminate" : <existing checked expression, else undefined>}`.
- `PopoverContent`, `DropdownMenuContent` without `collisionPadding`: add `collisionPadding={5}` as the first attribute.

- [ ] **Step 1: Write the failing tests.** A helper `src(body)` prefixes the adapter imports the body uses.

```ts
const radix = (code: string) => inlineAdapters(code, "radix", "x.tsx")
const squash = (s: string) => s.replace(/\s+/g, " ")

it("moves render into asChild, trigger children winning", () => {
  const out = squash(radix(src(`<PopoverTrigger render={<Button>old</Button>}>new</PopoverTrigger>`)))
  expect(out).toContain(`<PopoverTrigger asChild><Button>new</Button></PopoverTrigger>`)
})
it("keeps a non-literal render as the child", () => {
  expect(squash(radix(src(`<TooltipTrigger render={button} />`))))
    .toContain(`<TooltipTrigger asChild>{button}</TooltipTrigger>`)
})
it("folds indeterminate into checked, keeping checked", () => {
  expect(radix(src(`<Checkbox checked={all} indeterminate={some} />`)))
    .toContain(`checked={some ? "indeterminate" : all}`)
})
it("adds the edge margin only when unset", () => {
  expect(radix(src(`<PopoverContent />`))).toContain("collisionPadding={5}")
  expect(radix(src(`<PopoverContent collisionPadding={0} />`))).not.toContain("{5}")
})
it("labels a command input once", () => {
  expect(radix(src(`<CommandInput placeholder="Find" />`))).toContain(`aria-label="Find"`)
  expect(radix(src(`<CommandInput aria-label="A" placeholder="Find" />`))).not.toContain(`aria-label="Find"`)
})
it("unwraps panels and drops their import", () => {
  const out = radix(src(`<DropdownMenuPanel><input /></DropdownMenuPanel>`))
  expect(out).not.toContain("DropdownMenuPanel")
  expect(out).toContain("<input />")
})
it("leaves render alone on Base UI", () => {
  const out = inlineAdapters(src(`<PopoverTrigger render={<Button />} />`), "base", "x.tsx")
  expect(out).toContain("render={<Button />}")
  expect(out).not.toContain("niko-table/adapters")
})
it.each([
  `const T = PopoverTrigger`,
  `type P = React.ComponentProps<typeof PopoverTrigger>`,
  `<PopoverTrigger render={x}>label</PopoverTrigger>`,
])("refuses %s", body => {
  expect(() => radix(src(body))).toThrow(/^x\.tsx:\d+: /)
})
it("handles every file in the source tree", () => {
  for (const file of sourceFiles()) // niko-table (not adapters/) and registry/new-york
    for (const base of ["base", "radix"] as const) {
      const out = inlineAdapters(readFileSync(file, "utf8"), base, file)
      expect(out, file).not.toContain("niko-table/adapters")
      if (base === "radix") expect(out, file).not.toMatch(/(Trigger|Close)\s[^>]*\brender=/)
    }
})
```

- [ ] **Step 2:** Run `npx vitest run src/registry/__tests__/inline-adapters.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `inlineAdapters`. Use `ts.createSourceFile(..., ts.ScriptKind.TSX)`; collect `{start, end, text}` edits and apply from the end; handle nested elements by repeating passes until no edit is produced.
- [ ] **Step 4:** Run the test. Expected: PASS. A failure in the whole-tree test that is a real unsupported shape is fixed in the source, as in Task 2.
- [ ] **Step 5:** Commit `feat(registry): transform that writes adapters into call sites`.

### Task 4: Use the transform in builds, tests and previews

**Files:**

- Modify: `scripts/build-registry-variants.mjs`, `scripts/vite-base-variants.mjs`, `vitest.config.ts`, `scripts/test-install-local.mjs`, `scripts/fixtures/smoke/smoke.test.tsx`, `src/registry/__tests__/registry-variants.test.ts`, `src/components/markdown/live-preview/__tests__/base-variants.test.ts`
- Delete: `registry-radix/niko-table/`, `registry-radix/__tests__/legacy-as-child.test.tsx` (keep `registry-radix/__tests__/ui/`)
- Move: add stubs under `registry-radix/__tests__/ui/` for any further `ui/*` the Radix tests now import

**Interfaces:**

- Consumes: `inlineAdapters` (Task 3).
- Produces: the `radix` entry of `VARIANTS` becomes `{ base: "radix", out: "r-radix", inline: true }` (no `adapters` folder); exported Vite plugin `inlineAdaptersPlugin(base)` in `scripts/vite-base-variants.mjs`, used by the previews (`?base=radix`) and by the Vitest `radix` project.

- [ ] **Step 1:** Add to `registry-variants.test.ts`:

```ts
it.each(["r", "r-radix"])("%s ships no adapter", dir => {
  for (const [name] of names)
    for (const file of built(dir, name).files) {
      expect(file.path).not.toContain("/adapters/")
      expect(file.content, `${name}: ${file.path}`).not.toContain("niko-table/adapters")
    }
})
```

- [ ] **Step 2:** Run `pnpm run registry:build && pnpm test`. Expected: FAIL for `r`, `r-radix`.
- [ ] **Step 3:** In the build, for `base` and `radix`: drop adapter files, run `inlineAdapters` then Prettier (repo config) on every other file, and drop adapter entries from `registry.json`. An item that shipped an adapter keeps its `registryDependencies`; add `ui` names a file now imports that no item in its dependency chain lists. `aria` and `ui-sdk` keep today's swap and pass-through logic.
- [ ] **Step 4:** Point the previews and the Vitest `radix` project at the plugin; delete the Radix adapters.
- [ ] **Step 5:** Run `pnpm run registry:build && pnpm test && pnpm test:previews`. Expected: all pass.
- [ ] **Step 6:** Commit `feat(registry): no adapter folder in the Base UI and Radix builds`.

### Task 5: Docs show each base's code

**Files:**

- Create: `scripts/code-by-base.mjs`, `scripts/remark-base-code.mjs`
- Modify: `src/components/markdown/code-preview/code-preview.astro`, `astro.config.mts`, `src/styles/global.css`, `src/components/overrides/head.astro` (remove the import-swap script and `passThroughByBase`)
- Test: `src/registry/__tests__/code-by-base.test.ts`

**Interfaces:**

- Consumes: `inlineAdapters`, `cleanImports`, `passThroughByBase(root)`.
- Produces: `codeByBase(source: string, fileName: string, root?: string): { bases: ("base"|"radix"|"aria"|"ui-sdk")[]; code: string }[]`, equal code grouped, all four bases listed exactly once. `remarkBaseCode()` replaces each `tsx`/`jsx` code node that imports an adapter with one wrapper element per group, attribute `data-bases="radix aria"`.

- [ ] **Step 1:** Tests: for a source with `PopoverTrigger render={<Button />}`, the `base` group has `render=` and `@/components/ui/popover`; `radix` has `asChild`; `aria` has `niko-table/adapters/popover`; the bases of all groups sorted equal `["aria","base","radix","ui-sdk"]`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement; render groups in `code-preview.astro`; register the remark plugin before Starlight's code processing; add CSS beside `[data-base-only]` (`global.css:442`): hide `[data-bases]:not([data-bases~="<picked>"])` for each base, and for `html:not([data-base])` treat it as `base`. A snippet that is not parseable on its own (the transform throws) fails the build; fix the snippet.
- [ ] **Step 4:** Run `pnpm test && npx astro build`. Expected: pass; `grep -c 'data-bases' dist/examples/row-selection-table.html` above 0.
- [ ] **Step 5:** Commit `feat(docs): show each base's real code`.

### Task 6: Manual install follows the picked base

**Files:**

- Modify: `src/lib/manual-installation-files.ts`, `src/pages/manual-install/[...file].json.ts`, `src/components/manual-install-code-card.tsx`, `src/components/markdown/installation-tabs/installation-tabs.astro`, `src/components/markdown/manual-installation-code/{manual-installation-code.astro,_manual-installation-code-internal.tsx}`
- Test: `src/lib/__tests__/manual-installation-files.test.ts`

**Interfaces:**

- Produces: `getManualInstallationFiles(base: Base): Promise<ManualInstallationFile[]>` returning that base's files (transformed for `base`/`radix`, adapter folders swapped for `aria`/`ui-sdk`); endpoint `/manual-install/<base>/<id>.json`.

- [ ] **Step 1:** Test: for `base` and `radix` no file id starts `adapters/` and no content contains `niko-table/adapters`; for `aria` every `niko-table/adapters/<x>` import has a matching file id.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement. Both components read `useBase()` and fetch the picked base's URL; the file list per base comes from the same function. Replace the "These files are the Base UI build" note.
- [ ] **Step 4:** Run `pnpm test && npx astro build`. Expected: pass.
- [ ] **Step 5:** Commit `feat(docs): manual install files per base`.

### Task 7: Words for people and LLMs

**Files:**

- Modify: every file in `registry-aria/niko-table/adapters/` and `registry-ui-sdk/niko-table/adapters/`, and the source adapters; `.agents/skills/niko-table-best-practices/`; `src/pages/llms.txt.ts`; `src/pages/llms-full.txt.ts`; `src/content/docs/getting-started/installation.mdx`; `AGENTS.md`; `CHANGELOG.md`; `src/content/docs/changelog.mdx`

- [ ] **Step 1:** First lines of each React Aria / UI SDK adapter:

```ts
/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 */
```

- [ ] **Step 2:** The same rule, plus "Base UI and Radix installs have no `adapters/` folder", in the skill, near the top of both `llms` files, and under a "Which `Button` do I import?" heading in `installation.mdx`.
- [ ] **Step 3:** Changelogs, marked as a breaking change: `components/niko-table/primitives/` is gone; delete it once nothing imports it; on React Aria and UI SDK it is now `adapters/` and all Niko Table items must be reinstalled together. Replace #353's bullet with this one.
- [ ] **Step 4:** Run `pnpm test && npx astro build`. Expected: pass.
- [ ] **Step 5:** Commit `docs: one rule for where to import from`.

### Task 8: Prove it on real installs

**Files:**

- Create: `scripts/test-install-all.sh`

- [ ] **Step 1:** Script: for the 35 styles (`{base,radix,aria,ui-sdk}-{vega,nova,maia,lyra,mira,luma,rhea,sera}`, `new-york`, `new-york-v4`, `default`), 4 at a time, in a `mktemp -d` folder: `npx -y shadcn@latest init -t vite -b <base> -p <preset> -n <style> --no-monorepo -y` (the three old styles: a radix `nova` app, then set `style` in `components.json`), then `node scripts/test-install-local.mjs --base <base> --app <dir>`; print one `<style> PASS|FAIL` line each.
- [ ] **Step 2:** `pnpm run registry:build && bash scripts/test-install-all.sh`. Expected: 34 PASS; `default` FAIL with its 34 existing type errors and no new ones.
- [ ] **Step 3:** In `base-nova`, `radix-nova`, `aria-nova`, `ui-sdk-nova` apps render the orders block with `npx vite`, and in a real browser open the Payment filter, a row menu and the Placed date filter, at desktop width and 390px. Expected: all open, no console errors, no sideways page scroll.
- [ ] **Step 4:** Confirm `base-nova` and `radix-nova` have no `src/components/niko-table/adapters` or `primitives` folder.
- [ ] **Step 5:** Commit `test: install every shadcn style`.
