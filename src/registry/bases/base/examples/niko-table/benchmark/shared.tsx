"use client"

/*
 * What the benchmark page's table and grid share: the same rows, the same
 * columns, and the commands the page sends them. It sits in a subfolder
 * because the preview loader renders every examples/niko-table/*.tsx file.
 */

import * as React from "react"
import { flushSync } from "react-dom"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "@/components/niko-table/lib/constants"

const FIRST = ["Bailey", "Olivia", "Noah", "Mia", "Liam", "Emma", "Ava", "Kai"]
const LAST = ["Kohler", "Hansen", "Reilly", "Nolan", "Abbott", "Lynch", "Vega"]
const TEAMS = ["Design", "Engineering", "Finance", "Marketing", "Sales"]
const CITIES = ["Berlin", "Lagos", "Lima", "Oslo", "Osaka", "Toronto"]
export const STATUSES = ["Active", "Remote", "On leave"]

const pick = (list: readonly string[], i: number) => list[i % list.length]!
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

export type BenchmarkCommands = Record<string, (value: unknown) => void>

/**
 * Runs the commands the benchmark page sends. The page finds this element and
 * dispatches a `benchmark` event on it with `{ name, value }`, so it drives
 * every base's own copy of the table without importing any of them.
 */
export function BenchmarkTarget({ commands }: { commands: BenchmarkCommands }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const latest = React.useRef(commands)
  React.useLayoutEffect(() => {
    latest.current = commands
  })
  React.useEffect(() => {
    const element = ref.current!
    const run = (event: Event) => {
      const { name, value } = (event as CustomEvent).detail as {
        name: string
        value: unknown
      }
      const command = latest.current[name]
      if (!command) return // another target's
      event.preventDefault() // tells the page somebody ran it
      // At once, as React runs a click, so the time to paint is a click's.
      flushSync(() => command(value))
    }
    element.addEventListener("benchmark", run)
    return () => element.removeEventListener("benchmark", run)
  }, [])
  return <div ref={ref} hidden data-benchmark-target />
}

/** The commands both the table and the grid take. Nest it in the root. */
export function BenchmarkTableCommands() {
  const { table } = useDataTable<{ id: string }>()
  return (
    <BenchmarkTarget
      commands={{
        sort: value =>
          table.setSorting(
            value ? [{ id: "name", desc: value === "desc" }] : [],
          ),
        // The same value the Status filter button sets.
        filter: value =>
          table.getColumn("status")!.setFilterValue(
            value
              ? {
                  id: "status",
                  value: [value],
                  variant: FILTER_VARIANTS.MULTI_SELECT,
                  operator: FILTER_OPERATORS.IN,
                  filterId: "faceted-status",
                  joinOperator: JOIN_OPERATORS.AND,
                }
              : undefined,
          ),
        search: value => table.setGlobalFilter(value),
        select: value => table.toggleAllRowsSelected(value === true),
      }}
    />
  )
}

export function BenchmarkToolbar() {
  return (
    <DataTableToolbarSection className="px-0">
      <DataTableSearchFilter placeholder="Search people..." />
      <DataTableFacetedFilter accessorKey="status" title="Status" multiple />
    </DataTableToolbarSection>
  )
}
