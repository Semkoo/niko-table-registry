import { render } from "@testing-library/svelte"
import type { Component } from "svelte"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { firstCells } from "./helpers"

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
  aside: "John Doe",
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it.each(Object.entries(FIRST_ROW))("%s shows its rows", async (name, first) => {
  const warn = vi.spyOn(console, "warn")
  const path = Object.keys(examples).find(key =>
    key.endsWith(`/${name}.svelte`),
  )!
  const { container } = render(examples[path]!)
  await vi.advanceTimersByTimeAsync(1500)
  expect(firstCells(container).length).toBeGreaterThan(0)
  expect(container.querySelector("tbody")!.textContent).toContain(first)
  expect(warn).not.toHaveBeenCalled()
})

it("covers every example", () => {
  expect(Object.keys(examples)).toHaveLength(Object.keys(FIRST_ROW).length)
})
