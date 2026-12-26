<script setup lang="ts">
/** Groups the invoices by status, or lists them one by one. */
import { computed } from "vue"
import { Layers } from "@lucide/vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"

const { table } = useDataTable()
const isGrouped = computed(() => table.atoms.grouping.get().length > 0)
</script>

<template>
  <Button
    type="button"
    variant="outline"
    size="sm"
    class="h-8"
    :aria-pressed="isGrouped"
    @click="table.setGrouping(isGrouped ? [] : ['status'])"
  >
    <Layers class="size-4" aria-hidden="true" />
    Group by status
  </Button>
</template>
