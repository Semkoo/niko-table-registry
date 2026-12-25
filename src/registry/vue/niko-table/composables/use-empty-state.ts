import { inject, type InjectionKey } from "vue"

export interface EmptyStateContext {
  /** Whether a filter or search is what left the table empty. */
  readonly isFiltered: boolean
}

export const emptyStateKey: InjectionKey<EmptyStateContext> =
  Symbol("niko-table-empty")

export function useEmptyState(): EmptyStateContext {
  const context = inject(emptyStateKey, undefined)
  if (!context) {
    throw new Error(
      "Empty state components must be used within DataTableEmptyState",
    )
  }
  return context
}
