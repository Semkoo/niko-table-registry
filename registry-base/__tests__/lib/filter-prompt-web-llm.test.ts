/** The downloaded model against a fake engine: stopping, and two tables on one engine. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { webLlmModel } from "@/components/niko-table/lib/filter-prompt-web-llm"

const engine = vi.hoisted(() => ({
  interruptGenerate: vi.fn(),
  chat: { completions: { create: vi.fn() } },
}))
vi.mock("@mlc-ai/web-llm", () => ({
  CreateWebWorkerMLCEngine: async () => engine,
}))

const reply = (content: string) => ({ choices: [{ message: { content } }] })
const messages = [{ role: "user", content: "x" }] as const
const settle = () => new Promise(resolve => setTimeout(resolve))

beforeEach(() => {
  vi.stubGlobal(
    "Worker",
    class {
      terminate() {}
    },
  )
  engine.interruptGenerate.mockReset()
  engine.chat.completions.create.mockReset().mockResolvedValue(reply("ok"))
})
afterEach(() => vi.unstubAllGlobals())

const started = async () => {
  const model = webLlmModel()
  const release = await model.start!({
    messages: [...messages],
    onProgress: () => {},
    signal: new AbortController().signal,
  })
  return { model, release }
}

it("ends a pending question when the worker stops", async () => {
  const { model, release } = await started()
  engine.chat.completions.create.mockReturnValue(new Promise(() => {}))
  const { signal } = new AbortController()
  const asked = model.generate([...messages], { signal })
  const outcome = expect(asked).rejects.toThrow("Cancelled")
  await settle()
  release()
  await outcome
})

it("cancels a waiting question without interrupting the running one", async () => {
  const { model } = await started()
  engine.chat.completions.create.mockClear()
  let answer = (_: unknown) => {}
  engine.chat.completions.create.mockReturnValueOnce(
    new Promise(resolve => (answer = resolve)),
  )
  const [a, b] = [new AbortController(), new AbortController()]
  const first = model.generate([...messages], { signal: a.signal })
  const second = model.generate([...messages], { signal: b.signal })
  const cancelled = expect(second).rejects.toThrow()
  await settle()
  b.abort()
  await settle()
  expect(engine.interruptGenerate).not.toHaveBeenCalled()
  answer(reply("price < 100"))
  expect(await first).toBe("price < 100")
  await cancelled
  expect(engine.chat.completions.create).toHaveBeenCalledTimes(1)
})

it.each([
  ["Mac", "Macintosh; Intel Mac OS X 10_15_7", 0, "downloadable"],
  ["iPhone", "iPhone; CPU iPhone OS 26_0 like Mac OS X", 5, "unavailable"],
  ["iPad", "Macintosh; Intel Mac OS X 10_15_7", 5, "unavailable"],
  ["Android", "Linux; Android 16; Pixel 10", 5, "unavailable"],
  ["Android, desktop site", "X11; Linux x86_64", 5, "unavailable"],
  ["touch laptop", "Windows NT 10.0; Win64; x64", 10, "downloadable"],
])("offers the download by device: %s", async (_, os, touches, expected) => {
  const limits = {
    maxBufferSize: 2 ** 32,
    maxStorageBufferBindingSize: 2 ** 32,
  }
  const adapter = { features: new Set(["shader-f16"]), limits }
  vi.stubGlobal("navigator", {
    userAgent: `Mozilla/5.0 (${os})`,
    maxTouchPoints: touches,
    gpu: { requestAdapter: async () => adapter },
  })
  vi.stubGlobal("caches", { has: async () => false })
  expect(await webLlmModel().availability()).toBe(expected)
})
