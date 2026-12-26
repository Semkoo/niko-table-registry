import type { GridChangeSet } from "#lib/components/niko-table/grid/hooks/use-grid-changes.svelte.js"
import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"

/**
 * Stands in for your server. Send the new, changed and removed products to your
 * API here, and throw when it fails: the changes then stay unsaved.
 */
export async function saveProducts(changes: GridChangeSet<GridRow>) {
  void changes
  await new Promise(resolve => setTimeout(resolve, 600))
}
