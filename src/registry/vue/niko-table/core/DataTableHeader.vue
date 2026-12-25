<script setup lang="ts">
import { computed, type HTMLAttributes } from "vue"
import { FlexRender } from "@tanstack/vue-table"
import { TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import DataTableColumnHeaderRoot from "../components/DataTableColumnHeaderRoot.vue"
import { useDataTable } from "../lib/use-data-table"
import DataTableColumnResizeHandle from "./DataTableColumnResizeHandle.vue"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** Keep the header in view while the rows scroll. */
    sticky?: boolean
  }>(),
  { sticky: true },
)

const { table, layout } = useDataTable()

const headerGroups = computed(() => table.getHeaderGroups())

// With group headers on top, the widths come from the row of real columns.
const leafHeaders = computed(() =>
  headerGroups.value.length > 1
    ? (headerGroups.value.at(-1)?.headers ?? [])
    : [],
)

// A group header has no box of its own: it is as wide as the columns under it,
// and never sticks, for some of them may be pinned and some not.
const boxOf = (id: string) => layout.value.columns.get(id)
</script>

<template>
  <template v-if="headerGroups.length > 0">
    <colgroup v-if="leafHeaders.length > 0">
      <col
        v-for="header in leafHeaders"
        :key="header.id"
        :style="{ width: boxOf(header.column.id)?.width }"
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
          :style="boxOf(header.column.id)?.headerStyle"
          :class="layout.isResizable ? 'relative overflow-hidden' : undefined"
        >
          <template v-if="!header.isPlaceholder">
            <DataTableColumnHeaderRoot :column="header.column">
              <span
                v-if="
                  layout.isResizable &&
                  typeof header.column.columnDef.header === 'string'
                "
                class="inline-block max-w-full truncate"
                >{{ header.column.columnDef.header }}</span
              >
              <FlexRender v-else :header="header" />
            </DataTableColumnHeaderRoot>
            <DataTableColumnResizeHandle
              v-if="layout.isResizable && header.column.getCanResize()"
              :header="header"
              :is-flex="boxOf(header.column.id)?.isFlex"
            />
          </template>
        </TableHead>
      </TableRow>
    </TableHeader>
  </template>
</template>
