<script lang="ts">
  /** A trigger and a panel that sit apart, and a page that may say no. */
  import DataTableAside from "#lib/components/niko-table/components/data-table-aside.svelte"
  import DataTableAsideTrigger from "#lib/components/niko-table/components/data-table-aside-trigger.svelte"
  import { Button } from "#lib/components/ui/button/index.js"
  import AsidePanel from "./AsidePanel.svelte"

  let {
    onPress,
    onOpenChange,
    stay = false,
  }: {
    onPress?: () => void
    onOpenChange?: (open: boolean) => void
    stay?: boolean
  } = $props()

  // svelte-ignore state_referenced_locally
  let open = $state(stay)

  export const page = {
    get open() {
      return open
    },
    set open(value) {
      open = value
    },
  }
</script>

<DataTableAside bind:open {onOpenChange}>
  <DataTableAsideTrigger onclick={onPress}>
    {#snippet child({ props })}
      <Button {...props} type="button">Show</Button>
    {/snippet}
  </DataTableAsideTrigger>
</DataTableAside>
<DataTableAside bind:open={() => open, next => (open = stay || next)}>
  <AsidePanel />
</DataTableAside>
