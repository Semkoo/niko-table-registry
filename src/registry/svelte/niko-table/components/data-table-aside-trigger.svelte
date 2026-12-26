<script lang="ts">
  /**
   * Opens and closes the panel. A button of your own goes in `child`.
   *
   * @example
   * <DataTableAsideTrigger>
   *   {#snippet child({ props })}
   *     <Button {...props} type="button">Filters</Button>
   *   {/snippet}
   * </DataTableAsideTrigger>
   */
  import type { HTMLButtonAttributes } from "svelte/elements"
  import { useDataTableAside } from "../hooks/use-data-table-aside.svelte.js"
  import type { TriggerSnippet } from "../types.js"

  let {
    child,
    children,
    onclick,
    ...rest
  }: HTMLButtonAttributes & { child?: TriggerSnippet } = $props()

  const aside = useDataTableAside()

  const button = $derived({
    ...rest,
    "data-slot": "aside-trigger",
    "aria-expanded": aside.open,
    onclick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
      onclick?.(event)
      aside.open = !aside.open
    },
  })
</script>

{#if child}
  {@render child({ props: button })}
{:else}
  <button {...button} type="button">{@render children?.()}</button>
{/if}
