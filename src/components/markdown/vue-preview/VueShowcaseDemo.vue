<script setup lang="ts">
/**
 * A demo of the Vue home page. It starts over when its tab is hidden, so it
 * never keeps filters or a million rows from an earlier visit.
 */
import { onMounted, onUnmounted, ref, useTemplateRef } from "vue"
import VuePreviewLoader from "./VuePreviewLoader.vue"

defineProps<{ demo: string }>()

const root = useTemplateRef("root")
const run = ref(0)
let observer: MutationObserver | undefined

onMounted(() => {
  const panel = root.value?.closest<HTMLElement>("[role=tabpanel]")
  if (!panel) return
  observer = new MutationObserver(() => {
    if (panel.hidden) run.value++
  })
  observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] })
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <!-- The names test-vue-previews.mjs finds a demo by. -->
  <div ref="root" :data-vue-preview="demo">
    <div data-code-preview-panel="preview">
      <VuePreviewLoader :key="run" :demo="demo" />
    </div>
  </div>
</template>
