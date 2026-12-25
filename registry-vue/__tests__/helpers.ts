import { render } from "@testing-library/vue"
import { defineComponent, type Component } from "vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { useDataTable } from "@/components/niko-table/composables/use-data-table"
import { useTableFeature } from "@/components/niko-table/composables/use-table-feature"
import type { FeatureRequirements } from "@/components/niko-table/config/feature-detection"
import type {
  DataTableColumns,
  DataTableInstance,
} from "@/components/niko-table/types"

export type Person = { id: string; name: string; age: number }

export const people = (count: number): Person[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Person ${String(i).padStart(2, "0")}`,
    age: 20 + ((i * 7) % 50),
  }))

export const columns: DataTableColumns<Person> = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "age", header: "Age" },
]

/** Hands the root's table to the test. */
export const captured: { table: DataTableInstance<Person> } = {
  table: undefined as never,
}
export const Capture = defineComponent({
  name: "Capture",
  setup() {
    captured.table = useDataTable<Person>().table
    return () => null
  },
})

/** Stands in for a piece that needs a feature, like the pagination bar. */
export const marker = (tableFeatures: FeatureRequirements) =>
  defineComponent({
    tableFeatures,
    setup() {
      useTableFeature()
      return () => null
    },
  })

export const Paginated = marker({ enablePagination: true })
export const Sortable = marker({ enableSorting: true })
export const Filterable = marker({ enableFilters: true })
export const Selectable = marker({ enableRowSelection: true })

export const pieces = {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRoot,
  Capture,
  Paginated,
  Sortable,
  Filterable,
  Selectable,
}

/** Mounts a template that can use every piece above. */
export function mountTemplate(
  template: string,
  setup: () => Record<string, unknown> = () => ({}),
  components: Record<string, Component> = {},
) {
  return render(
    defineComponent({
      components: { ...pieces, ...components },
      setup,
      template,
    }),
  )
}

/** The text of each body row's first cell. */
export const firstCells = (container: Element) =>
  [...container.querySelectorAll("tbody tr[data-row-id]")].map(
    row => row.querySelector("td")?.textContent,
  )
