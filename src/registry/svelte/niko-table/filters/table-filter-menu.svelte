<script lang="ts" generics="TData extends RowData">
  /**
   * A menu of filter rules ("Name contains a, or Price is over 10"): add,
   * change, remove, and drag to reorder. F opens it, Shift+F removes the last.
   */
  import type { ClassValue } from "svelte/elements"
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down"
  import ListFilter from "@lucide/svelte/icons/list-filter"
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import type { RowData } from "@tanstack/svelte-table"
  import { Badge } from "#lib/components/ui/badge/index.js"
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
    reorderRules,
    withNewRule,
  } from "../hooks/use-rule-editor.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance, RuleEditorProps } from "../types.js"
  import TableDndList from "./table-dnd-list.svelte"
  import TableDndListHandle from "./table-dnd-list-handle.svelte"
  import TableDndListItem from "./table-dnd-list-item.svelte"
  import TableRuleField from "./table-rule-field.svelte"
  import TableRuleJoin from "./table-rule-join.svelte"
  import TableRuleOperator from "./table-rule-operator.svelte"
  import TableRuleValue from "./table-rule-value.svelte"

  let {
    class: className,
    filters = $bindable(),
    ...props
  }: RuleEditorProps<TData> & {
    class?: ClassValue
    table: DataTableInstance<TData>
  } = $props()

  useTableFeature({ enableFilters: true })

  const uid = $props.id()
  let addButton = $state<HTMLElement | null>(null)
  const editor = provideRuleEditor(() => ({ ...props, filters }), {
    onFilters: next => (filters = next),
    addButton: () => addButton,
    splitPicks: true,
  })
  const rules = $derived(editor.rules)
  const titleOf = (columnId: string) =>
    columnTitle(props.table.getColumn(columnId), columnId)

  function add() {
    const [column] = editor.columns
    if (column) editor.rules = withNewRule(rules, column)
  }
</script>

<Popover bind:open={editor.open}>
  <PopoverTrigger onmousedown={focusTrigger}>
    {#snippet child({ props: button })}
      <Button
        {...button}
        type="button"
        title="Open filter menu (F)"
        variant="outline"
        size="sm"
        class={cn(className)}
      >
        <ListFilter />
        Filter
        {#if rules.length > 0}
          <Badge
            variant="secondary"
            class="h-[18.24px] rounded-[3.2px] px-[5.12px] font-mono text-[10.4px] font-normal"
          >
            {rules.length}
          </Badge>
        {/if}
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent
    aria-labelledby={`${uid}-title`}
    aria-describedby={`${uid}-description`}
    collisionPadding={5}
    class="flex w-fit max-w-(--bits-popover-content-available-width) flex-col gap-3.5 p-4 sm:min-w-[380px]"
  >
    <div class="flex flex-col gap-1">
      <h4 id={`${uid}-title`} class="leading-none font-medium">
        {rules.length > 0 ? "Filters" : "No filters applied"}
      </h4>
      <p
        id={`${uid}-description`}
        class={cn(
          "text-sm text-muted-foreground",
          rules.length > 0 && "sr-only",
        )}
      >
        {rules.length > 0
          ? "Modify filters to refine your rows."
          : editor.columns.length === 0
            ? "No columns can be filtered. Check enableColumnFilter on your columns."
            : "Add filters to refine your rows."}
      </p>
    </div>
    {#if rules.length > 0}
      <TableDndList
        bind:items={
          () => rules, next => (editor.rules = reorderRules(rules, next))
        }
        class="flex max-h-[300px] flex-col gap-4 overflow-y-auto p-1 sm:gap-2"
      >
        {#snippet children({ items })}
          <!-- Each "and" and "or" as it will be after the drop. -->
          {#each reorderRules(rules, items) as rule, index (rule.filterId)}
            <!-- On a phone a rule takes two lines. -->
            <TableDndListItem
              rowId={rule.filterId}
              {index}
              class="flex flex-wrap items-center gap-2 sm:flex-nowrap"
              onkeydown={event => {
                if (!isRemoveKey(event)) return
                event.preventDefault()
                editor.remove(rule)
              }}
            >
              {#if index === 0}
                <span
                  class="w-[72px] shrink-0 text-center text-sm text-muted-foreground"
                >
                  Where
                </span>
              {:else}
                <TableRuleJoin
                  {rule}
                  class="w-[72px] shrink-0 rounded lowercase"
                />
              {/if}
              <TableRuleField
                {rule}
                class="w-28 justify-between rounded font-normal sm:w-32"
              >
                <ChevronsUpDown class="opacity-50" />
              </TableRuleField>
              <TableRuleOperator {rule} class="w-28 rounded sm:w-32" />
              <TableRuleValue {rule} class="min-w-36 flex-1 rounded sm:w-44" />
              <Button
                type="button"
                aria-label={`Remove ${titleOf(rule.id)} filter`}
                title="Remove filter"
                variant="outline"
                size="icon"
                class="size-8 shrink-0 rounded"
                onclick={() => editor.remove(rule)}
              >
                <Trash2 />
              </Button>
              <TableDndListHandle
                aria-label={`Reorder ${titleOf(rule.id)} filter`}
                title="Drag to reorder filters"
              />
            </TableDndListItem>
          {/each}
        {/snippet}
      </TableDndList>
    {/if}
    <div class="flex w-full items-center gap-2">
      <Button
        bind:ref={addButton}
        type="button"
        title="Add a new filter"
        size="sm"
        class="rounded"
        disabled={editor.columns.length === 0}
        onclick={add}
      >
        Add filter
      </Button>
      {#if rules.length > 0}
        <Button
          type="button"
          title="Clear all filters"
          variant="outline"
          size="sm"
          class="rounded"
          onclick={editor.reset}
        >
          Reset filters
        </Button>
      {/if}
    </div>
  </PopoverContent>
</Popover>
