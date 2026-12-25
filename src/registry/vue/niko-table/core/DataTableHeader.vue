<script setup lang="ts">
import { computed, type HTMLAttributes } from "vue"
import { FlexRender } from "@tanstack/vue-table"
import { TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import DataTableColumnHeaderRoot from "../components/DataTableColumnHeaderRoot.vue"
import { useDataTable } from "../composables/use-data-table"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** Keep the header in view while the rows scroll. */
    sticky?: boolean
  }>(),
  { sticky: true },
)

const { table } = useDataTable()

const headerGroups = computed(() => table.getHeaderGroups())

// With group headers on top, the widths come from the row of real columns.
const leafHeaders = computed(() =>
  headerGroups.value.length > 1
    ? (headerGroups.value.at(-1)?.headers ?? [])
    : [],
)

const widthOf = (size: number | undefined) =>
  size ? { width: `${size}px` } : undefined
</script>

<template>
  <template v-if="headerGroups.length > 0">
    <colgroup v-if="leafHeaders.length > 0">
      <col
        v-for="header in leafHeaders"
        :key="header.id"
        :style="widthOf(header.column.columnDef.size)"
      />
    </colgroup>
    <TableHeader
      :class="
        cn(
          props.sticky &&
            'sticky top-0 z-30 bg-background after:absolute after:right-0 after:bottom-0 after:left-0 after:h-px after:bg-border',
          props.class,
        )
      "
    >
      <TableRow v-for="group in headerGroups" :key="group.id">
        <TableHead
          v-for="header in group.headers"
          :key="header.id"
          :colspan="header.colSpan > 1 ? header.colSpan : undefined"
          :data-col-id="header.column.id"
          :style="
            header.subHeaders.length
              ? undefined
              : widthOf(header.column.columnDef.size)
          "
        >
          <DataTableColumnHeaderRoot
            v-if="!header.isPlaceholder"
            :column="header.column"
          >
            <FlexRender :header="header" />
          </DataTableColumnHeaderRoot>
        </TableHead>
      </TableRow>
    </TableHeader>
  </template>
</template>
