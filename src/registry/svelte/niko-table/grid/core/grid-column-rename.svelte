<script lang="ts">
  /** The "Rename column" dialog of `DataGridColumns`. */
  import { untrack } from "svelte"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } from "#lib/components/ui/dialog/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import { useDataGridColumns } from "../hooks/use-data-grid-columns.js"

  const context = useDataGridColumns()
  const { columns } = context

  let label = $state("")
  // Not on close: the name would go away while the dialog fades out.
  $effect.pre(() => {
    const id = context.renameTarget
    const column = untrack(() => columns.columns).find(
      column => column.id === id,
    )
    if (column) label = column.label
  })

  const close = () => {
    context.renameTarget = null
  }
  function save(event: SubmitEvent) {
    event.preventDefault()
    if (!context.renameTarget) return
    columns.renameColumn(context.renameTarget, label.trim() || "Untitled")
    close()
  }
</script>

<Dialog
  bind:open={() => context.renameTarget !== null, open => open || close()}
>
  <DialogContent class="sm:max-w-sm">
    <DialogHeader>
      <DialogTitle>Rename column</DialogTitle>
      <DialogDescription class="sr-only">
        Type the new name of the column.
      </DialogDescription>
    </DialogHeader>
    <!-- A form: the browser knows an Enter that ends a composed text. -->
    <form class="grid gap-6" onsubmit={save}>
      <Input
        bind:value={label}
        type="text"
        placeholder="Column name"
        aria-label="Column name"
      />
      <DialogFooter>
        <Button type="button" variant="outline" onclick={close}>Cancel</Button>
        <Button type="submit">Save</Button>
      </DialogFooter>
    </form>
  </DialogContent>
</Dialog>
