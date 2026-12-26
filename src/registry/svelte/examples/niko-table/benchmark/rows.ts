/*
 * The rows and columns of the Performance page's benchmark. The same as in the
 * React version, so the numbers compare; a test checks that.
 */
import type { FilterVariant } from "#lib/components/niko-table/lib/constants.js"
import type {
  CellState,
  GridRow,
} from "#lib/components/niko-table/grid/types/grid-cell.js"

const FIRST = ["Bailey", "Olivia", "Noah", "Mia", "Liam", "Emma", "Ava", "Kai"]
const LAST = ["Kohler", "Hansen", "Reilly", "Nolan", "Abbott", "Lynch", "Vega"]
const TEAMS = ["Design", "Engineering", "Finance", "Marketing", "Sales"]
const CITIES = ["Berlin", "Lagos", "Lima", "Oslo", "Osaka", "Toronto"]
export const STATUSES = ["Active", "Remote", "On leave"]

const pick = (list: readonly string[], i: number) => list[i % list.length] ?? ""
const pad = (n: number) => String(n).padStart(2, "0")

export interface BenchmarkColumn {
  id: string
  label: string
  size: number
  type: "text" | "number" | "select" | "date" | "checkbox"
  /** The value in row `i`. Index-based, so every run gets the same rows. */
  value: (i: number) => string
}

export const COLUMNS: BenchmarkColumn[] = [
  {
    id: "name",
    label: "Name",
    size: 170,
    type: "text",
    // 7919 is prime: neighbours differ, so a sort has real work to do.
    value: i => `${pick(FIRST, i * 7919)} ${pick(LAST, i * 104_729)}`,
  },
  {
    id: "email",
    label: "Email",
    size: 220,
    type: "text",
    value: i => `${pick(FIRST, i * 7919).toLowerCase()}${i}@example.com`,
  },
  {
    id: "team",
    label: "Team",
    size: 140,
    type: "text",
    value: i => pick(TEAMS, i * 31),
  },
  {
    id: "status",
    label: "Status",
    size: 140,
    type: "select",
    value: i => pick(STATUSES, i * 17),
  },
  {
    id: "city",
    label: "City",
    size: 130,
    type: "text",
    value: i => pick(CITIES, i * 13),
  },
  {
    id: "age",
    label: "Age",
    size: 100,
    type: "number",
    value: i => String(21 + ((i * 37) % 45)),
  },
  {
    id: "salary",
    label: "Salary",
    size: 130,
    type: "number",
    value: i => String(42_000 + ((i * 7919) % 900) * 100),
  },
  {
    id: "started",
    label: "Started",
    size: 150,
    type: "date",
    value: i =>
      `${2015 + ((i * 7) % 11)}-${pad(1 + ((i * 5) % 12))}-${pad(1 + ((i * 11) % 28))}`,
  },
  {
    id: "remote",
    label: "Remote",
    size: 110,
    type: "checkbox",
    value: i => String(i % 3 === 0),
  },
]

/** Rows on screen before a run; the page asks for the picked count. */
export const FIRST_ROWS = 1_000
export const ROW_HEIGHT = 41

export type Person = { id: string } & Record<string, string | number>

export const makeTableRows = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const row: Person = { id: `row-${i}` }
    for (const { id, type, value } of COLUMNS)
      row[id] = type === "number" ? Number(value(i)) : value(i)
    return row
  })

export const resolveCell = (
  _columnId: string,
  raw: string,
): CellState<string> => ({
  raw,
  value: raw || null,
  status: raw === "" ? "empty" : "valid",
})

export const makeGridRows = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const row: GridRow = { id: `row-${i}` }
    for (const { id, value } of COLUMNS) row[id] = resolveCell(id, value(i))
    return row
  })

/** 200 rows of 5 columns: 1,000 cells. */
const PASTE_ROWS = 200
const PASTE_COLUMNS = ["name", "email", "team", "city", "age"]

/** What a paste does: new cells in a block of rows, the rest untouched. */
export const paste = (rows: GridRow[], text: string) =>
  rows.map((row, i) => {
    if (i >= PASTE_ROWS) return row
    const next = { ...row }
    for (const id of PASTE_COLUMNS)
      next[id] = resolveCell(id, id === "age" ? String(20 + i) : `${text} ${i}`)
    return next
  })

/** `meta.variant` of a column. */
export const variantOf = (type: BenchmarkColumn["type"]): FilterVariant =>
  type === "select" ? "multiSelect" : type === "number" ? "number" : "text"

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

/** What the table shows in a cell. */
export function textOf({ id, type }: BenchmarkColumn, row: Person) {
  const value = row[id]
  if (id === "salary") return usd.format(Number(value))
  if (type === "checkbox") return value === "true" ? "Yes" : "No"
  return value
}

export type BenchmarkCommands = Record<string, (value: unknown) => void>

/** Runs the command the page sent, if it is one of these. */
export function runCommand(commands: BenchmarkCommands, event: Event) {
  const { name, value } = (event as CustomEvent).detail as {
    name: string
    value: unknown
  }
  const command = commands[name]
  if (!command) return // another target's
  event.preventDefault() // tells the page somebody ran it
  command(value)
}
