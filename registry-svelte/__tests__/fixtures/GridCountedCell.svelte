<script lang="ts">
  /** A text cell that says when it reads something new. */
  import { untrack, type ComponentProps } from "svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import { useGridCell } from "#lib/components/niko-table/grid/hooks/use-grid-cell.js"

  let {
    onRead,
    ...props
  }: ComponentProps<typeof GridTextCell> & { onRead: (key: string) => void } =
    $props()

  const grid = useGridCell()
  $effect(() => {
    // What a cell of one's own reads.
    void [grid.isFocused, grid.isSelected, grid.isEditing, grid.cell]
    untrack(() => onRead(`${grid.rowId}:${grid.columnId}`))
  })
</script>

<GridTextCell {...props} />
