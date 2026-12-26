<script lang="ts">
  /** Two tables of the same rows, or one in the open row of another. */
  import { people, type Person } from "../helpers"
  import FocusTable from "./FocusTable.svelte"

  let { nested = false }: { nested?: boolean } = $props()

  let rows = $state.raw(people(4))
  let innerRows = $state.raw(people(3))
  const drop = (id: string) => (rows = rows.filter(row => row.id !== id))
  // As with rows that hold their own rows: both tables get new ones.
  const dropInner = (id: string) => {
    innerRows = innerRows.filter(row => row.id !== id)
    rows = [...rows]
  }
</script>

{#snippet inner(person: Person)}
  <button type="button" onclick={() => drop(person.id)}>
    Close {person.id}
  </button>
  <FocusTable
    id="inner"
    rows={innerRows}
    drop={id => (id === "p0" ? drop(person.id) : dropInner(id))}
  />
{/snippet}

{#if nested}
  <FocusTable id="outer" {rows} {drop} {inner} />
{:else}
  <FocusTable id="first" {rows} {drop} />
  <FocusTable id="second" {rows} {drop} />
{/if}
<!-- No table's. -->
{#each rows as { id } (id)}
  <button type="button" onclick={() => drop(id)}>Chip {id}</button>
{/each}
