<script setup lang="ts">
/** Runs one Vue example. Each is its own chunk, so a page loads only its own. */
import { defineAsyncComponent, type Component } from "vue"

const props = defineProps<{ demo: string }>()

const examples = import.meta.glob<Component>(
  "../../../registry/vue/examples/niko-table/*.vue",
  { import: "default" },
)
const load =
  examples[`../../../registry/vue/examples/niko-table/${props.demo}.vue`]
if (!load) throw new Error(`No Vue example "${props.demo}"`)
const Example = defineAsyncComponent(load)
</script>

<template>
  <!-- eslint-disable-next-line vue/no-undef-components -- defined above -->
  <Example />
</template>
