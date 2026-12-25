import type {
  DataTableColumns,
  DataTableInstance,
} from "#lib/components/niko-table/types.js"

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

/** `Capture.svelte` puts the root's table here. */
export const captured: { table: DataTableInstance<Person> } = {
  table: undefined as never,
}

/** The text of each body row's first cell. */
export const firstCells = (container: Element) =>
  [...container.querySelectorAll("tbody tr[data-row-id]")].map(row =>
    row.querySelector("td")?.textContent?.trim(),
  )

/** The text of a column's cells. */
export const cellsOf = (container: Element, id: string) =>
  [...container.querySelectorAll(`td[data-col-id="${id}"]`)].map(td =>
    td.textContent?.trim(),
  )

export const headsOf = (container: Element) =>
  [...container.querySelectorAll("th")].map(th => th.textContent?.trim())
