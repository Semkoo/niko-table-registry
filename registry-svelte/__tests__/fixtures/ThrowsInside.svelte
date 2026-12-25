<script lang="ts">
  /** A click that fails, a request that fails and an effect that fails. */
  let { save }: { save: () => Promise<void> } = $props()

  let isBroken = $state(false)
  $effect(() => {
    if (isBroken) throw new Error("In an effect")
  })
</script>

<button type="button" onclick={save}>Save</button>
<button type="button" onclick={() => (isBroken = true)}>Break</button>
