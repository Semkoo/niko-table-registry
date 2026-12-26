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
 * Where filters from plain language come from: the models `TableFilterPrompt`
 * can use. Two need no package: the browser's own model and any chat API.
 * `filter-prompt-web-llm.ts` adds one that downloads.
 *
 * Bring your own by returning a `FilterPromptModel`; only `name`,
 * `availability` and `generate` are needed.
 */

import type { FilterPromptMessage } from "./filter-prompt.js"

export interface FilterPromptStartOptions {
  /** The fixed part of every prompt, to read ahead of the first question. */
  messages: FilterPromptMessage[]
  /** Download progress, 0 to 1. */
  onProgress: (fraction: number) => void
  signal: AbortSignal
}

export interface FilterPromptModel {
  /** Shown to the user, e.g. "Chrome's built-in AI". */
  name: string
  /** Shown before a download, e.g. "~2.2 GB". */
  downloadSize?: string
  /**
   * - `ready`: works now, or after a quick start
   * - `downloadable`: works after a download the user agrees to
   * - `unavailable`: not in this browser or on this device
   */
  availability: () => Promise<"ready" | "downloadable" | "unavailable">
  /** Downloads and loads the model. Resolves to a function that lets go of it. */
  start?: (options: FilterPromptStartOptions) => Promise<() => void>
  /** The answer to a chat, as text. */
  generate: (
    messages: FilterPromptMessage[],
    options: { signal: AbortSignal },
  ) => Promise<string>
}

/* ------------------------------ Built into the browser ------------------------------ */

/** The part of the Prompt API used here; TypeScript's DOM types lack it. */
interface BuiltInSession {
  clone: (options?: { signal?: AbortSignal }) => Promise<BuiltInSession>
  prompt: (text: string, options?: { signal?: AbortSignal }) => Promise<string>
  destroy: () => void
}
interface BuiltInApi {
  availability: (
    options: object,
  ) => Promise<"available" | "downloading" | "downloadable" | "unavailable">
  create: (options: object) => Promise<BuiltInSession>
}

const builtInApi = () =>
  (globalThis as { LanguageModel?: BuiltInApi }).LanguageModel

const MAX_SESSIONS = 4
const LANGUAGES = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
}

/**
 * The model built into the browser (Chrome 148 and later on desktop). Nothing
 * leaves the device, and one download serves every site.
 */
export function builtInModel({
  name = "The browser's built-in AI",
  downloadSize = "~4 GB, shared by every site",
}: Partial<
  Pick<FilterPromptModel, "name" | "downloadSize">
> = {}): FilterPromptModel {
  // A session per table has read that table's columns; each question runs on
  // a copy of it, so no question sees the one before.
  interface Shared {
    session: Promise<BuiltInSession>
    /** Tables using it: the last one to leave ends it. */
    users: number
    listeners: Set<(fraction: number) => void>
    controller: AbortController
  }
  const sessions = new Map<string, Shared>()
  const close = (key: string, shared: Shared) => {
    void shared.session.then(session => session.destroy()).catch(() => {})
    if (sessions.get(key) === shared) sessions.delete(key)
  }
  const open = (messages: FilterPromptMessage[]): Shared => {
    const key = JSON.stringify(messages)
    const existing = sessions.get(key)
    if (existing) return existing
    const api = builtInApi()
    if (!api) throw new Error("No built-in AI here.")
    // New select options make a new key: let the oldest go.
    if (sessions.size >= MAX_SESSIONS) close(...[...sessions][0]!)
    const listeners: Shared["listeners"] = new Set()
    const controller = new AbortController()
    const session = api.create({
      ...LANGUAGES,
      initialPrompts: messages,
      signal: controller.signal,
      monitor: (target: EventTarget) =>
        target.addEventListener("downloadprogress", event =>
          listeners.forEach(listener =>
            listener((event as ProgressEvent).loaded),
          ),
        ),
    })
    const shared: Shared = { session, users: 0, listeners, controller }
    sessions.set(key, shared)
    session.catch(() => {
      if (sessions.get(key) === shared) sessions.delete(key)
    })
    return shared
  }

  return {
    name,
    downloadSize,
    availability: async () => {
      try {
        const state = await builtInApi()?.availability(LANGUAGES)
        if (state === "available") return "ready"
        return state === "downloadable" || state === "downloading"
          ? "downloadable"
          : "unavailable"
      } catch {
        return "unavailable"
      }
    },
    start: async ({ messages, onProgress, signal }) => {
      signal.throwIfAborted()
      const shared = open(messages)
      shared.users++
      shared.listeners.add(onProgress)
      let isDone = false
      const release = () => {
        if (isDone) return
        isDone = true
        shared.listeners.delete(onProgress)
        if (--shared.users > 0) return
        close(JSON.stringify(messages), shared)
        shared.controller.abort()
        // A new day or new options open a session no table started: the last
        // table to leave ends those too.
        if ([...sessions.values()].every(({ users }) => users === 0))
          sessions.forEach((left, key) => close(key, left))
      }
      signal.addEventListener("abort", release, { once: true })
      await shared.session
      return release
    },
    generate: async (messages, { signal }) => {
      const session = await (
        await open(messages.slice(0, -1)).session
      ).clone({ signal })
      try {
        return await session.prompt(messages.at(-1)!.content, { signal })
      } finally {
        session.destroy()
      }
    },
  }
}

/* ---------------------------------- A chat API --------------------------------- */

/**
 * Any OpenAI-style chat API: Ollama, LM Studio, vLLM, or your own server in
 * front of a hosted model. Never put a provider's API key in `headers`: the
 * browser shows it to every visitor. Point `url` at a route of yours that adds
 * the key.
 *
 * @example
 * chatApiModel({ url: "http://localhost:11434/v1/chat/completions", model: "qwen3:8b" })
 * chatApiModel({ url: "/api/filter-prompt" })
 */
export function chatApiModel({
  url,
  model,
  name = model ?? "AI",
  headers,
  body,
}: {
  /** The full address of the chat completions endpoint. */
  url: string
  /** Leave out when your server picks the model. */
  model?: string
  name?: string
  headers?: Record<string, string>
  /** Extra fields for the request, e.g. `{ reasoning_effort: "none" }`. */
  body?: Record<string, unknown>
}): FilterPromptModel {
  return {
    name,
    availability: async () => "ready",
    generate: async (messages, { signal }) => {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ model, messages, temperature: 0, ...body }),
        signal,
      })
      if (!response.ok) throw new Error(`${name} answered ${response.status}.`)
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[]
      }
      const text = data.choices?.[0]?.message?.content
      if (typeof text !== "string") throw new Error(`${name} sent no answer.`)
      return text
    },
  }
}
