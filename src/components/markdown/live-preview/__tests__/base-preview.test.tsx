/**
 * BasePreview's fallback: a base that fails to load, or throws while
 * rendering, falls back to Base UI with a note naming what happened, and
 * picking that base again retries.
 */
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { setBase } from "@/components/markdown/base-switch/bases"
import { BasePreview, type Module, type PreviewModules } from "../base-preview"

afterEach(() => {
  cleanup()
  act(() => setBase("base"))
  vi.restoreAllMocks()
})

function ok(text: string) {
  return function Demo() {
    return <p>{text}</p>
  }
}

/** Lets pending loads resolve and React re-render. */
const settle = () => act(async () => {})

// Loaded copies are cached per file for the page, so each test has its own.
function modules(file: string, radix: () => Promise<Module>): PreviewModules {
  return {
    base: { [file]: () => Promise.resolve({ default: ok("Base UI demo") }) },
    others: () =>
      Promise.resolve({ radix: { [file]: radix }, aria: {}, "ui-sdk": {} }),
  }
}

const root = () =>
  document.querySelector<HTMLElement>("[data-preview-base]")?.dataset
    .previewBase
const note = () =>
  document.querySelector("[data-preview-fallback]")?.textContent ?? null

describe("BasePreview fallback", () => {
  it("a failed load says so, and picking the base again retries", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const load = vi
      .fn<() => Promise<Module>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ default: ok("Radix demo") })
    render(<BasePreview modules={modules("load.tsx", load)} file="load.tsx" />)
    await screen.findByText("Base UI demo")

    act(() => setBase("radix"))
    await settle()
    expect(root()).toBe("base")
    expect(note()).toBe("Couldn't load the Radix UI preview. Showing Base UI.")
    // A page older than the last deploy can only load it after a reload.
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy()

    act(() => setBase("base"))
    act(() => setBase("radix"))
    await screen.findByText("Radix demo")
    expect(root()).toBe("radix")
    expect(note()).toBeNull()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it("a render error says the preview hit an error, and re-picking retries", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    let crash = true
    const Radix = () => {
      if (crash) throw new Error("boom")
      return <p>Radix demo</p>
    }
    render(
      <BasePreview
        modules={modules("crash.tsx", () =>
          Promise.resolve({ default: Radix }),
        )}
        file="crash.tsx"
      />,
    )
    await screen.findByText("Base UI demo")

    act(() => setBase("radix"))
    await settle()
    expect(root()).toBe("base")
    expect(note()).toBe("The Radix UI preview hit an error. Showing Base UI.")

    crash = false
    act(() => setBase("base"))
    act(() => setBase("radix"))
    await screen.findByText("Radix demo")
    expect(note()).toBeNull()
  })
})
