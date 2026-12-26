/** What lands in the CSV file, and that a spreadsheet does not run it. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableExportButton from "@/components/niko-table/components/DataTableExportButton.vue"
import { escapeCsvValue } from "@/components/niko-table/lib/export-csv"
import type {
  DataTableColumns,
  DataTableInitialState,
} from "@/components/niko-table/types"
import { mountTemplate } from "./helpers"

describe("escapeCsvValue", () => {
  it.each([
    ["=cmd|'/c calc'!A1", "'=cmd|'/c calc'!A1"],
    ["+1+1", "'+1+1"],
    ["@SUM(A1:A9)", "'@SUM(A1:A9)"],
    ["\tlead-tab", "'\tlead-tab"],
    ["-2+3+cmd|'/c calc'!A1", "'-2+3+cmd|'/c calc'!A1"],
    ["-- comment", "'-- comment"],
    // Quoting does not stop a spreadsheet from running it.
    [["=1+1", "b"], `"'=1+1, b"`],
  ])("disarms a formula: %j", (value, written) => {
    expect(escapeCsvValue(value)).toBe(written)
  })

  it.each([
    ["-5.00", "-5.00"],
    ["-1,234.5", '"-1,234.5"'],
    [-5, "-5"],
  ])("keeps a negative number a number: %j", (value, written) => {
    expect(escapeCsvValue(value)).toBe(written)
  })

  it.each([
    ["a,b", '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ["line1\nline2", '"line1\nline2"'],
    ["a\rb", '"a\rb"'],
    [{ a: 1 }, '"{""a"":1}"'],
  ])("quotes what would break the row: %j", (value, written) => {
    expect(escapeCsvValue(value)).toBe(written)
  })

  it("writes the ordinary cases as they are, and an invalid date as nothing", () => {
    expect(escapeCsvValue("Ada Lovelace")).toBe("Ada Lovelace")
    expect(escapeCsvValue(null)).toBe("")
    expect(escapeCsvValue(undefined)).toBe("")
    expect(escapeCsvValue(true)).toBe("true")
    expect(escapeCsvValue(new Date("nope"))).toBe("")
    expect(escapeCsvValue(new Date(0))).toBe('"1970-01-01T00:00:00.000Z"')
  })
})

type Staff = {
  id: string
  dept: string
  name: string
  secret: string
  children?: Staff[]
}
const staff: Staff[] = [
  { id: "1", dept: "Eng", name: "C", secret: "x" },
  { id: "2", dept: "Ops", name: "A", secret: "y" },
  { id: "3", dept: "Eng", name: "B", secret: "z" },
]
const columns: DataTableColumns<Staff> = [
  { id: "select", header: "", cell: () => null },
  { accessorKey: "dept", header: "Dept", meta: { label: "Department" } },
  { accessorKey: "name", header: "Name" },
  { accessorKey: "secret", header: "Secret" },
]
const byName = { sorting: [{ id: "name", desc: false }] }

describe("the export button", () => {
  let blob: Blob
  let fileName: string
  beforeEach(() => {
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (made: Blob) => {
          blob = made
          return "blob:test"
        },
        revokeObjectURL: () => {},
      }),
    )
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      fileName = this.download
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  /** Mounts the table, presses the button and reads the file. */
  async function exported(
    initialState: DataTableInitialState = {},
    {
      attrs = "",
      data = staff,
      options = {},
      name = "Export CSV",
    }: {
      attrs?: string
      data?: Staff[]
      options?: Record<string, unknown>
      name?: string
    } = {},
  ) {
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :initial-state="initialState" :options="options">
         <DataTableExportButton ${attrs} /><Sortable /><Paginated />
       </DataTableRoot>`,
      () => ({ data, columns, initialState, options }),
      { DataTableExportButton },
    )
    await userEvent.click(screen.getByRole("button", { name }))
    // `text()` drops the mark that tells Excel the file is UTF-8.
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    return blob.text()
  }

  it("writes every page, and only columns with a value", async () => {
    expect(await exported({ pagination: { pageIndex: 0, pageSize: 1 } })).toBe(
      "dept,name,secret\nEng,C,x\nOps,A,y\nEng,B,z",
    )
    expect(fileName).toBe("table.csv")
  })

  it("writes only rows that pass the filters", async () => {
    const options = { enableFilters: true }
    expect(
      await exported(
        { columnFilters: [{ id: "dept", value: "Ops" }] },
        { options },
      ),
    ).toBe("dept,name,secret\nOps,A,y")
  })

  it("follows the columns on screen", async () => {
    expect(
      await exported({
        columnVisibility: { secret: false },
        columnOrder: ["name", "dept", "secret"],
        columnPinning: { start: [], end: ["name"] },
      }),
    ).toBe("dept,name\nEng,C\nOps,A\nEng,B")
  })

  it("writes the rows of closed groups, not the group rows", async () => {
    expect(
      await exported(
        { grouping: ["dept"], ...byName },
        { options: { enableGrouping: true } },
      ),
    ).toBe("dept,name,secret\nEng,B,z\nEng,C,x\nOps,A,y")
  })

  it("keeps the group's column when grouping removes it from the screen", async () => {
    const options = { enableGrouping: true, groupedColumnMode: "remove" }
    expect(await exported({ grouping: ["dept"] }, { options })).toBe(
      "dept,name,secret\nEng,C,x\nEng,B,z\nOps,A,y",
    )
  })

  it("leaves out a grouped column the user hid", async () => {
    const options = { enableGrouping: true, groupedColumnMode: "remove" }
    expect(
      await exported(
        { grouping: ["dept"], columnVisibility: { dept: false } },
        { options },
      ),
    ).toBe("name,secret\nC,x\nB,z\nA,y")
  })

  it("writes the children of closed tree rows", async () => {
    const data = [{ ...staff[0]!, children: [staff[1]!] }]
    const options = { getSubRows: (row: Staff) => row.children }
    expect(await exported({}, { data, options })).toBe(
      "dept,name,secret\nEng,C,x\nOps,A,y",
    )
  })

  it("writes the selected rows in sort order, a child without its parent too", async () => {
    const data = [{ ...staff[0]!, children: [staff[1]!] }, staff[2]!]
    const options = { getSubRows: (row: Staff) => row.children }
    expect(
      await exported(
        { rowSelection: { "2": true, "3": true }, ...byName },
        { data, options, attrs: "only-selected" },
      ),
    ).toBe("dept,name,secret\nEng,B,z\nOps,A,y")
  })

  it("takes a file name, columns to leave out and labels as headers", async () => {
    const attrs = `filename="people" :exclude-columns="['secret']" use-header-labels`
    expect(await exported({}, { attrs })).toBe(
      "Department,name\nEng,C\nOps,A\nEng,B",
    )
    expect(fileName).toBe("people.csv")
  })
})

it("takes its text in the slot, and does not submit a form around it", () => {
  mountTemplate(
    `<DataTableRoot :data="[]" :columns="[]">
       <DataTableExportButton :show-icon="false">Get the file</DataTableExportButton>
     </DataTableRoot>`,
    undefined,
    { DataTableExportButton },
  )
  const button = screen.getByRole("button", { name: "Get the file" })
  expect(button.getAttribute("type")).toBe("button")
  expect(button.querySelector("svg")).toBeNull()
})
