/** Someone who goes from a React example to its Vue page finds the same sections. */
import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { vuePages } from "@/data/frameworks"

/** React's sections that have another title in Vue. */
const renamed: Record<string, Record<string, string>> = {
  "/examples/advanced-nuqs-table": { useQueryStates: "useUrlTableState" },
  "/examples/cell-types-grid": {
    "Validity via `resolve`": "Validity via `resolveCell`",
  },
  "/examples/infinite-scroll-table": {
    "`<DataTableBody />` with `onScrolledBottom` + `<DataTableLoadingMore />`":
      "`<DataTableBody />` with `@scrolled-bottom` + `<DataTableLoadingMore />`",
  },
  "/examples/infinite-scroll-virtualized-table": {
    "`<DataTableVirtualizedBody />` with `onNearEnd` + `<DataTableVirtualizedLoadingMore />`":
      "`<DataTableVirtualizedBody />` with `@near-end` + `<DataTableLoadingMore />`",
    "How `DataTableVirtualizedLoadingMore` works with the virtualizer":
      "How `DataTableLoadingMore` works with the virtualizer",
    "`onNearEnd` vs `onScrolledBottom`": "`@near-end` vs `@scrolled-bottom`",
  },
  "/examples/server-side-table": {
    "Fetching with TanStack Query": "Fetching with useLatest",
  },
  "/examples/virtualization-table": {
    DataTableVirtualizedHeader: "DataTableHeader",
    DataTableVirtualizedEmptyBody: "DataTableEmptyBody",
    DataTableVirtualizedSkeleton: "DataTableSkeleton",
    DataTableVirtualizedLoading: "DataTableLoading",
  },
}

const sections = (path: string) =>
  [
    ...readFileSync(`src/content/docs${path}.mdx`, "utf8")
      .replace(/^\s*```[\s\S]*?^\s*```/gm, "")
      .matchAll(/^#{2,3} (.+)$/gm),
  ].map(([, title]) => title!)
const plain = (title: string) =>
  title
    .replace(/\]\([^)]*\)/g, "")
    .replace(/\W/g, "")
    .toLowerCase()

it.each(
  Object.entries(vuePages).filter(([react]) => react.startsWith("/examples/")),
)("has every section of %s, in the same order", (react, vue) => {
  const wanted = sections(react).map(title =>
    plain(renamed[react]?.[title] ?? title),
  )
  const found = sections(vue).map(plain)
  expect(found.filter(title => wanted.includes(title))).toEqual(wanted)
})
