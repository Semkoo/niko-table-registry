import { fireEvent, render, screen } from "@testing-library/svelte"
import type { Component } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import GridSave from "../../../src/registry/svelte/examples/niko-table/grid-save.svelte"
import GridServerSide from "../../../src/registry/svelte/examples/niko-table/grid-server-side-state.svelte"
import { fakeLayout } from "../helpers"

afterEach(() => vi.restoreAllMocks())

/** The examples' servers answer after a timer: without it they fail. */
function breakTimersOf(ms: number) {
  const real = globalThis.setTimeout
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((
    run: () => void,
    after?: number,
  ) => {
    if (after === ms) throw new Error("offline")
    return real(run, after)
  }) as typeof setTimeout)
}
const button = (name: RegExp) =>
  screen.findByRole<HTMLButtonElement>("button", { name })

async function removeFirstRow(container: Element, text: string) {
  const cell = await vi.waitFor(() => {
    const found = container.querySelector("[data-cell-column=name]")
    expect(found?.textContent).toContain(text)
    return found!
  })
  await fireEvent.mouseDown(cell, { button: 0 })
  await fireEvent.keyDown(cell, { key: "Delete" })
}

describe("a save that fails", () => {
  it.each<[string, Component, number, string, RegExp]>([
    ["grid-save", GridSave, 700, "", /Save failed\. Your changes are still/],
    ["grid-server-side", GridServerSide, 600, "Bailey", /did not answer/],
  ])("gives the button back in %s", async (_, example, ms, text, message) => {
    fakeLayout()
    const { container } = render(example)
    await removeFirstRow(container, text)
    const save = await button(/^Save/)
    await vi.waitFor(() => expect(save.disabled).toBe(false))
    breakTimersOf(ms)
    await fireEvent.click(save)
    expect(await screen.findByText(message)).toBeTruthy()
    expect((await button(/^Save/)).disabled).toBe(false)
  })
})
