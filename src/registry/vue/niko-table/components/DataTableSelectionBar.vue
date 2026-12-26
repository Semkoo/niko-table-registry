<script setup lang="ts">
/**
 * Says how many rows are selected. Hidden at 0. Your buttons go inside.
 *
 * @example
 * <DataTableSelectionBar :selected-count="count" @clear="rowSelection = {}">
 *   <Button type="button" size="sm">Delete</Button>
 * </DataTableSelectionBar>
 */
import type { HTMLAttributes } from "vue"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useTableFeature } from "../lib/use-table-feature"

defineOptions({ tableFeatures: { enableRowSelection: true } })

const props = defineProps<{
  class?: HTMLAttributes["class"]
  selectedCount: number
  /** Use as `@clear`. Shows a Clear button. */
  onClear?(): void
}>()

useTableFeature()
</script>

<template>
  <div v-if="selectedCount > 0" :class="props.class">
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-4 py-3"
    >
      <div class="flex items-center gap-2">
        <Badge variant="secondary">{{ selectedCount }}</Badge>
        <span class="text-sm text-muted-foreground">
          {{ selectedCount === 1 ? "row selected" : "rows selected" }}
        </span>
        <Button
          v-if="onClear"
          type="button"
          variant="ghost"
          size="sm"
          class="h-7 px-2 text-xs"
          @click="onClear()"
        >
          Clear
        </Button>
      </div>
      <div v-if="$slots.default" class="flex flex-wrap items-center gap-2">
        <slot />
      </div>
    </div>
  </div>
</template>
