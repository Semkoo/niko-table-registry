import { getContext } from "svelte"

/** Read a property where you use it: they are getters. */
export interface DataTableAsideContext {
  /** Set it to open or close the panel. */
  open: boolean
  readonly side: "left" | "right"
}

export const dataTableAsideKey = Symbol("niko-table-aside")

/** The `DataTableAside` around this component. */
export function useDataTableAside(): DataTableAsideContext {
  const context = getContext<DataTableAsideContext | undefined>(
    dataTableAsideKey,
  )
  if (!context) {
    throw new Error(
      "DataTableAside components must be used within DataTableAside",
    )
  }
  return context
}
