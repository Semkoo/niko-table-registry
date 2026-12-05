# Base UI Default and UI SDK Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Niko Table's real source is written for Base UI the way shadcn/ui writes it, and every item installs cleanly on Base UI, UI SDK, Radix and React Aria.

**Architecture:** Niko Table already imports its shadcn parts through 12 small files in `src/components/niko-table/primitives/`. Those files become the Base UI version. Other bases swap only the files that differ, at build time, and `public/_redirects` sends each shadcn style to its build.

**Tech Stack:** React 19, shadcn CLI 4.24.1, `@base-ui/react`, `@ui-sdk/react` (beta), TanStack Table 9, Vitest, Astro.

**Spec:** `docs/superpowers/specs/2026-12-04-base-ui-default-ui-sdk-support-design.md`

**Pull requests:** Tasks 1 to 5 are PR 1 (one release, so no base is left broken). Tasks 6 and 7 are PR 2. Both target `main`.

## Found while planning

Today's Base UI install puts a button inside a button. The CLI cannot convert a trigger whose child is not a plain element, so it drops `asChild` and leaves the Button inside. Affected: `table-view-menu`, `table-view-dnd-menu`, `table-faceted-filter`, `table-date-filter`, `table-column-actions`. Type checks do not catch it. Tasks 1 and 2 fix it and add a test.

## Global Constraints

Follow shadcn/ui:

- Triggers use `render`, with the label outside: `<PopoverTrigger render={<Button variant="outline" />}>Open</PopoverTrigger>`.
- A link that looks like a button is `<a className={buttonVariants({ size: "sm" })}>`, never a Button rendered as a link.
- Plain function components, named exports at the bottom of the file, `data-slot`, `cn`, semantic color tokens.
- Files in `src/components/ui` come from `shadcn add`. Re-apply our own edits on top; do not hand-write them.

Project rules:

- Niko Table source never uses `asChild`. Only exception: the `asChild` prop of `DataTableAsideTrigger`.
- Niko Table and blocks import primitives from `@/components/niko-table/primitives/<name>`.
- No barrel files. Update both changelogs. Built `public/r*` output is committed.
- UI SDK is labelled **experimental**.
- Work in a worktree from the latest `main`. No AI attribution in commits or PRs. Do not name private projects.

## Review Focus

- A user passes their own `trigger` with its own label: it shows that label, opens the menu, and is one button (Task 1).
- A button with both a tooltip and a popover: the click still opens the popover (Task 1).
- A Radix user on an older style (`new-york`, `default`): they get the Radix build, not Base UI code (Task 3).
- Picking a date west of UTC: Oct 20 stays Oct 20 (Tasks 3 and 6).
- Typing in a menu's search box on UI SDK: rows are filtered once, and choosing one works with Enter and click (Task 7).

---

### Task 1: Niko Table source uses `render`

The site still runs on Radix here. The primitives translate `render` to `asChild`, so everything keeps working.

**Files:**

- Modify: `src/components/niko-table/primitives/{popover,tooltip,dropdown-menu,context-menu,dialog,sheet}.tsx`
- Modify: every file under `src/components/niko-table` and `src/registry` that puts `asChild` on one of those primitives (`git grep -l asChild`)
- Modify: `src/components/niko-table/__tests__/dual-generation-compat.test.ts`, `src/registry/__tests__/blocks-smoke.test.tsx`
- Test: `src/components/niko-table/__tests__/primitives-render.test.tsx`

**Interfaces:**

- Produces: `PopoverTrigger`, `TooltipTrigger`, `DropdownMenuTrigger`, `ContextMenuTrigger`, `DialogTrigger`, `DialogClose` and `SheetClose` accept `render?: React.ReactElement` and no longer accept `asChild`.

- [ ] **Step 1: Write the failing tests**

```tsx
// primitives-render.test.tsx
it("renders the given element as the trigger", async () => {
  render(
    <Popover>
      <PopoverTrigger render={<Button />}>Open</PopoverTrigger>
      <PopoverContent>Body</PopoverContent>
    </Popover>,
  )
  expect(document.querySelector("button button")).toBeNull()
  await userEvent.click(screen.getByRole("button", { name: "Open" }))
  expect(screen.getByText("Body")).toBeTruthy()
})

it("keeps the label of an element that brings its own", () => {
  // <PopoverTrigger render={<Button>Columns</Button>} />
  expect(screen.getByRole("button", { name: "Columns" })).toBeTruthy()
})

it("opens a popover whose trigger also has a tooltip", async () => {
  // <TooltipTrigger render={<PopoverTrigger render={<Button />} />}>Open</TooltipTrigger>
  await userEvent.click(screen.getByRole("button", { name: "Open" }))
  expect(screen.getByText("Body")).toBeTruthy()
})
```

In `blocks-smoke.test.tsx`, after each block renders: `expect(document.querySelectorAll("button button")).toHaveLength(0)`.

In `dual-generation-compat.test.ts`: `it("never uses asChild")`. It ignores comments and `components/data-table-aside.tsx`, and expects `[]`.

- [ ] **Step 2: Run them.** `pnpm test`. Expected: FAIL, `render` is not supported and `asChild` is found.

- [ ] **Step 3: Make the six primitives accept `render`.** Same shape in each:

```tsx
function PopoverTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Trigger>, "asChild"> & {
  render?: React.ReactElement
}) {
  if (!render) return <Trigger {...props}>{children}</Trigger>
  return (
    <Trigger asChild {...props}>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </Trigger>
  )
}
```

- [ ] **Step 4: Convert every `asChild` on those primitives to `render`.** Where a component takes a custom `trigger`, use `render={React.isValidElement(trigger) ? trigger : <Button …>…</Button>}` and pass no children. `customer-sheet.tsx:158` becomes a link with `buttonVariants`, imported from the button primitive.

- [ ] **Step 5: Verify.** `pnpm test && pnpm exec eslint . && pnpm exec astro check`. Expected: all pass, 0 errors.

- [ ] **Step 6: Commit** with the spec and this plan: `refactor: triggers use render instead of asChild`

### Task 2: The site and the source run on Base UI

**Files:**

- Create: `registry-radix/niko-table/primitives/{popover,tooltip,dropdown-menu,context-menu,dialog,sheet}.tsx` (moved from Task 1, unchanged)
- Modify: the same six files in `src/components/niko-table/primitives/`, `components.json`, `src/components/ui/*`, `package.json`, `tsconfig.json`, `eslint.config.ts`
- Modify: site and example files that use `asChild` on `@/components/ui/*` directly (`src/components/{blocks,markdown,overrides}`, `src/registry/new-york/examples`)

**Interfaces:**

- Consumes: the `render` prop from Task 1.
- Produces: `registry-radix/`, excluded from this repo's typecheck and lint the same way `registry-aria/` is.

- [ ] **Step 1:** Move the six Task 1 files to `registry-radix/`. The `src` versions go back to plain re-exports of `@/components/ui/<name>`, like `popover.tsx` on `main`.
- [ ] **Step 2:** Set `"style": "base-vega"` in `components.json`. Run `npx shadcn@4.24.1 add --all --overwrite`. Review `git diff src/components/ui` and re-apply edits we had made. Keep `sortable.tsx` (from Dice UI).
- [ ] **Step 3:** Convert the remaining site and example files to `render`. Remove each `@radix-ui/*` package that `git grep` no longer finds. `sortable.tsx` still needs `@radix-ui/react-slot`.
- [ ] **Step 4: Verify.** `pnpm test && pnpm exec eslint . && pnpm exec astro check`. Expected: all pass. The nested-button checks from Task 1 now run on Base UI.
- [ ] **Step 5:** Run `pnpm dev`. Compare the home page and three example pages with niko-table.com in light and dark, at 390px and desktop. Expected: same layout, no sideways page scroll.
- [ ] **Step 6: Commit:** `feat!: Base UI is the default source`

### Task 3: Radix gets its own build

**Files:**

- Rename: `scripts/build-registry-aria.mjs` to `scripts/build-registry-variants.mjs`; `scripts/check-aria-styles.mjs` to `scripts/check-styles.mjs`; `src/registry/__tests__/registry-aria.test.ts` to `registry-variants.test.ts`
- Create: `scripts/fixtures/smoke/smoke.test.tsx`, `public/r-radix/` (built)
- Modify: `scripts/test-install-local.mjs`, `public/_redirects`, `package.json`, `.husky/pre-commit`, `.prettierignore`, `eslint.config.ts`, `.github/workflows/{ci,registry}.yml`

**Interfaces:**

- Produces: `VARIANTS` exported from `build-registry-variants.mjs`: `{ base: "radix" | "aria" | "ui-sdk", out: string, primitives: string, complete: boolean }[]`. `complete: true` (React Aria only) fails when a primitive has no swapped file. Otherwise the source file is used.
- Produces: `test-install-local.mjs --base radix|base|aria|ui-sdk`.

- [ ] **Step 1: Write the failing tests** in `registry-variants.test.ts`. Keep the existing checks, run per variant, and add:

```ts
it.each([
  ["new-york", "r-radix"],
  ["new-york-v4", "r-radix"],
  ["default", "r-radix"],
  ["radix-nova", "r-radix"],
  ["base-nova", "r"],
  ["aria-nova", "r-aria"],
])("%s installs from %s", (style, dir) => {
  expect(resolveRequest(rewrites, `/r/${style}/data-table.json`)).toBe(
    `/${dir}/data-table.json`,
  )
})
```

- [ ] **Step 2: Run them.** `pnpm test registry-variants`. Expected: FAIL, `new-york` resolves to `/r/`.
- [ ] **Step 3:** Build every entry in `VARIANTS` with the existing item logic. Add the Radix routes above the `/r/:style/:name` catch-all: `new-york`, `new-york-v4`, `default`, and all eight `radix-*` styles.
- [ ] **Step 4:** `check-styles.mjs` checks every published `radix` and `aria` preset in `config.json`, not only `aria`.
- [ ] **Step 5:** Add `smoke.test.tsx`. The install test copies it into the app and runs it with Vitest and `TZ=America/New_York`. It asserts:
  - the orders, team and tickets blocks render with no `button button` and no console error;
  - the View button shows the label "View";
  - with `selected={new Date(2026, 9, 16)}`, clicking 20 in the `Calendar` primitive calls `onSelect` with a date whose local day is October 20.
- [ ] **Step 6: Verify on real apps**, created outside the repo:

```bash
npx shadcn@4.24.1 init -b radix -t vite -n app-radix -p nova -y --no-monorepo
pnpm registry:build && node scripts/test-install-local.mjs --base radix --app <path>/app-radix
```

Repeat with `-b base` and `--base base`. Expected: both end in `PASSED` with 0 type errors.

- [ ] **Step 7: Commit:** `feat(registry): separate Radix build`

### Task 4: React Aria files accept `render`

**Files:**

- Modify: `registry-aria/niko-table/primitives/{popover,tooltip,dropdown-menu,context-menu,dialog,sheet,button}.tsx`, `registry-aria/README.md`

**Interfaces:**

- Consumes: the trigger props from Task 1 and the install test from Task 3.

- [ ] **Step 1:** Run the install test against an `-b aria` app. Expected: FAIL with type errors on `render`.
- [ ] **Step 2:** Replace `asChild` with `render` in the seven files. The pressable child is `render`, with `children` placed inside when given, as in Task 1. Keep the `Pressable` handling for plain elements.
- [ ] **Step 3:** Run it again. Expected: `PASSED`, 0 type errors.
- [ ] **Step 4:** Update the README's rules from `asChild` to `render`. **Commit:** `feat(aria): triggers use render`

### Task 5: Docs, changelogs and PR 1

**Files:**

- Modify: `src/content/docs/getting-started/{installation,manual-installation,introduction}.mdx`, `src/content/docs/index.mdx`, `src/content/docs/changelog.mdx`, `CHANGELOG.md`, `README.md`, `CLAUDE.md`, `ARCHITECTURE.md`, and the other `.mdx` files that show `asChild`

- [ ] **Step 1:** Base UI comes first everywhere, and code samples use `render`. `DataTableAsideTrigger` samples keep `asChild`.
- [ ] **Step 2:** In `installation.mdx`, fix two outdated lines: shadcn's directory entry picks the right version by itself, and the plain link (`/r/<name>.json`) now installs Base UI.
- [ ] **Step 3:** Add to `changelog.mdx` under `## December 2026`:
  - `### Changed`: "**Base UI is now the default.** This is a breaking change if you use Radix with the plain install link. Add the `registries` line from [Installation](/getting-started/installation/) before your next install or update. Tables already in your project keep working."
  - `### Fixed`: "**Menu buttons on Base UI.** The View, filter and date buttons are now one button instead of a button inside a button."
- [ ] **Step 4:** Check in a browser on the Base UI test app: filter menu, sort menu, View menu, date filter, right-click menu, grid editing, everything by keyboard, and 390px width. Fix what fails.
- [ ] **Step 5:** `pnpm build`. Expected: passes, and `git status --porcelain -- public` shows only files you are about to commit.
- [ ] **Step 6:** Commit, push, and open PR 1. Include before and after screenshots, and the four install results (UI SDK is expected to fail until PR 2; say so).

### Task 6: UI SDK build

**Files:**

- Create: `registry-ui-sdk/niko-table/primitives/{calendar,command,select,tooltip}.tsx`, `public/r-ui-sdk/` (built)
- Modify: `scripts/build-registry-variants.mjs`, `scripts/check-styles.mjs`, `public/_redirects`, the ignore lists and hooks from Task 3, `table-slider-filter.tsx`, `table-column-slider-filter.tsx`, `add-customer-sheet.tsx`

**Interfaces:**

- Consumes: `VARIANTS` and the install test from Task 3.
- Produces: the same exports and props as the files in `src/components/niko-table/primitives/`.

- [ ] **Step 1:** Add the route test `["ui-sdk-nova", "r-ui-sdk"]`. Run the install test against an `-b ui-sdk` app. Expected: both FAIL.
- [ ] **Step 2:** Number inputs pass text: `defaultValue={String(range[0])}`. This is valid on every base.
- [ ] **Step 3:** Write the four files. UI SDK's own docs are in `node_modules/@ui-sdk/react/docs/components/`.

| File       | What it converts                                                                                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calendar` | JS `Date` to and from `"yyyy-MM-dd"` text with `date-fns` `format` and `parseISO`, so the day never shifts. `selected` / `onSelect` map to `value` / `onValueChange`; a range maps to `[start, end]`. Set `deselectable`. |
| `command`  | `shouldFilter={false}` to `filter={false}`. `CommandInput` `value` / `onValueChange` to `query` / `onQueryChange` on `Command`, the way `registry-aria`'s `command.tsx` does it. `onSelect` receives the item's value.    |
| `select`   | `items` given as a record becomes a list of `{ value, label }`. `onValueChange` receives `string \| null`.                                                                                                                |
| `tooltip`  | UI SDK has no `TooltipProvider`. Ours carries `delay` to each `Tooltip` through context.                                                                                                                                  |

- [ ] **Step 4:** Add the eight `ui-sdk-*` routes, the `VARIANTS` entry and the style check.
- [ ] **Step 5: Verify.** Run the install test on all four bases. Expected: `PASSED`, 0 type errors on each.
- [ ] **Step 6: Commit:** `feat(registry): UI SDK build (experimental)`

### Task 7: Check UI SDK in browsers, then PR 2

**Files:**

- Modify: `installation.mdx`, `index.mdx`, `README.md`, `changelog.mdx`, `CHANGELOG.md`
- Create: `registry-ui-sdk/README.md` (same sections as `registry-aria/README.md`)

- [ ] **Step 1:** In the UI SDK test app, repeat the Task 5 browser checks in Chrome, and in WebKit through Playwright with touch turned on. Also check:
  - typing in the View menu's search shows the matching columns, and both Enter and click toggle one;
  - a menu opened from inside a dialog appears above the dialog;
  - closing a dialog does not flash it back for a moment.
- [ ] **Step 2:** Fix what can be fixed in `registry-ui-sdk/`. List the rest under "Known gaps" in `installation.mdx`. Include this one: a date range is only reported once both dates are picked.
- [ ] **Step 3:** Changelog, under `### New`: "**UI SDK support (experimental).** Niko Table now installs on shadcn's new `ui-sdk` base."
- [ ] **Step 4:** `pnpm build`, commit, push, and open PR 2 with screenshots. Say in the PR that a real iPhone and a screen reader were not tested, unless they were.
