<script lang="ts">
  /** A grid of a page, next to a panel that moves the focus when it closes. */
  import FocusOnLeave from "./FocusOnLeave.svelte"
  import GridOfPage, { type PageRecord } from "./GridOfPage.svelte"

  let {
    page,
    panel,
    to,
  }: {
    page: { value: PageRecord }
    panel: { value: boolean }
    to: HTMLElement
  } = $props()
</script>

{#if panel.value}
  <FocusOnLeave {to} />
{/if}
<GridOfPage {page} />
