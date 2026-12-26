import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Component } from "vue"
import { render } from "@testing-library/vue"
import { firstCells } from "./helpers"

const examples = import.meta.glob<Component>(
  "../../src/registry/vue/examples/niko-table/*.vue",
  { eager: true, import: "default" },
)
const FIRST_ROW: Record<string, string> = {
  simple: "John Doe",
  basic: "Laptop",
  search: "John Doe",
  "row-selection": "John Doe",
  faceted: "iPhone 15 Pro",
  "row-expansion": "ORD-001",
  "tree-table": "Website Redesign",
  grouping: "· 5 rows",
  "row-context-menu": "Alex Morgan",
  "inline-edit": "Wireless Headphones",
  "infinite-scroll-table": "Product 1",
  "infinite-scroll-virtualized-table": "Product 1",
  "virtualization-table": "Product 1",
  "row-dnd": "TASK-001",
  // With no layout, every row is 0 high and the window is somewhere in between.
  "virtualized-row-dnd": "Set up project repository",
  "column-dnd": "EMP-001",
  "virtualized-column-dnd": "Alice Johnson",
  "column-pinning": "ORD-001",
  "column-resize": "ORD-001",
  "column-resize-autofit": "Fountain Valley Hornets",
  "column-resize-persisted": "ORD-001",
  advanced: "iPhone 15 Pro",
  "advanced-inline": "iPhone 15 Pro",
  aside: "John Doe",
  "filter-prompt": "iPhone 15 Pro",
  "grid-basic": "Draft proposal",
  "grid-basic-state": "Draft proposal",
  "grid-cell-types": "Design review",
  "grid-cell-types-state": "Design review",
  "grid-portaled-cell": "Backlog",
  "grid-dynamic-columns": "Clipboard",
  "grid-dynamic-columns-state": "Clipboard",
  "grid-save": "Bailey Chen",
  "grid-save-state": "Bailey Chen",
  "grid-validation": "2026-07-20",
  "grid-validation-state": "2026-07-20",
  "grid-server-side-state": "Bailey Chen",
  "grid-all-features": "Bailey",
  "grid-showcase": "Bailey",
  "table-showcase": "iPhone 15 Pro",
  "server-side-table": "iPhone 15 Pro",
  "advanced-url-table": "iPhone 15 Pro",
  "server-side-url-table": "iPhone 15 Pro",
  "drizzle-orm": "iPhone 15 Pro",
  "drizzle-orm-url": "iPhone 15 Pro",
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it.each(Object.entries(FIRST_ROW))("%s shows its rows", async (name, first) => {
  const warn = vi.spyOn(console, "warn")
  const path = Object.keys(examples).find(key => key.endsWith(`/${name}.vue`))!
  const { container } = render(examples[path]!)
  // Not `runAll`: with no layout every row is in view, so the next page loads
  // again and again.
  await vi.advanceTimersByTimeAsync(1500)
  expect(firstCells(container).length).toBeGreaterThan(0)
  expect(container.querySelector("tbody")!.textContent).toContain(first)
  expect(warn).not.toHaveBeenCalled()
})

it("covers every example", () => {
  expect(Object.keys(examples)).toHaveLength(Object.keys(FIRST_ROW).length)
})
