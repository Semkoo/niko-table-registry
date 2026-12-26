<script lang="ts">
  /**
   * Puts the pinned columns back as `initialState` has them. Outside the header:
   * on a phone, pinned columns can cover the menu that would unpin them.
   */
  import PinOff from "@lucide/svelte/icons/pin-off"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"

  const { table } = useDataTable()
</script>

<Button
  type="button"
  variant="outline"
  size="sm"
  onclick={() => table.resetColumnPinning()}
>
  <PinOff class="size-4" />
  Reset pinning
</Button>
