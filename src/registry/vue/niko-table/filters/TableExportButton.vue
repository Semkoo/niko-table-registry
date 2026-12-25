<script setup lang="ts" generic="TData extends RowData">
/** Downloads the table as a CSV file. Its text goes in the slot. */
import type { HTMLAttributes } from "vue"
import { Download } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  exportTableToCSV,
  type TableExportButtonProps,
} from "../lib/export-csv"
import type { DataTableInstance } from "../types"

const props = withDefaults(
  defineProps<
    TableExportButtonProps & {
      class?: HTMLAttributes["class"]
      table: DataTableInstance<TData>
    }
  >(),
  {
    filename: undefined,
    excludeColumns: undefined,
    variant: "outline",
    size: "sm",
    showIcon: true,
  },
)
</script>

<template>
  <Button
    type="button"
    :variant="variant"
    :size="size"
    :class="props.class"
    @click="exportTableToCSV(table, props)"
  >
    <Download v-if="showIcon" class="mr-2 h-4 w-4" aria-hidden="true" />
    <slot>Export CSV</slot>
  </Button>
</template>
