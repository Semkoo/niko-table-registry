# Keyboard sorting with @dnd-kit/svelte 0.5.4

For Task 8 (row and column drag) and Task 5 (`dnd-list`). Checked with Svelte 5.63.0, SvelteKit 3, Vite 8 and `@dnd-kit/{svelte,dom,abstract}` 0.5.4.

**In short:** it is a bug in `@dnd-kit/dom`, and not only in `vite dev`. A production build breaks the same way when a row is a dynamic component or has an `{#if}` around or after it, which is how our body draws rows. One small helper fixes it. Column heads also need `transition: null`. Users set up nothing.

## Cause

1. dnd-kit shows the dragged element as a popover and puts a placeholder right after it. When the element takes another place, the page moves it with `before()`. A browser closes a popover that leaves the page, and moving counts as leaving.
2. dnd-kit watches for that (`createDocumentMutationObserver` in `@dnd-kit/dom`), but opens the popover again only if the placeholder is no longer right after the element.
3. Svelte moves everything between an item's first and last node.
   - Item is one `<tr>` and nothing else: only the `<tr>` moves, the placeholder is left behind, dnd-kit repairs both. Works.
   - Item ends in a comment node: `<tr>`, placeholder and comment move together. The placeholder is still in place, so dnd-kit does nothing. The popover stays closed.
4. A closed popover is `display: none`, so its box is 0 by 0 at the top left. The next arrow key looks for a neighbour from there and moves the row back. By mouse the order comes out right, but the dragged row is invisible after its first move.

Why it looked like a dev problem: Svelte leaves the comment out for a lone, static component in an `{#each}`, but not when hot reload is on (`is_standalone` in `svelte/src/compiler/phases/3-transform/utils.js` tests `!state.options.hmr` and `!first.metadata.dynamic`).

### A second fault, for column heads

A head drags its content (`<div>`), while the `<th>` is the drop target, as in Vue. dnd-kit then runs its "slide to the new place" animation on the dragged content itself (`Sortable.animate()`), because it swaps in the placeholder only when the drop target is the dragged element or inside it. The position it measures lacks the distance moved, and the next key goes wrong, with the popover open. `transition: null` turns that animation off.

## What Task 8 must use

`src/registry/svelte/niko-table/lib/keep-raised.svelte.ts`, shipped by every item that calls `createSortable` (`data-table-dnd-list`, `data-table-row-dnd`, `data-table-column-dnd`):

```ts
import type { Sortable } from "@dnd-kit/dom/sortable"

/**
 * Keeps the dragged element in view. dnd-kit shows it as a popover, and the
 * browser closes a popover that moves in the page, as this one does each time it
 * takes another place. Closed, it has no size, and the next arrow key goes wrong.
 */
export function keepRaised(sortable: Sortable, index: () => number) {
  $effect(() => {
    index()
    // Not `element`: during a drag that is the placeholder.
    const { source } = sortable
    if (
      source instanceof HTMLElement &&
      source.hasAttribute("popover") &&
      !source.matches(":popover-open")
    ) {
      source.showPopover()
    }
  })
}
```

A row (and an item of `dnd-list`, without the collision detector):

```svelte
<script lang="ts">
  import { SortableKeyboardPlugin } from "@dnd-kit/dom/sortable"
  import { createSortable } from "@dnd-kit/svelte/sortable"

  const sortable = createSortable({
    get id() { return id },
    get index() { return index },
    collisionDetector: pastTheMiddle("y"),
    plugins: [SortableKeyboardPlugin],
  })
  keepRaised(sortable.sortable, () => index)
</script>

<tr {@attach sortable.attach}>…<button {@attach sortable.attachHandle}>…</button></tr>
```

A column head:

```svelte
<script lang="ts">
  const sortable = createSortable({
    get id() { return id },
    get index() { return index },
    collisionDetector: pastTheMiddle("x"),
    plugins: [SortableKeyboardPlugin],
    // dnd-kit would run it on the dragged content too, and lose its place.
    transition: null,
  })
  keepRaised(sortable.sortable, () => index)
</script>

<th {@attach sortable.attachTarget} {@attach sortable.attachHandle}>
  <div {@attach sortable.attach}>…</div>
</th>
```

- `index` is the place in the order shown **during** the drag. The provider keeps `dragged = { id, index }`, sets it in `onDragOver` and draws the rows in that order, as `withDragged` does in Vue. `dnd-list` must do this too: Vue's list lets dnd-kit move the elements itself, and `@dnd-kit/svelte` turns that off because it breaks `{#each}`.
- `pastTheMiddle` is `lib/dnd-collision.ts` from Vue, unchanged.
- Items import from `@dnd-kit/dom` and `@dnd-kit/abstract`, so list both as dependencies next to `@dnd-kit/svelte`.
- Limit: it runs when the dragged item's `index` changes. If Svelte moved the element without that, the popover would stay closed until the next move. No case of this turned up.
- Test the drag in a page where the row is a dynamic component. A plain `{#each}` with a static row passes in production without the fix.

## Evidence

The check: pick up row `a`, press the arrow twice, drop. 18 times: 6 each with 0, 50 and 300 ms between keys. Right means: the order and the page both read `bcad`, the popover is open after each key (50 and 300 ms runs), focus is back on the handle, no placeholder is left.

Chromium, right out of 18:

| Page                                                  | Fix                                        | `vite dev` | production |
| ----------------------------------------------------- | ------------------------------------------ | ---------- | ---------- |
| `/dnd`, static row                                    | none                                       | 0          | 18         |
| `/dnd`, static row                                    | none, `hmr: false` in the compiler options | 18         | not run    |
| `/dnd`, static row                                    | `keepRaised`                               | 18         | 18         |
| dynamic row; `{#if}` around the row; `{#if}` after it | none                                       | not run    | 0; 0; 0    |
| dynamic row with `{#if}` after it                     | none                                       | 0          | 0          |
| dynamic row with `{#if}` after it                     | `keepRaised`                               | 18         | 18         |
| `<div>` list                                          | `keepRaised`                               | 18         | 18         |
| column heads                                          | `transition: null` only                    | 0          | 0          |
| column heads                                          | `keepRaised` only                          | 0          | 0          |
| column heads                                          | both                                       | 18         | 18         |

- Firefox and WebKit (Playwright), rows and column heads with the fix: 18 of 18 in dev and in production.
- Longer moves with the fix (up, to both ends, back and forth, Escape, one drag after another): 12 of 12 for rows and heads in dev and production in all three browsers, and for the list in Chromium.
- Mouse drag with the fix: right order, dragged element visible, same places. Without the fix the dragged row was hidden.

Tried and dropped: opening the popover on `sortable.element`. For a row that is the placeholder during a drag, so nothing happens.

Not checked: the real Niko Table bodies (they do not exist yet), virtualized and pinned ones, a list inside a popover, touch, a screen reader. Vue has the same shape for column heads (the placeholder is inside the `<th>`), so it may hide a head after a move; nobody has looked.

## Report for dnd-kit, not filed

> **Dragged element's popover stays closed when the placeholder moves with it**
>
> `@dnd-kit/dom` 0.5.4, `createDocumentMutationObserver` (Feedback plugin).
>
> When a framework moves the dragged element in the DOM, the browser closes its popover. The observer calls `showPopover` again only if the placeholder is no longer the element's next sibling. If the framework moves both together, the popover stays closed: the element is `display: none`, its shape is measured as 0 by 0, and the next arrow key of a keyboard drag goes to the wrong target.
>
> Svelte 5 does this for every `{#each}` item that ends in an anchor comment: all components in dev (HMR), and dynamic components or items with an `{#if}` in production.
>
> To reproduce: a sortable list with `@dnd-kit/svelte`, `{#each items as id, index (id)}<Item {id} {index} />{/each}`, order set in `onDragOver`. Run `vite dev`, focus a handle, press Space, ArrowDown, ArrowDown. The item is back where it started.
>
> Fix: whenever an added node contains the element, call `showPopover`, and move the placeholder only if it is out of place:
>
> ```diff
> -if (node.contains(element) && (!placeholder || element.nextElementSibling !== placeholder)) {
> -  if (placeholder) {
> +if (node.contains(element)) {
> +  if (placeholder && element.nextElementSibling !== placeholder) {
>      element.insertAdjacentElement("afterend", placeholder);
>    }
>    showPopover(feedbackElement);
>    return;
>  }
> ```
>
> Separately: with a sortable whose `target` is outside its `element`, `Sortable.animate()` animates the drag source itself, and the drag shape loses its translate. `transition: null` avoids it.

With that patch in `node_modules` and `keepRaised` off, rows, heads and `/dnd` were right 18 of 18 in dev and production (heads still with `transition: null`).
