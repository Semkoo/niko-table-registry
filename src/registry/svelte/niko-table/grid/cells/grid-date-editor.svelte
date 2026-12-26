<script lang="ts">
  /** The open calendar of `GridDateCell`. */
  import { tick, untrack } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { parseDate, type DateValue } from "@internationalized/date"
  import { Calendar } from "#lib/components/ui/calendar/index.js"
  import { Popover, PopoverContent } from "#lib/components/ui/popover/index.js"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import GridEditorTrigger from "./grid-editor-trigger.svelte"

  let {
    class: className,
    placeholder,
    isDateDisabled,
  }: {
    class?: ClassValue
    placeholder?: string
    isDateDisabled?: (date: DateValue) => boolean
  } = $props()

  const grid = useGridCell()

  /** Nothing for a text that is no date, such as `2026-02-31`. */
  function dateOf(raw: string) {
    try {
      return parseDate(raw.trim())
    } catch {
      return undefined
    }
  }
  const picked = untrack(() => dateOf(grid.cell.raw))

  let content = $state<HTMLElement | null>(null)

  function pick(date: DateValue | undefined) {
    const raw = date?.toString()
    // The same day again is no edit, and no undo step.
    if (raw && raw !== grid.cell.raw) {
      grid.commit({ raw, value: raw, status: "valid" })
    }
    grid.stopEditing()
  }
</script>

<Popover bind:open={() => true, open => open || grid.stopEditing()}>
  <GridEditorTrigger class={className}>
    {grid.cell.raw || placeholder}
  </GridEditorTrigger>
  <PopoverContent
    bind:ref={content}
    data-grid-cell-editor
    align="start"
    class="w-auto p-0"
    onOpenAutoFocus={async event => {
      // To the day, not to the first button. The arrow keys go on from there.
      event.preventDefault()
      // Bits UI draws the days a second time.
      await tick()
      content
        ?.querySelector<HTMLElement>('[data-bits-day][tabindex="0"]')
        ?.focus({ preventScroll: true })
    }}
  >
    <Calendar
      type="single"
      value={picked}
      placeholder={picked}
      {isDateDisabled}
      onValueChange={pick}
    />
  </PopoverContent>
</Popover>
