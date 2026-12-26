<script lang="ts" generics="TData extends RowData">
  /** The column of a filter rule. Another one starts the rule over. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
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
  import { emptyRule, useRuleEditor } from "../hooks/use-rule-editor.svelte.js"
  import type { DataTableColumn, ExtendedColumnFilter } from "../types.js"
  import TableFieldList from "./table-field-list.svelte"

  let {
    rule,
    class: className,
    icon,
    children,
  }: {
    rule: ExtendedColumnFilter<TData>
    class?: ClassValue
    /** Before the column's title. The children come after it. */
    icon?: Snippet
    children?: Snippet
  } = $props()

  const editor = useRuleEditor<TData>()
  let open = $state(false)

  function pick(column: DataTableColumn<TData>) {
    editor.update(rule, emptyRule(column))
    open = false
  }
</script>

<Popover bind:open>
  <PopoverTrigger onmousedown={focusTrigger}>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        title="Select field to filter"
        variant="outline"
        size="sm"
        class={cn(className)}
      >
        {@render icon?.()}
        <span class="truncate">
          {columnTitle(editor.table.getColumn(rule.id), rule.id)}
        </span>
        {@render children?.()}
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="start" class="w-48 p-0">
    <TableFieldList
      columns={editor.columns}
      selectedId={rule.id}
      onSelect={pick}
    />
  </PopoverContent>
</Popover>
