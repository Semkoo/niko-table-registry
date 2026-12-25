<script setup lang="ts">
/** One line of the details panel: a label, and its value in the slot. */
defineProps<{ label: string }>()
</script>

<template>
  <div class="flex items-center justify-between gap-4 py-2 text-sm">
    <dt class="text-muted-foreground">{{ label }}</dt>
    <dd class="min-w-0 text-right"><slot /></dd>
  </div>
</template>
