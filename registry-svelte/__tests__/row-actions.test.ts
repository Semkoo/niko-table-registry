/**
 * Row actions, in every example and block: one component for each, put together
 * once in a `rowMenu` snippet, which the "…" button and the right-click render.
 */
import { readFileSync, globSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fireEvent, render, waitFor, within } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import type { Component } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import { componentIn } from "../names"

const registry = resolve(import.meta.dirname, "../../src/registry/svelte")
const files = Object.fromEntries(
  globSync("{examples,blocks}/**/*.svelte", { cwd: registry }).map(file => [
    file,
    readFileSync(resolve(registry, file), "utf8"),
  ]),
)
const modules = import.meta.glob<Component>(
  "../../src/registry/svelte/{examples,blocks}/**/*.svelte",
  { import: "default" },
)
const count = (text: string, what: RegExp) => [...text.matchAll(what)].length

/** Tables with a right-click menu. A grid's is for the selected cells. */
const tables = Object.keys(files).filter(
  file =>
    files[file]!.includes("<DataTableRowContextMenuSlot") &&
    !/<DataTableRowContextMenuSlot>\s*<GridRowMenu \/>\s*</.test(files[file]!),
)
/** Files that draw a menu item. */
const actions = Object.keys(files).filter(file =>
  files[file]!.includes("<RowMenuItem"),
)

afterEach(() => {
  document.body.replaceChildren()
  vi.useRealTimers()
})

it("finds the tables and the actions", () => {
  expect(tables).toContain("examples/niko-table/row-context-menu.svelte")
  expect(actions.length).toBeGreaterThan(1)
})

describe.each(tables)("%s", file => {
  const source = files[file]!

  it("puts its actions together once, and renders that twice", () => {
    expect(count(source, /\{#snippet rowMenu\(\)\}/g)).toBe(1)
    const both = ["DataTableRowMenuScope", "DataTableRowContextMenuSlot"]
    for (const piece of both) {
      const [, inside] =
        new RegExp(`<${piece}\\b[^]*?>\\s*([^]*?)</${piece}>`).exec(source) ??
        []
      expect(inside?.trim(), piece).toBe("{@render rowMenu()}")
    }
    expect(count(source, /\{@render rowMenu\(\)\}/g)).toBe(2)
  })

  it("has the same actions behind the button and on right-click", async () => {
    const path = Object.keys(modules).find(key => key.endsWith(`/${file}`))!
    render(await modules[path]!())
    const isOpen = { name: /^Open actions/ }
    const button = await waitFor(
      () => within(document.body).getAllByRole("button", isOpen)[0]!,
    )
    const read = async () => {
      const menu = await within(document.body).findByRole("menu")
      return within(menu)
        .getAllByRole("menuitem")
        .map(item => [
          item.textContent.trim(),
          item.hasAttribute("data-disabled"),
        ])
    }
    await fireEvent.contextMenu(button.closest("tr")!)
    const onRightClick = await read()
    await userEvent.keyboard("{Escape}")
    await waitFor(() =>
      expect(within(document.body).queryByRole("menu")).toBeNull(),
    )
    await userEvent.click(button)
    expect(await read()).toEqual(onRightClick)
    expect(onRightClick.length).toBeGreaterThan(1)
  })
})

it.each(actions)("%s is one action, which finds its own row", file => {
  const source = files[file]!
  expect(count(source, /<RowMenuItem\b/g)).toBe(1)
  expect(source).toContain("useDataTableRow<")
  expect(source).toContain("onSelect")
  // Only used through the `rowMenu` snippet of the table it belongs to.
  const users = Object.keys(files).filter(
    other =>
      dirname(file).startsWith(dirname(other)) &&
      files[other]!.includes(`<${componentIn(file)}`),
  )
  expect(users.length).toBeGreaterThan(0)
  for (const user of users) {
    const [menu] = /\{#snippet rowMenu\(\)\}[^]*?\{\/snippet\}/.exec(
      files[user]!,
    ) ?? [""]
    const use = new RegExp(`<${componentIn(file)}\\b`, "g")
    expect(count(menu, use), user).toBe(count(files[user]!, use))
  }
})
