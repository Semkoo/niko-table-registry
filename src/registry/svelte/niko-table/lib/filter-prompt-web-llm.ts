/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */

/**
 * A model that downloads once, then runs in the browser on WebGPU: for
 * browsers with no built-in AI. Nothing leaves the device.
 */

import type { MLCEngineInterface } from "@mlc-ai/web-llm"

import type { FilterPromptMessage } from "./filter-prompt.js"
import type {
  FilterPromptModel,
  FilterPromptStartOptions,
} from "./filter-prompt-models.js"

// ~2 MB gzipped: loaded once a model is needed, not with the page.
const webLlm = () => import("@mlc-ai/web-llm")

const GIB = 1024 ** 3
/** Questions in one conversation before it starts over (the context holds 4096 tokens). */
const MAX_TURNS = 8

/**
 * Phones and tablets end a page that needs this much memory, and nothing can
 * catch that. iPads say they are Macs, and Android tablets asking for desktop
 * sites say Linux: a touch screen gives them away (and rules out a Linux
 * laptop with one).
 */
const isPhoneOrTablet = () =>
  /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh|X11; Linux/.test(navigator.userAgent) &&
    navigator.maxTouchPoints > 1)

/**
 * Can this device plausibly hold the model? Asked before any download. The
 * browser reports limits, not free memory, so some weak devices still pass.
 */
async function canRun(): Promise<boolean> {
  if (typeof navigator === "undefined" || isPhoneOrTablet()) return false
  // Typed here: older TypeScript versions do not know WebGPU.
  const { gpu, deviceMemory } = navigator as {
    gpu?: {
      requestAdapter: (options: { powerPreference: string }) => Promise<{
        features: { has: (name: string) => boolean }
        limits: { maxBufferSize: number; maxStorageBufferBindingSize: number }
      } | null>
    }
    deviceMemory?: number
  }
  if (!gpu) return false
  try {
    const adapter = await gpu.requestAdapter({
      powerPreference: "high-performance", // the adapter web-llm picks
    })
    if (!adapter?.features.has("shader-f16")) return false
    const { maxBufferSize, maxStorageBufferBindingSize } = adapter.limits
    // Chrome only, rounded and capped at 8: under that cannot spare 4 GB.
    return (
      maxBufferSize >= GIB &&
      maxStorageBufferBindingSize >= GIB &&
      (deviceMemory ?? 8) >= 8
    )
  } catch {
    return false
  }
}

/** On 40 test requests the default got 37 right, and Qwen3.5-2B, half its size, 33. */
export function webLlmModel({
  model = "Qwen3.5-4B-q4f16_1-MLC",
  name = "A model in your browser",
  downloadSize = "~2.2 GB",
}: {
  /** A model id from web-llm's list. */
  model?: string
  name?: string
  downloadSize?: string
} = {}): FilterPromptModel {
  let users = 0
  let loading: {
    engine: Promise<MLCEngineInterface>
    listeners: Set<(fraction: number) => void>
    /** Rejects when the worker is stopped. */
    stopped: Promise<never>
    stop: () => void
  } | null = null
  // The model re-reads only what is new when a request continues the last
  // conversation: 0.4s instead of 4s. So questions go in one conversation.
  let chat: {
    key: string
    turns: number
    messages: FilterPromptMessage[]
  } | null = null

  // One request at a time: `interruptGenerate` stops whichever one is running,
  // so a request may only call it on its own turn.
  let queue: Promise<unknown> = Promise.resolve()
  const inTurn = <T>(signal: AbortSignal, run: () => Promise<T>) => {
    const result = queue.then(() => {
      signal.throwIfAborted()
      return run()
    })
    queue = result.catch(() => {})
    return result
  }

  const load = () => {
    if (loading) return loading
    const listeners = new Set<(fraction: number) => void>()
    let worker: Worker | undefined
    let reject: (reason: unknown) => void = () => {}
    // Ending the worker is the only way to stop a download, and it leaves the
    // engine's promise pending, so race it.
    const stopped = new Promise<never>((_, no) => {
      reject = no
    })
    let isStopped = false
    const create = async () => {
      const { CreateWebWorkerMLCEngine } = await webLlm()
      if (isStopped) throw new DOMException("Cancelled", "AbortError")
      worker = new Worker(
        new URL("./filter-prompt-web-llm.worker.ts", import.meta.url),
        { type: "module" },
      )
      return CreateWebWorkerMLCEngine(worker, model, {
        initProgressCallback: report =>
          listeners.forEach(listener => listener(report.progress)),
      })
    }
    const current = {
      engine: Promise.race([create(), stopped]),
      listeners,
      stopped,
      stop: () => {
        isStopped = true
        worker?.terminate()
        reject(new DOMException("Cancelled", "AbortError"))
        if (loading === current) {
          loading = null
          chat = null
        }
      },
    }
    loading = current
    // A failed start must not stay: the next try begins again.
    current.engine.catch(() => current.stop())
    return current
  }

  const ask = async (messages: FilterPromptMessage[], signal: AbortSignal) => {
    const current = load()
    const engine = await current.engine
    signal.throwIfAborted()
    const interrupt = () => void engine.interruptGenerate()
    signal.addEventListener("abort", interrupt, { once: true })
    try {
      // A stopped worker never replies.
      const reply = await Promise.race([
        engine.chat.completions.create({
          messages,
          temperature: 0,
          max_tokens: 200,
          extra_body: { enable_thinking: false },
        }),
        current.stopped,
      ])
      signal.throwIfAborted()
      const choice = reply.choices[0]
      if (choice?.finish_reason === "length")
        throw new Error("The answer was too long.")
      return choice?.message.content ?? ""
    } catch (error) {
      chat = null
      // The GPU was lost (low memory, a sleeping tab): drop the dead engine.
      if (/disposed|device.*lost/i.test(String(error))) current.stop()
      throw error
    } finally {
      signal.removeEventListener("abort", interrupt)
    }
  }

  const askInChat = async (
    fixed: FilterPromptMessage[],
    question: FilterPromptMessage,
    signal: AbortSignal,
  ) => {
    const key = JSON.stringify(fixed)
    if (chat?.key !== key || chat.turns >= MAX_TURNS)
      chat = { key, turns: 0, messages: fixed }
    const { turns, messages } = chat
    const asked = [...messages, question]
    const content = await ask(asked, signal)
    chat = {
      key,
      turns: turns + 1,
      messages: [...asked, { role: "assistant", content }],
    }
    return content
  }

  return {
    name,
    downloadSize,
    availability: async () => {
      if (!(await canRun())) return "unavailable"
      try {
        // Where web-llm keeps models. Not there yet: no need to load the library.
        if (!(await caches.has("webllm/model"))) return "downloadable"
        const { hasModelInCache } = await webLlm()
        return (await hasModelInCache(model)) ? "ready" : "downloadable"
      } catch {
        return "downloadable"
      }
    },
    start: async ({
      messages,
      onProgress,
      signal,
    }: FilterPromptStartOptions) => {
      signal.throwIfAborted()
      users++
      let isDone = false
      // Tables on one page share the model; the last one to leave stops it.
      const release = () => {
        if (isDone) return
        isDone = true
        users--
        signal.removeEventListener("abort", release)
        if (users === 0) loading?.stop()
      }
      signal.addEventListener("abort", release, { once: true })
      try {
        const current = load()
        current.listeners.add(onProgress)
        await current.engine
        current.listeners.delete(onProgress)
        signal.throwIfAborted()
        signal.removeEventListener("abort", release)
        // Read the table's part of the prompt now: it is most of the first wait.
        // Asking the last example again leaves the chat where a question goes on.
        await inTurn(signal, async () => {
          const key = JSON.stringify(messages)
          if (chat?.key === key) return
          const examples = messages.slice(0, -1)
          const content = await ask(examples, signal)
          const answer = { role: "assistant", content } as const
          chat = { key, turns: 0, messages: [...examples, answer] }
        })
        return release
      } catch (error) {
        release()
        throw error
      }
    },
    generate: (messages, { signal }) =>
      inTurn(signal, () =>
        askInChat(messages.slice(0, -1), messages.at(-1)!, signal),
      ),
  }
}
