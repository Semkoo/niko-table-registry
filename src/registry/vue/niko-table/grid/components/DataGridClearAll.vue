<script setup lang="ts">
/** Replaces every row by a blank one. One can undo it. */
import { X } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { useDataGridContext } from "../lib/use-data-grid-context"

const { grid } = useDataGridContext()
</script>

<template>
  <Button type="button" variant="outline" @click="grid.clearAll()">
    <X />
    Clear all
  </Button>
</template>
