<script lang="ts">
  /** A grid of a page, next to a panel that moves the focus when it closes. */
  import GridOfPage, { type PageRecord } from "./GridOfPage.svelte"
  import LeavingPanel from "./LeavingPanel.svelte"

  let {
    page,
    panel,
    onLeave,
  }: {
    page: { value: PageRecord }
    panel: { value: boolean }
    onLeave: () => void
  } = $props()
</script>

{#if panel.value}
  <LeavingPanel {onLeave} />
{/if}
<GridOfPage {page} />
