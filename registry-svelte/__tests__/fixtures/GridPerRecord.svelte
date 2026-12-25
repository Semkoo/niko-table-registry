<script lang="ts">
  /** Another record is another grid, not only another view. */
  import GridOfPage, { type PageRecord } from "./GridOfPage.svelte"

  let { page }: { page: { value: PageRecord } } = $props()
</script>

{#key page.value.id}
  <GridOfPage {page} />
{/key}
