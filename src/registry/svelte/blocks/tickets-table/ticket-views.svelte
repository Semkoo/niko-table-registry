<script lang="ts">
  /** Ready-made filters. The one that matches the table's filters is pressed. */
  import {
    FILTER_OPERATORS,
    FILTER_VARIANTS,
    JOIN_OPERATORS,
  } from "#lib/components/niko-table/lib/constants.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { ExtendedColumnFilter } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { ButtonGroup } from "#lib/components/ui/button-group/index.js"
  import { CURRENT_AGENT, type Ticket } from "./tickets-data.js"

  type View = { label: string; id?: string; values: string[] }

  const views: View[] = [
    { label: "All", values: [] },
    { label: "Mine", id: "assignee", values: [CURRENT_AGENT] },
    { label: "Unassigned", id: "assignee", values: ["Unassigned"] },
    { label: "At risk", id: "slaState", values: ["breached", "at-risk"] },
    { label: "Solved", id: "status", values: ["solved"] },
  ]

  const { table } = useDataTable<Ticket>()

  /** The same filter as the toolbar's, so each shows what the other picked. */
  function show({ id, values }: View) {
    table.setColumnFilters(
      id
        ? [
            {
              id,
              value: {
                id,
                value: values,
                variant: FILTER_VARIANTS.MULTI_SELECT,
                operator: FILTER_OPERATORS.IN,
                filterId: `faceted-${id}`,
                joinOperator: JOIN_OPERATORS.AND,
              },
            },
          ]
        : [],
    )
    table.setPageIndex(0)
  }

  const active = $derived.by(() => {
    const [filter, ...others] = table.atoms.columnFilters.get()
    if (others.length) return
    const picked = (filter?.value as ExtendedColumnFilter<Ticket> | undefined)
      ?.value
    const values = Array.isArray(picked) ? picked.map(String) : []
    return views.find(
      view =>
        view.id === filter?.id &&
        view.values.length === values.length &&
        view.values.every(value => values.includes(value)),
    )
  })
</script>

<ButtonGroup aria-label="Ticket views">
  {#each views as view (view.label)}
    <Button
      type="button"
      size="sm"
      variant={view === active ? "secondary" : "outline"}
      aria-pressed={view === active}
      onclick={() => show(view)}
    >
      {view.label}
    </Button>
  {/each}
</ButtonGroup>
