<script lang="ts">
  /** The input of `GridTextCell` and `GridNumberCell`, there while one edits. */
  import { onMount, untrack } from "svelte"
  import type { ClassValue, HTMLInputAttributes } from "svelte/elements"
  import { Input } from "#lib/components/ui/input/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"
  import { useGridCell, type ResolveCell } from "../hooks/use-grid-cell.js"
  import { cellTriggerClass } from "./cell-styles.js"

  let {
    class: className,
    resolveCell,
    placeholder,
    align,
    inputmode,
  }: {
    class?: ClassValue
    resolveCell: ResolveCell
    placeholder?: string
    align?: "left" | "right"
    inputmode?: HTMLInputAttributes["inputmode"]
  } = $props()

  const grid = useGridCell()
  const context = useDataGridContext()

  // What it starts with. A value that arrives meanwhile leaves the text alone.
  const before = untrack(() => grid.cell.raw)
  let text = $state(untrack(() => grid.editSeed) ?? before)
  let isDone = false

  const resolved = () => resolveCell(grid.columnId, text)

  // As it is on screen: the page can have set other rows since.
  let row = untrack(() => grid.row)
  $effect.pre(() => void (row = grid.row))
  const isCurrent = () => context.grid.rows.some(now => now === row)

  /** Whether Svelte is removing something: it allows no new effect then. */
  function isRemoving() {
    try {
      $effect.root(() => {
        $effect(() => {})
      })()
      return false
    } catch {
      return true
    }
  }

  /** Saves once. An unchanged text is no edit, and no undo step. */
  function save() {
    if (isDone) return
    isDone = true
    if (text !== before) grid.commit(resolved())
    grid.stopEditing()
  }

  /**
   * Saves after what is going on now. While Svelte removes something, state
   * still reads as it was: a save then would put the old rows back. A `blur`
   * can come from that: Chromium sends one for an input that is being removed,
   * and a component that goes can move the focus.
   */
  function saveLater() {
    if (isDone) return
    isDone = true
    const { rowId, columnId } = grid
    const next = text === before ? undefined : resolved()
    const { root, grid: state } = context
    queueMicrotask(() => {
      // Gone with its grid: the rows may be those of another record by now.
      if (next && (root?.isConnected || isCurrent()))
        state.setCell(rowId, columnId, next)
      const open = state.editingCell
      if (open?.rowId === rowId && open.columnId === columnId) {
        state.stopEditing()
      }
    })
  }

  let input = $state<HTMLInputElement | null>(null)
  onMount(() => {
    input?.focus({ preventScroll: true })
    // Code that takes the focus away can count on the text right after.
    if (input) {
      input.blur = function () {
        if (!isRemoving() && isCurrent()) save()
        HTMLElement.prototype.blur.call(this)
      }
    }
    // Closed from outside: another cell became active, or the row scrolled away.
    return saveLater
  })

  function handleKeydown(event: KeyboardEvent) {
    // The keys that confirm Japanese or Chinese text are not ours. Safari sends
    // that Enter after the composition ends, as keyCode 229.
    if (event.isComposing || event.keyCode === 229) return
    switch (event.key) {
      case "Enter":
        if (event.metaKey || event.ctrlKey) {
          isDone = true
          grid.fillSelection(resolved())
          grid.stopEditing()
        } else {
          save()
          grid.moveFocus(1, 0)
        }
        break
      case "Tab":
        save()
        grid.tabNext(event.shiftKey)
        break
      case "Escape":
        isDone = true
        grid.stopEditing()
        break
      default:
        return
    }
    event.preventDefault()
  }
</script>

<Input
  bind:ref={input}
  bind:value={text}
  type="text"
  {inputmode}
  {placeholder}
  aria-label={placeholder}
  aria-invalid={grid.cell.status === "invalid"}
  aria-required={grid.required || undefined}
  class={cn(
    cellTriggerClass({
      status: grid.cell.status,
      isFocused: true,
      isSelected: grid.isSelected,
      isEmpty: false,
    }),
    align === "right" && "text-right",
    className,
  )}
  onblur={saveLater}
  onkeydown={handleKeydown}
/>
