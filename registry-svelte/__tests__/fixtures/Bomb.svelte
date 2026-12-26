<script lang="ts">
  let { isBroken }: { isBroken: () => boolean } = $props()

  // svelte-ignore state_referenced_locally
  if (isBroken()) throw new Error("Boom")
</script>

<p>Fine</p>
