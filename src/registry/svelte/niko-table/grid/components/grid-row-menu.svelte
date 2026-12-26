<script lang="ts">
  /**
   * The right-click menu of a grid, for all selected cells. Put it in
   * `DataTableRowContextMenuSlot`. Copy, Cut and Paste need `DataGridClipboard`.
   */
  import ArrowDownToLine from "@lucide/svelte/icons/arrow-down-to-line"
  import ArrowUpToLine from "@lucide/svelte/icons/arrow-up-to-line"
  import ClipboardPaste from "@lucide/svelte/icons/clipboard-paste"
  import Copy from "@lucide/svelte/icons/copy"
  import Eraser from "@lucide/svelte/icons/eraser"
  import Scissors from "@lucide/svelte/icons/scissors"
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import RowMenuItem from "../../components/row-menu-item.svelte"
  import RowMenuSeparator from "../../components/row-menu-separator.svelte"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"

  const context = useDataGridContext()
  const clipboard = $derived(context.features.clipboard)
  const disabled = $derived(!context.hasSelection)
</script>

{#if clipboard}
  <RowMenuItem {disabled} onSelect={() => clipboard.copySelection()}>
    <Copy />
    Copy
  </RowMenuItem>
  <RowMenuItem {disabled} onSelect={() => clipboard.cutSelection()}>
    <Scissors />
    Cut
  </RowMenuItem>
  {#if clipboard.canPaste}
    <RowMenuItem {disabled} onSelect={() => clipboard.pasteFromClipboard()}>
      <ClipboardPaste />
      Paste
    </RowMenuItem>
  {/if}
  <RowMenuSeparator />
{/if}
<RowMenuItem {disabled} onSelect={() => context.insertRowsAbove()}>
  <ArrowUpToLine />
  Insert rows above
</RowMenuItem>
<RowMenuItem {disabled} onSelect={() => context.insertRowsBelow()}>
  <ArrowDownToLine />
  Insert rows below
</RowMenuItem>
<RowMenuSeparator />
<RowMenuItem {disabled} onSelect={() => context.clearSelection()}>
  <Eraser />
  Clear contents
</RowMenuItem>
<RowMenuItem
  variant="destructive"
  {disabled}
  onSelect={() => context.deleteSelectedRows()}
>
  <Trash2 />
  Delete rows
</RowMenuItem>
