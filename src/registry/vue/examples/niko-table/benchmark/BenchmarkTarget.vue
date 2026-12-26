<script setup lang="ts">
/**
 * Runs the commands the benchmark page sends: the page finds this element and
 * dispatches a `benchmark` event on it with `{ name, value }`.
 */
import { runCommand, type BenchmarkCommands } from "./rows"

defineProps<{ commands: BenchmarkCommands }>()
</script>

<template>
  <div hidden data-benchmark-target @benchmark="runCommand(commands, $event)" />
</template>
