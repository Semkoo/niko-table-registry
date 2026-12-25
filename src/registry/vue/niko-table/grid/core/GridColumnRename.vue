<script setup lang="ts">
/** The "Rename column" dialog of `DataGridColumns`. */
import { computed, shallowRef, watch } from "vue"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useDataGridColumns } from "../lib/use-data-grid-columns"

const { columns, renameTarget } = useDataGridColumns()
const label = shallowRef("")

const isOpen = computed({
  get: () => renameTarget.value !== null,
  set: open => {
    if (!open) renameTarget.value = null
  },
})
watch(renameTarget, id => {
  const column = columns.columns.find(column => column.id === id)
  if (column) label.value = column.label
})

function save() {
  if (!renameTarget.value) return
  columns.renameColumn(renameTarget.value, label.value.trim() || "Untitled")
  renameTarget.value = null
}
</script>

<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>Rename column</DialogTitle>
        <DialogDescription class="sr-only">
          Type the new name of the column.
        </DialogDescription>
      </DialogHeader>
      <!-- A form: the browser knows an Enter that ends a composed text. -->
      <form class="grid gap-6" @submit.prevent="save">
        <Input
          v-model="label"
          placeholder="Column name"
          aria-label="Column name"
        />
        <DialogFooter>
          <Button type="button" variant="outline" @click="isOpen = false">
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
