import type { ChatCompletionChunk, MLCEngineInterface } from "@mlc-ai/web-llm"
import { withoutThinking } from "./message"

// web-llm is ~2 MB gzipped: load it only once a model check needs it, not with the page.
const webLlm = () => import("@mlc-ai/web-llm")

export const MODEL_ID = "Qwen3.5-2B-q4f16_1-MLC"
/** The model before this one: its 880 MB is of no use once the new one runs. */
const OLD_MODEL_ID = "Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC"
export const MODEL_SIZE = "~1.1 GB"

export const supportsWebGPU = () =>
  typeof navigator !== "undefined" && "gpu" in navigator

/**
 * Phones and tablets end a page that needs this much memory, and nothing can catch that.
 * iPads say they are Macs, and Android tablets asking for desktop sites say Linux: a touch
 * screen gives them away (a Linux laptop with one gets the docs search too).
 */
const isPhoneOrTablet = () =>
  /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh|X11; Linux/.test(navigator.userAgent) &&
    navigator.maxTouchPoints > 1)

/**
 * Can this device plausibly hold the model (~2.2 GB of GPU memory)? Asked before any
 * download, so a weak device gets the docs search instead of a 1 GB download that then dies.
 * shortcut: the browser reports limits, not free memory, so some weak devices still pass
 * (the answer's retry message covers them); tune the numbers when real devices report back.
 */
export async function canRunModel(): Promise<boolean> {
  if (!supportsWebGPU() || isPhoneOrTablet()) return false
  try {
    const adapter = await navigator.gpu.requestAdapter({
      powerPreference: "high-performance", // the adapter web-llm picks
    })
    if (!adapter) return false
    const GIB = 1024 ** 3
    const { maxBufferSize, maxStorageBufferBindingSize } = adapter.limits
    // deviceMemory (Chrome only) is rounded GB of RAM; under 4 cannot spare 2 GB for the GPU.
    const ram = (navigator as { deviceMemory?: number }).deviceMemory
    return (
      maxBufferSize >= GIB &&
      maxStorageBufferBindingSize >= GIB &&
      (ram ?? 8) >= 4
    )
  } catch {
    return false
  }
}

export async function isModelCached(): Promise<boolean> {
  try {
    // Where web-llm keeps models. Not there yet: no need to load the library.
    if (!(await caches.has("webllm/model"))) return false
    const { hasModelInCache } = await webLlm()
    return await hasModelInCache(MODEL_ID)
  } catch {
    return false
  }
}

export interface Engine {
  mlc: MLCEngineInterface
  /** Stops the model and frees the GPU. Also cancels a download in progress. */
  dispose: () => void
}

/** Downloads (first visit only; the browser caches it) and starts the model in a worker. */
export async function startEngine(
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<Engine> {
  const {
    CreateWebWorkerMLCEngine,
    deleteModelAllInfoInCache,
    hasModelInCache,
  } = await webLlm()
  signal?.throwIfAborted() // cancelled while the library loaded
  const worker = new Worker(
    new URL("../../workers/llm.worker.ts", import.meta.url),
    { type: "module" },
  )
  try {
    // Terminating the worker is the only way to stop a download, and it leaves the
    // engine promise pending forever, so race it against the abort.
    const cancelled = new Promise<never>((_, reject) =>
      signal?.addEventListener(
        "abort",
        () => {
          worker.terminate()
          reject(new DOMException("Cancelled", "AbortError"))
        },
        { once: true },
      ),
    )
    const mlc = await Promise.race([
      CreateWebWorkerMLCEngine(worker, MODEL_ID, {
        initProgressCallback: r => onProgress(r.progress),
      }),
      cancelled,
    ])
    void hasModelInCache(OLD_MODEL_ID)
      .then(old => (old ? deleteModelAllInfoInCache(OLD_MODEL_ID) : undefined))
      .catch(() => {})
    return { mlc, dispose: () => worker.terminate() }
  } catch (error) {
    worker.terminate()
    throw error
  }
}

export interface Turn {
  role: "user" | "assistant"
  content: string
}

async function* deltas(stream: AsyncIterable<ChatCompletionChunk>) {
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content
    if (delta) yield delta
  }
}

/** Streams the answer. `system`/`user` come from the router; history holds earlier plain turns. */
export async function* streamAnswer(
  engine: Engine,
  { system, user, history }: { system: string; user: string; history: Turn[] },
): AsyncGenerator<string> {
  const stream = await engine.mlc.chat.completions.create({
    stream: true,
    temperature: 0.2,
    max_tokens: 700,
    extra_body: { enable_thinking: false }, // thinking adds a long wait before the first word
    repetition_penalty: 1.15, // a 1.5B model otherwise loops on long import lists
    frequency_penalty: 0.3,
    messages: [
      { role: "system", content: system },
      ...history,
      { role: "user", content: user },
    ],
  })
  yield* withoutThinking(deltas(stream))
}
