<script lang="ts">
  /**
   * Runs the commands the benchmark page sends: the page finds this element and
   * dispatches a `benchmark` event on it with `{ name, value }`.
   */
  import { runCommand, type BenchmarkCommands } from "./rows.js"

  let { commands }: { commands: BenchmarkCommands } = $props()
</script>

<div
  hidden
  data-benchmark-target
  {...{ onbenchmark: (event: Event) => runCommand(commands, event) }}
></div>
