import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  CopyPromptButton,
  MessageItem,
} from "@/components/docs-chat/message-view"
import {
  MODEL_SIZE,
  isModelCached,
  startEngine,
  streamAnswer,
  supportsWebGPU,
  type Engine,
} from "@/lib/docs-chat/engine"
import { GITHUB_REPO_URL } from "@/data/env"
import { feedbackReply } from "@/lib/docs-chat/feedback"
import {
  inventedNames,
  isLooping,
  trimLoop,
  type ChatMessage,
} from "@/lib/docs-chat/message"
import {
  MAX_QUESTION_CHARS,
  REFUSAL,
  clip,
  createRouter,
  loadBundle,
} from "@/lib/docs-chat/router"

/**
 * The docs assistant, as pieces the page nests:
 *
 *   <DocsChat>
 *     <ChatModelNotice /> <ChatLoading /> <ChatStarters />
 *     <ChatMessages /> <ChatForm />
 *     <ChatDocsSearch />        (shown instead when WebGPU is missing)
 *   </DocsChat>
 *
 * Each piece reads the shared state from context.
 */

type Mode = "checking" | "model" | "search" | "failed"
type Status = "idle" | "loading" | "ready" | "error"
type Router = ReturnType<typeof createRouter>

interface ChatState {
  mode: Mode
  status: Status
  cached: boolean
  progress: number
  error: string
  messages: ChatMessage[]
  busy: boolean
  router: Router | null
  ask: (question: string, base?: ChatMessage[]) => void
  regenerate: () => void
  stop: () => void
  cancelLoad: () => void
  startModel: () => void
}

const ChatContext = createContext<ChatState | null>(null)

function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error("Chat pieces must be inside <DocsChat>")
  return ctx
}

export function DocsChat({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("checking")
  const [router, setRouter] = useState<Router | null>(null)
  const [status, setStatus] = useState<Status>("idle")
  const [cached, setCached] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [busy, setBusy] = useState(false)
  const engine = useRef<Engine | null>(null)
  const starting = useRef<Promise<Engine | null> | null>(null)
  const startAbort = useRef<AbortController | null>(null)
  const stopped = useRef(false)

  const startModel = useCallback(() => {
    if (engine.current) return Promise.resolve(engine.current)
    if (starting.current) return starting.current
    setStatus("loading")
    setError("")
    const ctl = new AbortController()
    startAbort.current = ctl
    const p = startEngine(fraction => {
      if (!ctl.signal.aborted) setProgress(fraction)
    }, ctl.signal)
      .then(e => {
        engine.current = e
        setStatus("ready")
        return e
      })
      .catch(err => {
        if (ctl.signal.aborted) return null // the reader cancelled: cancelLoad already reset the state
        setStatus("error")
        setError(String(err?.message ?? err))
        return null
      })
      .finally(() => {
        if (startAbort.current === ctl) {
          starting.current = null
          startAbort.current = null
        }
      })
    starting.current = p
    return p
  }, [])

  useEffect(() => {
    let alive = true
    const gpu = supportsWebGPU()
    loadBundle().then(
      async bundle => {
        if (!alive) return
        setRouter(createRouter(bundle))
        if (!gpu) return setMode("search")
        setMode("model")
        const hit = await isModelCached()
        if (!alive) return
        setCached(hit)
        if (hit) void startModel() // already on this device: no download to ask about
      },
      err => {
        if (!alive) return
        setError(String(err?.message ?? err))
        setMode("failed")
      },
    )
    return () => {
      alive = false
      engine.current?.dispose()
    }
  }, [startModel])

  const cancelLoad = useCallback(() => {
    startAbort.current?.abort() // stops a download that has not finished
    startAbort.current = null
    engine.current?.dispose()
    engine.current = null
    starting.current = null
    setStatus("idle")
    setProgress(0)
  }, [])

  const stop = useCallback(() => {
    stopped.current = true
    void engine.current?.mlc.interruptGenerate()
  }, [])

  const ask = useCallback(
    async (question: string, base: ChatMessage[] = messages) => {
      const q = question.trim()
      if (!q || busy || !router) return
      setBusy(true)
      stopped.current = false
      const prior = base.filter(m => m.content)
      const history = [...prior, { role: "user" as const, content: q }]
      setMessages([...history, { role: "assistant", content: "" }])
      // Guardrail: a question that is not about Niko Table never reaches the model
      // (and never starts the download).
      const feedback = router.isFeedback(q)
      if (feedback || !router.isOnTopic(q, prior.length > 0)) {
        setMessages([
          ...history,
          {
            role: "assistant",
            content: feedback ? feedbackReply(GITHUB_REPO_URL) : REFUSAL,
            question: q,
            feedback,
          },
        ])
        setBusy(false)
        return
      }
      // Update the streaming answer in place; sources stay.
      const patch = (content: string) =>
        setMessages(m => [...m.slice(0, -1), { ...m[m.length - 1], content }])
      let frame = 0
      let text = ""
      try {
        // A short follow-up ("and with sorting?") has no topic: search with the question before it.
        const lastQuestion = [...prior]
          .reverse()
          .find(m => m.role === "user")?.content
        const query =
          q.split(/\s+/).length < 6 && lastQuestion ? `${lastQuestion} ${q}` : q
        const { system, user: routed, docs, example } = router.route(query)
        const user = routed.replace(/QUESTION: .*$/s, () => `QUESTION: ${q}`)
        // Sources show at once, before the model has said a word.
        setMessages([
          ...history,
          {
            role: "assistant",
            content: "",
            question: q,
            prompt: `${system}\n\n${user}`,
            sources: docs.map(d => ({
              title: d.title,
              heading: d.heading,
              url: d.url,
            })),
            example: example && {
              demo: example.demo,
              title: example.title,
              url: example.url,
              install: example.install,
            },
          },
        ])
        const e = await startModel()
        if (!e) throw new Error("The model did not start.")
        if (stopped.current) {
          // Stop was pressed while the model was starting.
          patch("(stopped)")
          return
        }
        const recent = prior
          .slice(-2)
          .map(m => ({ role: m.role, content: clip(m.content, 400) }))
        for await (const chunk of streamAnswer(e, {
          system,
          user,
          history: recent,
        })) {
          text += chunk
          if (isLooping(text)) {
            // Stuck repeating itself: stop the model and keep the good part.
            void e.mlc.interruptGenerate()
            text = `${trimLoop(text)}\n\n…`
            break
          }
          // One React update per frame, not per token.
          if (!frame)
            frame = requestAnimationFrame(() => {
              frame = 0
              patch(text)
            })
        }
        cancelAnimationFrame(frame)
        patch(text || (stopped.current ? "(stopped)" : "(no answer)"))
        // With an example, the model's own code is hidden: check only what the reader sees.
        const visible = example ? text.replace(/```[\s\S]*?(```|$)/g, "") : text
        const invented = inventedNames(visible, router.known)
        if (invented.length)
          setMessages(m => [
            ...m.slice(0, -1),
            { ...m[m.length - 1], invented },
          ])
      } catch (err) {
        cancelAnimationFrame(frame)
        patch(
          `${text}\n\nSomething went wrong: ${String((err as Error)?.message ?? err)}`.trim(),
        )
      } finally {
        setBusy(false)
      }
    },
    [busy, messages, router, startModel],
  )

  const regenerate = useCallback(() => {
    const i = messages.findLastIndex(m => m.role === "user")
    if (i >= 0) void ask(messages[i].content, messages.slice(0, i))
  }, [ask, messages])

  const value = useMemo<ChatState>(
    () => ({
      mode,
      status,
      cached,
      progress,
      error,
      messages,
      busy,
      router,
      ask,
      regenerate,
      stop,
      cancelLoad,
      startModel: () => void startModel(),
    }),
    [
      mode,
      status,
      cached,
      progress,
      error,
      messages,
      busy,
      router,
      ask,
      regenerate,
      stop,
      cancelLoad,
      startModel,
    ],
  )
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

/** Renders its children only in one mode: "model" (WebGPU), "search" (no WebGPU) or "failed". */
export function ChatWhen({
  mode,
  children,
}: {
  mode: Mode
  children: ReactNode
}) {
  return useChat().mode === mode ? <>{children}</> : null
}

export function ChatModelNotice() {
  const { status, cached, startModel, mode } = useChat()
  if (mode === "checking")
    return (
      <p className="text-sm text-muted-foreground">Loading the docs index…</p>
    )
  if (mode !== "model") return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">
        {MODEL_SIZE}{" "}
        {cached || status === "ready" ? "cached locally" : "one-time download"}{" "}
        • runs 100% in your browser
      </Badge>
      {status === "idle" && !cached && (
        <Button size="sm" variant="outline" onClick={startModel}>
          Download the model
        </Button>
      )}
      {status === "ready" && <Badge>Ready</Badge>}
    </div>
  )
}

export function ChatLoading() {
  const { status, cached, progress, cancelLoad, error } = useChat()
  const percent = Math.round(progress * 100)
  if (status === "error") {
    return (
      <p role="alert" className="text-sm text-destructive">
        Could not start the model: {error}
      </p>
    )
  }
  if (status !== "loading") return null
  return (
    <div className="flex flex-col gap-2">
      <Progress value={percent} aria-label="Model download progress" />
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs text-muted-foreground">
          <span aria-live="polite">
            {cached
              ? "Loading the model from this device."
              : `Downloading the model (${MODEL_SIZE}). This happens once.`}
          </span>{" "}
          <span className="tabular-nums">{percent}%</span>
        </p>
        <Button size="sm" variant="outline" onClick={cancelLoad}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

const STARTERS = [
  "Build a faceted filter table",
  "Set up server-side pagination with Nuqs",
  "Create an editable Niko Grid",
]

export function ChatStarters() {
  const { ask, busy, messages } = useChat()
  if (messages.length) return null
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Starter questions">
      {STARTERS.map(q => (
        <li key={q}>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => ask(q)}
            className="h-auto py-1.5 text-left whitespace-normal"
          >
            {q}
          </Button>
        </li>
      ))}
    </ul>
  )
}

export function ChatMessages() {
  const { messages, busy, regenerate, status, progress } = useChat()
  const list = useRef<HTMLUListElement>(null)
  const turns = useRef(0)

  // Like ChatGPT: a new question scrolls to the top of the view and the answer
  // grows below it. The page never chases the stream, so the reader can scroll freely.
  useEffect(() => {
    if (
      messages.length > turns.current &&
      messages.at(-1)?.role === "assistant"
    ) {
      const question = list.current?.children[messages.length - 2]
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      question?.scrollIntoView({
        block: "start",
        behavior: calm ? "auto" : "smooth",
      })
    }
    turns.current = messages.length
  }, [messages])

  if (!messages.length) return null
  const last = messages.length - 1
  return (
    <>
      <p role="status" className="sr-only">
        {busy ? "Answering…" : "Answer ready"}
      </p>
      <ul ref={list} className="flex flex-col gap-6" aria-busy={busy}>
        {messages.map((m, i) => (
          <MessageItem
            key={i}
            message={m}
            streaming={busy && i === last}
            modelPercent={
              busy && i === last && status === "loading"
                ? Math.round(progress * 100)
                : undefined
            }
            onRegenerate={!busy && i === last ? regenerate : undefined}
          />
        ))}
      </ul>
    </>
  )
}

export function ChatForm() {
  const { ask, stop, busy } = useChat()
  // /ask?q=... fills the box (a shared link or a browser search shortcut); the reader still presses Ask.
  const [input, setInput] = useState(() =>
    (new URLSearchParams(window.location.search).get("q") ?? "").slice(
      0,
      MAX_QUESTION_CHARS,
    ),
  )
  return (
    <form
      className="sticky bottom-0 z-30 -mx-1 flex gap-2 bg-background/95 px-1 py-3 backdrop-blur"
      onSubmit={e => {
        e.preventDefault()
        if (busy) return // keep the draft: it cannot be sent until the answer ends
        ask(input)
        setInput("")
      }}
    >
      <Input
        value={input}
        onChange={e => setInput(e.target.value)}
        placeholder="How do I add server-side pagination?"
        aria-label="Ask about Niko Table"
        maxLength={MAX_QUESTION_CHARS}
        className="min-w-0 flex-1"
      />
      {busy ? (
        <Button type="button" variant="outline" onClick={stop}>
          Stop
        </Button>
      ) : (
        <Button type="submit" disabled={!input.trim()}>
          Ask
        </Button>
      )}
    </form>
  )
}

/** For browsers with no WebGPU: the same index, as plain search. */
export function ChatDocsSearch() {
  const { router } = useChat()
  const [query, setQuery] = useState("")
  const results = useMemo(
    () => (query.trim() && router ? router.search(query) : []),
    [query, router],
  )
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        This browser cannot run the AI assistant (it needs WebGPU), so here is
        the docs search instead.
      </p>
      <Input
        type="search"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search the docs"
        aria-label="Search the docs"
      />
      {results.length > 0 && router && (
        <CopyPromptButton
          prompt={() => {
            const r = router.route(query)
            return `${r.system}\n\n${r.user}`
          }}
        />
      )}
      <ul className="flex flex-col gap-2">
        {results.map(d => (
          <li key={d.id} className="min-w-0 rounded-md border p-3">
            <a className="font-medium underline" href={d.url}>
              {d.title}: {d.heading || "Overview"}
            </a>
            <p className="text-xs break-words text-muted-foreground">
              {clip(d.text.replace(/\s+/g, " "), 160)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
