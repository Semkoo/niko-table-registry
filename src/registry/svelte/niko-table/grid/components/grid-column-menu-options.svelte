<script lang="ts">
  /**
   * Rename, change, insert, move and delete a column. Put it in
   * `DataTableColumnActions`, inside `DataGridColumns`.
   */
  import type { ClassValue } from "svelte/elements"
  import ArrowLeft from "@lucide/svelte/icons/arrow-left"
  import ArrowLeftToLine from "@lucide/svelte/icons/arrow-left-to-line"
  import ArrowRight from "@lucide/svelte/icons/arrow-right"
  import ArrowRightToLine from "@lucide/svelte/icons/arrow-right-to-line"
  import Pencil from "@lucide/svelte/icons/pencil"
  import Shapes from "@lucide/svelte/icons/shapes"
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { useColumnHeader } from "../../hooks/use-column-header.svelte.js"
  import { useDataGridColumns } from "../hooks/use-data-grid-columns.js"

  let {
    class: className,
    withSeparator = true,
  }: { class?: ClassValue; withSeparator?: boolean } = $props()

  const header = useColumnHeader()
  const context = useDataGridColumns()
  const { columns } = context

  const id = $derived(header.column.id)
  const index = $derived(columns.columnIds.indexOf(id))
</script>

{#if withSeparator}<DropdownMenuSeparator />{/if}
<DropdownMenuGroup class={className}>
  <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
    Column
  </DropdownMenuLabel>
  <DropdownMenuItem onSelect={() => (context.renameTarget = id)}>
    <Pencil class="mr-2 size-4 text-muted-foreground/70" />
    Rename
  </DropdownMenuItem>
  {#if context.columnTypes.length}
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Shapes class="mr-2 size-4 text-muted-foreground/70" />
        Column type
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuRadioGroup
          bind:value={
            () => columns.columns[index]?.type ?? "",
            type => context.changeColumnType(id, type)
          }
        >
          {#each context.columnTypes as option (option.value)}
            <DropdownMenuRadioItem value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          {/each}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  {/if}
  <DropdownMenuItem onSelect={() => columns.addColumn({}, index)}>
    <ArrowLeftToLine class="mr-2 size-4 text-muted-foreground/70" />
    Insert column left
  </DropdownMenuItem>
  <DropdownMenuItem onSelect={() => columns.addColumn({}, index + 1)}>
    <ArrowRightToLine class="mr-2 size-4 text-muted-foreground/70" />
    Insert column right
  </DropdownMenuItem>
  <DropdownMenuItem
    disabled={index <= 0}
    onSelect={() => columns.moveColumn(id, -1)}
  >
    <ArrowLeft class="mr-2 size-4 text-muted-foreground/70" />
    Move left
  </DropdownMenuItem>
  <DropdownMenuItem
    disabled={index === columns.columns.length - 1}
    onSelect={() => columns.moveColumn(id, 1)}
  >
    <ArrowRight class="mr-2 size-4 text-muted-foreground/70" />
    Move right
  </DropdownMenuItem>
  <DropdownMenuItem
    variant="destructive"
    disabled={columns.columns.length <= 1}
    onSelect={() => columns.removeColumn(id)}
  >
    <Trash2 class="mr-2 size-4" />
    Delete column
  </DropdownMenuItem>
</DropdownMenuGroup>
