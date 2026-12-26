<script setup lang="ts">
/** Shows one Vue block. Each is its own chunk, so a page loads only its own. */
import { defineAsyncComponent, type Component } from "vue"

const props = defineProps<{
  /** `customers-table/CustomersTable.vue` */
  file: string
}>()

const blocks = import.meta.glob<Component>(
  "../../registry/vue/blocks/*/*{Table,Grid}.vue",
  { import: "default" },
)
const load = blocks[`../../registry/vue/blocks/${props.file}`]
if (!load) throw new Error(`No Vue block "${props.file}"`)
const Block = defineAsyncComponent(load)
</script>

<template>
  <Block />
</template>
