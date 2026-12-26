import { render } from "@testing-library/svelte"
import type { Component } from "svelte"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { fakeLayout, firstCells, textOf } from "./helpers"

const examples = import.meta.glob<Component>(
  "../../src/registry/svelte/examples/niko-table/*.svelte",
  { eager: true, import: "default" },
)
const FIRST_ROW: Record<string, string> = {
  simple: "John Doe",
  basic: "Laptop",
  search: "John Doe",
  "row-selection": "John Doe",
  faceted: "iPhone 15 Pro",
  advanced: "iPhone 15 Pro",
  "advanced-inline": "iPhone 15 Pro",
  "filter-prompt": "iPhone 15 Pro",
  aside: "John Doe",
  "row-expansion": "ORD-001",
  "tree-table": "Website Redesign",
  grouping: "· 5 rows",
  "row-context-menu": "Alex Morgan",
  "inline-edit": "Wireless Headphones",
  "infinite-scroll-table": "Product 1",
  "column-pinning": "ORD-001",
  "column-resize": "ORD-001",
  "column-resize-autofit": "Fountain Valley Hornets",
  "column-resize-persisted": "ORD-001",
  "infinite-scroll-virtualized-table": "Product 1",
  "virtualization-table": "Product 1",
  "server-side-table": "iPhone 15 Pro",
  "advanced-url-table": "iPhone 15 Pro",
  "server-side-url-table": "iPhone 15 Pro",
  "drizzle-orm": "iPhone 15 Pro",
  "drizzle-orm-url": "iPhone 15 Pro",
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
  "row-dnd": "TASK-001",
  "column-dnd": "EMP-001",
  "virtualized-row-dnd": "TASK-0001",
  "virtualized-column-dnd": "EMP-0001",
}

beforeEach(() => {
  vi.useFakeTimers()
  // With every row 0 high, a long table draws hundreds of them.
  fakeLayout()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each(Object.entries(FIRST_ROW))("%s shows its rows", async (name, first) => {
  const warn = vi.spyOn(console, "warn")
  const path = Object.keys(examples).find(key =>
    key.endsWith(`/${name}.svelte`),
  )!
  const { container } = render(examples[path]!)
  await vi.advanceTimersByTimeAsync(1500)
  expect(firstCells(container).length).toBeGreaterThan(0)
  expect(textOf(container.querySelector("tbody")!)).toContain(first)
  expect(warn).not.toHaveBeenCalled()
})

it("covers every example", () => {
  expect(Object.keys(examples)).toHaveLength(Object.keys(FIRST_ROW).length)
})
