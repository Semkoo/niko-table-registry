import { afterEach, expect, it, vi } from "vitest"
import { canRunModel } from "../engine"

const GIB = 1024 ** 3
const device = (limits: object | null, deviceMemory?: number) =>
  vi.stubGlobal("navigator", {
    deviceMemory,
    gpu: { requestAdapter: async () => limits && { limits } },
  })

afterEach(() => vi.unstubAllGlobals())

it("runs the model on a device with big GPU limits", async () => {
  device({ maxBufferSize: 4 * GIB, maxStorageBufferBindingSize: 2 * GIB }, 8)
  expect(await canRunModel()).toBe(true)
})

it("falls back to docs search when the GPU limits are small", async () => {
  device({ maxBufferSize: GIB / 4, maxStorageBufferBindingSize: GIB / 8 })
  expect(await canRunModel()).toBe(false)
})

it("falls back when there is no adapter or little memory", async () => {
  device(null)
  expect(await canRunModel()).toBe(false)
  device({ maxBufferSize: 4 * GIB, maxStorageBufferBindingSize: 2 * GIB }, 2)
  expect(await canRunModel()).toBe(false)
})

it("falls back when WebGPU is missing", async () => {
  vi.stubGlobal("navigator", {})
  expect(await canRunModel()).toBe(false)
})
