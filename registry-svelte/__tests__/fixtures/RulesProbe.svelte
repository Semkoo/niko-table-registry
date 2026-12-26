<script lang="ts">
  /** Hands `useFilterRules` to the test. */
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { useFilterRules } from "#lib/components/niko-table/hooks/use-filter-rules.svelte.js"
  import { useTableFeature } from "#lib/components/niko-table/hooks/use-table-feature.svelte.js"
  import type { ExtendedColumnFilter } from "#lib/components/niko-table/types.js"
  import type { Person } from "../helpers"

  type Rules = { current: ExtendedColumnFilter<Person>[] }
  let {
    filters = $bindable(),
    onRules,
  }: {
    filters?: ExtendedColumnFilter<Person>[]
    onRules: (rules: Rules) => void
  } = $props()

  useTableFeature({ enableFilters: true })

  const { table } = useDataTable<Person>()
  const rules = useFilterRules(
    () => table,
    () => filters,
    next => (filters = next),
  )
  // svelte-ignore state_referenced_locally
  onRules(rules)
</script>

<output>
  {table
    .getRowModel()
    .rows.map(row => row.original.name)
    .join()}
</output>
