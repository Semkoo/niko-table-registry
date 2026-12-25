<script lang="ts">
  /** The open calendar of `GridDateCell`. */
  import { untrack } from "svelte"
  import { parseDate, type DateValue } from "@internationalized/date"
  import { Calendar } from "#lib/components/ui/calendar/index.js"
  import { Popover, PopoverContent } from "#lib/components/ui/popover/index.js"
  import { useGridCell } from "../lib/use-grid-cell.js"
  import GridEditorTrigger from "./GridEditorTrigger.svelte"

  let {
    placeholder,
    isDateDisabled,
  }: {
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
  <GridEditorTrigger>{grid.cell.raw || placeholder}</GridEditorTrigger>
  <PopoverContent data-grid-cell-editor align="start" class="w-auto p-0">
    <Calendar
      type="single"
      value={picked}
      placeholder={picked}
      {isDateDisabled}
      initialFocus
      onValueChange={pick}
    />
  </PopoverContent>
</Popover>
