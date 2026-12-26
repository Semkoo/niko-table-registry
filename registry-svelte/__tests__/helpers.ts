import { fireEvent } from "@testing-library/svelte"
import { expect, vi } from "vitest"
import type { DataTableContext } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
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

/** `Capture.svelte` puts the root's table here, and all that the pieces share. */
export const captured: {
  table: DataTableInstance<Person>
  context: DataTableContext<Person>
} = {
  table: undefined as never,
  context: undefined as never,
}

/** `RootApi.svelte` puts what the last table's hooks give here. */
export const rootApi = {} as Pick<
  DataTableContext<Person>,
  | "flashRows"
  | "flashCells"
  | "scrollRowIntoView"
  | "registerRowScroller"
  | "toggleRowSelection"
>

export const rowOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`tr[data-row-id="${id}"]`)!

/** With one space where the source has a line break. */
export const textOf = (element: Element) =>
  element.textContent!.replace(/\s+/g, " ").trim()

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

/** The search box says which list it drives, and every id it names is there. */
export function expectNamedList(input: HTMLElement, name: string) {
  expect(input.getAttribute("role")).toBe("combobox")
  expect(input.getAttribute("aria-expanded")).toBe("true")
  const list = document.getElementById(input.getAttribute("aria-controls")!)
  expect(list?.getAttribute("role")).toBe("listbox")
  expect(list!.getAttribute("aria-label")).toBeTruthy()
  // Its name: Bits UI points at a label of its own.
  const label = document.getElementById(input.getAttribute("aria-labelledby")!)
  expect(label?.textContent?.trim()).toBe(name)
  for (const el of list!.querySelectorAll("[aria-labelledby]"))
    expect(
      document.getElementById(el.getAttribute("aria-labelledby")!),
    ).not.toBeNull()
}

/** Runs `open` and says whether anything scrolled an element into view. */
export async function scrollsOnOpen(open: () => Promise<unknown>) {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView")
  await open()
  // Bits UI does it after a tick or two.
  await new Promise(next => setTimeout(next, 50))
  const { length } = scroll.mock.calls
  scroll.mockRestore()
  return length > 0
}

/** Safari does not focus a clicked button, so the piece does it. */
export async function expectFocusOnPress(button: HTMLElement) {
  const wentOn = await fireEvent.mouseDown(button)
  expect(document.activeElement).toBe(button)
  // Safari would take the focus away again.
  expect(wentOn).toBe(false)
}

/** The rows whose `<tr>` changes from now on. */
export function watchRows() {
  const seen = new Set<string>()
  const note = (records: MutationRecord[]) => {
    for (const { target } of records) {
      const row = (target as Element).closest?.<HTMLElement>("tr[data-row-id]")
      if (row) seen.add(row.dataset.rowId!)
    }
  }
  const observer = new MutationObserver(note)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
  return () => {
    note(observer.takeRecords())
    return [...seen]
  }
}

/** jsdom has no layout: now a table's box is 400px tall, and a row 40px. */
export function fakeLayout() {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.slot === "table-container" ? 400 : 0
    },
  )
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      return new DOMRect(0, 0, 0, this.tagName === "TR" ? 40 : 0)
    },
  )
}
