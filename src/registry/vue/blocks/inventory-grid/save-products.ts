import type { GridChangeSet } from "@/components/niko-table/grid/lib/use-grid-changes"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

/**
 * Stands in for your server. Send the new, changed and removed products to your
 * API here, and throw when it fails: the changes then stay unsaved.
 */
export async function saveProducts(changes: GridChangeSet<GridRow>) {
  void changes
  await new Promise(resolve => setTimeout(resolve, 600))
}
