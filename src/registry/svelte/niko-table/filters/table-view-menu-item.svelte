<script lang="ts" generics="TData extends RowData">
  /** A column in the view menu, with a check when it shows. */
  import Check from "@lucide/svelte/icons/check"
  import type { RowData } from "@tanstack/svelte-table"
  import { CommandItem } from "#lib/components/ui/command/index.js"
  import { cn } from "#lib/utils.js"
  import { columnTitle } from "../lib/column-title.js"
  import type { DataTableColumn } from "../types.js"

  let {
    column,
    isLocked,
    onToggle,
  }: {
    column: DataTableColumn<TData>
    isLocked: boolean
    onToggle: () => void
  } = $props()
</script>

<CommandItem value={column.id} disabled={isLocked} onSelect={onToggle}>
  {#snippet child({ props })}
    <!-- Bits UI says `aria-selected` for the highlighted one: here, it is on. -->
    <div {...props} aria-selected={column.getIsVisible()}>
      <span class={cn("truncate", isLocked && "text-muted-foreground")}>
        {columnTitle(column, column.id)}
      </span>
      <Check
        class={cn(
          "ml-auto size-4 shrink-0",
          isLocked
            ? "opacity-50"
            : column.getIsVisible()
              ? "opacity-100"
              : "opacity-0",
        )}
      />
    </div>
  {/snippet}
</CommandItem>
