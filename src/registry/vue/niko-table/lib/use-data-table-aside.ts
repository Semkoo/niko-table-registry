import { inject, type InjectionKey, type Ref } from "vue"

export interface DataTableAsideContext {
  open: Readonly<Ref<boolean>>
  setOpen: (open: boolean) => void
  side: Readonly<Ref<"left" | "right">>
}

export const dataTableAsideKey: InjectionKey<DataTableAsideContext> =
  Symbol("niko-table-aside")

/** The `DataTableAside` around this component. */
export function useDataTableAside(): DataTableAsideContext {
  const context = inject(dataTableAsideKey, undefined)
  if (!context) {
    throw new Error(
      "DataTableAside components must be used within DataTableAside",
    )
  }
  return context
}
