import { getContext, setContext } from "svelte"

export interface EmptyStateContext {
  /** Whether a filter or search is what left the table empty. */
  readonly isFiltered: boolean
}

const emptyStateKey = Symbol("niko-table-empty")

export const setEmptyState = (context: EmptyStateContext) =>
  setContext(emptyStateKey, context)

export function useEmptyState(): EmptyStateContext {
  const context = getContext<EmptyStateContext | undefined>(emptyStateKey)
  if (!context) {
    throw new Error(
      "Empty state components must be used within DataTableEmptyState",
    )
  }
  return context
}
