# Docs base switch

Approved by the owner on 2026-12-05.

## Why

shadcn's docs let a reader pick Base UI, React Aria or Radix UI above each component. Niko Table supports four bases (Base UI, Radix UI, React Aria, UI SDK), but its docs show one Base UI preview and leave the reader to work out which install line and which code fit their project.

## What the reader sees

- A `Base UI | Radix UI | React Aria | UI SDK` switch above every example preview (the `CodePreview` used on 35 pages), in the same tab style as shadcn's docs. Base UI comes first; UI SDK is marked experimental.
- The pick is remembered across pages and visits (localStorage), and every switch on the page moves together. The Installation page's CLI tab follows the same pick: it shows the `registries` line and the `shadcn add` command for that base.
- The Code tab shows the example's code with a line saying it is the same on every base. That line is true because the examples are made base-neutral (below).
- The live preview runs Base UI for every pick. A short line under it says so: the table looks and works the same on every base.

## Base-neutral examples

About 15 of the 63 examples use Base UI-only code: `render` on shadcn triggers, Base UI `Checkbox indeterminate`, and `data-panel-open` styling. Copied into a Radix project, they break.

- Triggers use Niko Table's own primitives (`@/components/niko-table/primitives/*`). These accept `render` on every base, because each base's build swaps them. The examples do not use the shadcn component directly.
- Checkbox keeps `indeterminate` through Niko Table's checkbox primitive, which every base's build maps to its own spelling (Radix and UI SDK `checked="indeterminate"`, React Aria `isIndeterminate`). `data-table-core` ships it.
- Collapsible chevrons rotate on `aria-expanded`, which every base sets on the trigger.
- shadcn `tabs` is not used in examples (React Aria's Tabs take different props).
- A test fails if an example or a docs code block imports a shadcn trigger or `tabs`, passes `indeterminate` to anything but Niko Table's checkbox, styles a single-base attribute, or imports a primitive no install step on its page ships.

## Approaches considered

1. **Switch the code and install command; the preview stays Base UI (picked).** Small, and the site stays fast. The table looks the same on every base, so four live previews would add little.
2. **Real per-base apps in iframes.** This is visible proof that each base runs, but it costs four extra builds of every example and a slower site.
3. **All bases bundled inside the site.** The four libraries clash in one page (CSS layers, top layer), and generated copies of every example would have to be maintained.

## Not now

- Live per-base previews (approach 2). It can come later if wanted.
- Per-base copies of example code. These are not needed once the examples are neutral.
