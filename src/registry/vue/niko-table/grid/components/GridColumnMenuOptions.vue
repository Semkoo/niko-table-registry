<script setup lang="ts">
/**
 * Rename, change, insert, move and delete a column. Put it in
 * `DataTableColumnActions`, inside `DataGridColumns`.
 */
import { computed } from "vue"
import {
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  Pencil,
  Shapes,
  Trash2,
} from "@lucide/vue"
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
} from "@/components/ui/dropdown-menu"
import { useColumnHeader } from "../../lib/use-column-header"
import { useDataGridColumns } from "../lib/use-data-grid-columns"

withDefaults(defineProps<{ withSeparator?: boolean }>(), {
  withSeparator: true,
})

const header = useColumnHeader()
const { columns, columnTypes, renameTarget, changeColumnType } =
  useDataGridColumns()

const id = computed(() => header.column.id)
const index = computed(() => columns.columnIds.indexOf(id.value))
const type = computed({
  get: () => columns.columns[index.value]?.type,
  set: next => {
    if (next) changeColumnType(id.value, next)
  },
})
</script>

<template>
  <DropdownMenuSeparator v-if="withSeparator" />
  <DropdownMenuGroup>
    <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
      Column
    </DropdownMenuLabel>
    <DropdownMenuItem @click="renameTarget = id">
      <Pencil class="mr-2 size-4 text-muted-foreground/70" />
      Rename
    </DropdownMenuItem>
    <DropdownMenuSub v-if="columnTypes.length">
      <DropdownMenuSubTrigger>
        <Shapes class="mr-2 size-4 text-muted-foreground/70" />
        Column type
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuRadioGroup v-model="type">
          <DropdownMenuRadioItem
            v-for="option in columnTypes"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
    <DropdownMenuItem @click="columns.addColumn({}, index)">
      <ArrowLeftToLine class="mr-2 size-4 text-muted-foreground/70" />
      Insert column left
    </DropdownMenuItem>
    <DropdownMenuItem @click="columns.addColumn({}, index + 1)">
      <ArrowRightToLine class="mr-2 size-4 text-muted-foreground/70" />
      Insert column right
    </DropdownMenuItem>
    <DropdownMenuItem
      :disabled="index <= 0"
      @click="columns.moveColumn(id, -1)"
    >
      <ArrowLeft class="mr-2 size-4 text-muted-foreground/70" />
      Move left
    </DropdownMenuItem>
    <DropdownMenuItem
      :disabled="index === columns.columns.length - 1"
      @click="columns.moveColumn(id, 1)"
    >
      <ArrowRight class="mr-2 size-4 text-muted-foreground/70" />
      Move right
    </DropdownMenuItem>
    <DropdownMenuItem
      variant="destructive"
      :disabled="columns.columns.length <= 1"
      @click="columns.removeColumn(id)"
    >
      <Trash2 class="mr-2 size-4" />
      Delete column
    </DropdownMenuItem>
  </DropdownMenuGroup>
</template>
