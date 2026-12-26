<script lang="ts" generics="TData extends RowData">
  /**
   * The filter rules as chips in the toolbar, each one edited in place. F opens
   * "Add filter", Shift+F removes the last. The children are the right end.
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import ListFilter from "@lucide/svelte/icons/list-filter"
  import X from "@lucide/svelte/icons/x"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { cn } from "#lib/utils.js"
  import { columnTitle } from "../lib/column-title.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import {
    isRemoveKey,
    provideRuleEditor,
  } from "../hooks/use-rule-editor.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance, RuleEditorProps } from "../types.js"
  import TableInlineFilterAdd from "./table-inline-filter-add.svelte"
  import TableRuleField from "./table-rule-field.svelte"
  import TableRuleJoin from "./table-rule-join.svelte"
  import TableRuleOperator from "./table-rule-operator.svelte"
  import TableRuleValue from "./table-rule-value.svelte"

  let {
    class: className,
    filters = $bindable(),
    children,
    ...props
  }: RuleEditorProps<TData> & {
    class?: ClassValue
    table: DataTableInstance<TData>
    children?: Snippet
  } = $props()

  useTableFeature({ enableFilters: true })

  let addButton = $state<HTMLElement | null>(null)
  const editor = provideRuleEditor(() => ({ ...props, filters }), {
    onFilters: next => (filters = next),
    addButton: () => addButton,
  })
  const rules = $derived(editor.rules)
</script>

<div
  role="toolbar"
  aria-label="Filters"
  aria-orientation="horizontal"
  class={cn("flex w-full items-start justify-between gap-2 p-1", className)}
>
  <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
    {#if rules.length > 0}
      <div role="list" class="contents">
        {#each rules as rule, index (rule.filterId)}
          {const column = $derived(props.table.getColumn(rule.id))}
          {const Icon = $derived(column?.columnDef.meta?.icon)}
          {const removeLabel = $derived(
            `Remove ${columnTitle(column, rule.id)} filter`,
          )}
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <div
            role="listitem"
            class="flex max-w-full flex-wrap items-center gap-2"
            onkeydown={event => {
              if (!isRemoveKey(event)) return
              event.preventDefault()
              editor.remove(rule)
            }}
          >
            {#if index > 0}
              <TableRuleJoin
                {rule}
                class="w-20 text-xs font-medium uppercase"
              />
            {/if}
            <!-- One chip: its parts share their borders. -->
            <div
              class="flex h-8 max-w-full items-center rounded-md bg-background *:rounded-none *:shadow-none *:not-first:-ml-px *:first:rounded-l-md *:last:rounded-r-md *:focus-visible:z-10"
            >
              <TableRuleField {rule} class="min-w-0 shrink font-normal">
                {#snippet icon()}
                  {#if Icon}<Icon class="text-muted-foreground" />{/if}
                {/snippet}
              </TableRuleField>
              <TableRuleOperator
                {rule}
                class="shrink-0 px-2.5 [&_svg]:hidden"
              />
              <TableRuleValue
                {rule}
                class="min-w-16 shrink px-1.5 data-[slot=input]:w-24 data-[slot=range]:w-32 data-[slot=range]:gap-0 data-[slot=range]:px-0"
              />
              <Button
                type="button"
                aria-label={removeLabel}
                title={removeLabel}
                variant="outline"
                size="sm"
                class="px-1.5"
                onclick={() => editor.remove(rule)}
              >
                <X class="size-3.5" />
              </Button>
            </div>
          </div>
        {/each}
      </div>
      <Button
        type="button"
        aria-label="Clear all filters"
        title="Clear all filters"
        variant="outline"
        size="icon"
        class="size-8"
        onclick={editor.reset}
      >
        <X />
      </Button>
    {/if}
    <Popover bind:open={editor.open}>
      <PopoverTrigger
        onmousedown={focusTrigger}
        onkeydown={event => {
          if (!isRemoveKey(event)) return
          event.preventDefault()
          editor.remove(rules.at(-1))
        }}
      >
        {#snippet child({ props: button })}
          <Button
            {...button}
            bind:ref={addButton}
            type="button"
            aria-label="Open filter command menu"
            title="Add filter (Press F)"
            variant="outline"
            size="sm"
          >
            <ListFilter />
            Add filter
          </Button>
        {/snippet}
      </PopoverTrigger>
      <PopoverContent align="start" class="w-auto min-w-56 p-0">
        <TableInlineFilterAdd
          open={editor.open}
          onAdd={() => (editor.open = false)}
        />
      </PopoverContent>
    </Popover>
  </div>
  {#if children}
    <div class="flex items-center gap-2">{@render children()}</div>
  {/if}
</div>
