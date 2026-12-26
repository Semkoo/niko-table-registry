<script lang="ts">
  /** Save or discard. Hidden while everything is saved. */
  import LoaderCircle from "@lucide/svelte/icons/loader-circle"
  import { Button } from "#lib/components/ui/button/index.js"

  let {
    unsaved,
    invalid,
    isSaving,
    onSave,
    onDiscard,
  }: {
    unsaved: number
    invalid: number
    isSaving: boolean
    onSave: () => void
    onDiscard: () => void
  } = $props()
</script>

{#if unsaved > 0}
  <div
    class="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2"
  >
    <span class="text-sm font-medium tabular-nums">
      {unsaved} unsaved {unsaved === 1 ? "change" : "changes"}
    </span>
    {#if invalid > 0}
      <span class="text-sm text-destructive">
        Fix {invalid} invalid {invalid === 1 ? "cell" : "cells"} to save
      </span>
    {/if}
    <div class="ml-auto flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isSaving}
        onclick={onDiscard}
      >
        Discard
      </Button>
      <Button
        type="button"
        size="sm"
        disabled={isSaving || invalid > 0}
        onclick={onSave}
      >
        {#if isSaving}<LoaderCircle class="size-4 animate-spin" />{/if}
        Save
      </Button>
    </div>
  </div>
{/if}
