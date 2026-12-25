<script setup lang="ts">
/**
 * The right-click menu of a grid, for all selected cells. Put it in
 * `DataTableRowContextMenuSlot`. Copy, Cut and Paste need `DataGridClipboard`.
 */
import {
  ArrowDownToLine,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  Eraser,
  Scissors,
  Trash2,
} from "@lucide/vue"
import RowMenuItem from "../../components/RowMenuItem.vue"
import RowMenuSeparator from "../../components/RowMenuSeparator.vue"
import { useDataGridContext } from "../lib/use-data-grid-context"

const {
  features,
  hasSelection,
  clearSelection,
  deleteSelectedRows,
  insertRowsAbove,
  insertRowsBelow,
} = useDataGridContext()
</script>

<template>
  <template v-if="features.clipboard">
    <RowMenuItem
      :disabled="!hasSelection"
      @select="features.clipboard.copySelection()"
    >
      <Copy />
      Copy
    </RowMenuItem>
    <RowMenuItem
      :disabled="!hasSelection"
      @select="features.clipboard.cutSelection()"
    >
      <Scissors />
      Cut
    </RowMenuItem>
    <RowMenuItem
      v-if="features.clipboard.canPaste.value"
      :disabled="!hasSelection"
      @select="features.clipboard.pasteFromClipboard()"
    >
      <ClipboardPaste />
      Paste
    </RowMenuItem>
    <RowMenuSeparator />
  </template>
  <RowMenuItem :disabled="!hasSelection" @select="insertRowsAbove()">
    <ArrowUpToLine />
    Insert rows above
  </RowMenuItem>
  <RowMenuItem :disabled="!hasSelection" @select="insertRowsBelow()">
    <ArrowDownToLine />
    Insert rows below
  </RowMenuItem>
  <RowMenuSeparator />
  <RowMenuItem :disabled="!hasSelection" @select="clearSelection()">
    <Eraser />
    Clear contents
  </RowMenuItem>
  <RowMenuItem
    variant="destructive"
    :disabled="!hasSelection"
    @select="deleteSelectedRows()"
  >
    <Trash2 />
    Delete rows
  </RowMenuItem>
</template>
