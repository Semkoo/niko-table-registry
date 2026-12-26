<script lang="ts" generics="TData extends RowData">
  /** One sort in the sort menu: its column, its direction and a remove button. */
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down"
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import type { ColumnSort, RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { SORT_LABELS } from "../config/data-table.js"
  import { columnTitle } from "../lib/column-title.js"
  import { FILTER_VARIANTS } from "../lib/constants.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import type { DataTableColumn, DataTableInstance } from "../types.js"
  import TableDndListHandle from "./table-dnd-list-handle.svelte"
  import TableFieldList from "./table-field-list.svelte"

  let {
    table,
    sort,
    columns,
    onChange,
    onRemove,
  }: {
    table: DataTableInstance<TData>
    sort: ColumnSort
    /** The columns this sort can move to. */
    columns: DataTableColumn<TData>[]
    onChange: (sort: ColumnSort) => void
    onRemove: () => void
  } = $props()

  const column = $derived(table.getColumn(sort.id))
  const title = $derived(columnTitle(column, sort.id))
  const labels = $derived(
    SORT_LABELS[column?.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT],
  )
</script>

<Popover>
  <PopoverTrigger onmousedown={focusTrigger}>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        data-slot="sort-field"
        title="Select field to sort"
        variant="outline"
        size="sm"
        class="w-44 min-w-0 shrink justify-between rounded font-normal"
      >
        <span class="truncate">{title}</span>
        <ChevronsUpDown class="opacity-50" />
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="start" class="w-44 p-0">
    <TableFieldList
      {columns}
      onSelect={({ id }) => onChange({ ...sort, id })}
    />
  </PopoverContent>
</Popover>
<Select
  type="single"
  bind:value={
    () => (sort.desc ? "desc" : "asc"),
    value => onChange({ ...sort, desc: value === "desc" })
  }
>
  <SelectTrigger
    aria-label={`${title} direction`}
    size="sm"
    class="w-24 shrink-0 rounded"
    onmousedown={focusTrigger}
  >
    <span class="truncate">{sort.desc ? labels.desc : labels.asc}</span>
  </SelectTrigger>
  <SelectContent aria-label={`${title} direction`}>
    <SelectItem value="asc" label={labels.asc} />
    <SelectItem value="desc" label={labels.desc} />
  </SelectContent>
</Select>
<Button
  type="button"
  aria-label={`Remove ${title} sort`}
  variant="outline"
  size="icon"
  class="size-8 shrink-0 rounded"
  onclick={onRemove}
>
  <Trash2 />
</Button>
<TableDndListHandle aria-label={`Reorder ${title} sort`} />
