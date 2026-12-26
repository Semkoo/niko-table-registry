<script lang="ts" module>
  export const LAYERS = [
    "a button of its own that controls it",
    "its trigger inside it",
    "two that name each other",
    "a table inside it",
    "the last control inside it",
    "no id",
    "an odd id",
  ] as const
</script>

<script lang="ts">
  /** Layers opened by code, with nothing outside them that says so. */
  import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogTrigger,
  } from "#lib/components/ui/dialog/index.js"
  import { people } from "../helpers"
  import FocusTable from "./FocusTable.svelte"

  let { layer }: { layer: (typeof LAYERS)[number] } = $props()

  let rows = $state.raw(people(4))
  let isOpen = $state(false)
  const nothing = ""
  const drop = (id: string) => (rows = rows.filter(row => row.id !== id))
</script>

<FocusTable id="first" {rows} {drop} />

<div data-niko-table="other">
  <button aria-controls={nothing}>Decoy</button>
</div>
<button type="button" onclick={() => (isOpen = true)}>Open</button>

{#snippet done()}
  <button type="button" onclick={() => drop("p1")}>Drop inside</button>
  <button
    type="button"
    onclick={() => {
      drop("p2")
      isOpen = false
    }}
  >
    Done
  </button>
{/snippet}

{#if layer === "its trigger inside it"}
  <Dialog bind:open={isOpen}>
    <DialogContent>
      <DialogTitle>Rows</DialogTitle>
      <DialogTrigger>Toggle</DialogTrigger>
      {@render done()}
    </DialogContent>
  </Dialog>
{:else if layer === "the last control inside it"}
  <!-- A panel of the page that turns into a dialog. -->
  <div role={isOpen ? "dialog" : undefined} id="a">{@render done()}</div>
{:else if isOpen}
  {#if layer === "two that name each other"}
    <div role="dialog" id="a">
      <button aria-controls="b">B</button>{@render done()}
    </div>
    <div role="dialog" id="b"><button aria-controls="a">A</button></div>
  {:else if layer === "no id"}
    <div role="dialog">{@render done()}</div>
  {:else}
    <div role="dialog" id={layer === "an odd id" ? 'a"b' : "a"}>
      {#if layer === "a button of its own that controls it"}
        <button aria-controls="a">Close</button>
      {:else if layer === "a table inside it"}
        <FocusTable id="inside" {rows} {drop} />
      {/if}
      {@render done()}
    </div>
  {/if}
{/if}
