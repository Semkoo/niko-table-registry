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
import { ArrowUpIcon, CornerDownRightIcon, SquareIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Progress } from "@/components/ui/progress"
import {
  AccuracyCard,
  DisclosureTrigger,
  CopyPromptButton,
  MessageItem,
} from "@/components/docs-chat/message-view"
import {
  MODEL_SIZE,
  isModelCached,
  startEngine,
  streamAnswer,
  canRunModel,
  type Engine,
} from "@/lib/docs-chat/engine"
import { GITHUB_REPO_URL } from "@/data/env"
import { filterPromptAccuracy as accuracy } from "@/data/filter-prompt-accuracy"
import { captureEvent } from "@/lib/analytics"
import { answerEvent, type Outcome } from "@/lib/docs-chat/answer-event"
import { feedbackReply } from "@/lib/docs-chat/feedback"
import {
  inventedNames,
  isLooping,
  proseOnly,
  startsCode,
  EXAMPLE_INTRO,
  trimLoop,
  type ChatMessage,
} from "@/lib/docs-chat/message"
import {
  ACCURACY_ANSWER,
  ACCURACY_QUESTION,
  MAX_QUESTION_CHARS,
  REFUSAL,
  STARTERS,
  clip,
  createRouter,
  forOurModel,
  isAccuracyQuestion,
  loadBundle,
} from "@/lib/docs-chat/router"

/**
 * The docs assistant, as pieces the page nests:
 *
 *   <DocsChat>
 *     <ChatLoading /> <ChatMessages /> <ChatFollowUps />
 *     <ChatForm /> <ChatStarters /> <ChatAccuracy /> <ChatModelNotice />
 *     <ChatDocsSearch /> <ChatAccuracy />   (when the model cannot run)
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
  // Once the model has run it is cached, so a retry after a GPU loss downloads nothing.
  const wasReady = useRef(false)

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
        wasReady.current = true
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
    loadBundle().then(
      async bundle => {
        if (!alive) return
        setRouter(createRouter(bundle))
        if (!(await canRunModel())) {
          if (alive) setMode("search")
          return
        }
        if (!alive) return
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
      const track = (
        outcome: Outcome,
        answer: Parameters<typeof answerEvent>[1] = {},
        invented: string[] = [],
      ) =>
        captureEvent(
          "ask_ai_answered",
          answerEvent(
            outcome,
            answer,
            invented,
            history.filter(m => m.role === "user").map(m => m.content),
          ),
        )
      if (isAccuracyQuestion(q)) {
        setMessages([
          ...history,
          {
            role: "assistant",
            content: ACCURACY_ANSWER,
            question: q,
            accuracy: true,
          },
        ])
        track("accuracy")
        setBusy(false)
        return
      }
      // Guardrail: a question that is not about Niko Table never reaches the model
      // (and never starts the download).
      const feedback = router.isFeedback(q)
      if (
        feedback ||
        !router.isOnTopic(q, !!engine.current || wasReady.current)
      ) {
        setMessages([
          ...history,
          {
            role: "assistant",
            content: feedback ? feedbackReply(GITHUB_REPO_URL) : REFUSAL,
            question: q,
            feedback,
          },
        ])
        track(feedback ? "feedback" : "refused")
        setBusy(false)
        return
      }
      // Update the streaming answer in place; sources stay.
      const patch = (content: string) =>
        setMessages(m => [...m.slice(0, -1), { ...m[m.length - 1], content }])
      let frame = 0
      let text = ""
      let looped = false
      let routed: ReturnType<typeof router.route> | undefined
      try {
        // A short follow-up ("and with sorting?") has no topic: search with the question before it.
        const lastQuestion = [...prior]
          .reverse()
          .find(m => m.role === "user")?.content
        // "Add search to the table" is short too, but it matches an example on its own.
        const query =
          lastQuestion && q.split(/\s+/).length < 6 && !router.route(q).example
            ? `${lastQuestion} ${q}`
            : q
        routed = router.route(query)
        const { system, docs, skill } = routed
        // "thanks!" after an example finds that example again: once is enough.
        const example =
          query !== q &&
          prior.some(m => m.example?.demo === routed?.example?.demo)
            ? undefined
            : routed.example
        const user = routed.user.replace(
          /QUESTION: .*$/s,
          () => `QUESTION: ${q}`,
        )
        // Sources show at once, before the model has said a word.
        setMessages([
          ...history,
          {
            role: "assistant",
            content: "",
            question: q,
            skill,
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
          track("stopped", { skill, example, sources: docs })
          return
        }
        const recent = prior.slice(-2).map(m => ({
          role: m.role,
          // The model copies what it sees: no code, and no "..." from a cut answer.
          content: clip(proseOnly(m.content), 400).replace(/\n\.\.\.$/, ""),
        }))
        for await (const chunk of streamAnswer(e, {
          ...forOurModel(
            { system, user },
            { example: !!example, onTopic: router.isOnTopic(q) },
          ),
          // A question that stands alone does better without the last answer to copy from.
          history: example && query === q ? [] : recent,
        })) {
          text += chunk
          if (example && startsCode(text) && proseOnly(text)) {
            // The example has the real code: stop before the model writes its own.
            void e.mlc.interruptGenerate()
            text = proseOnly(text)
            break
          }
          if (isLooping(text)) {
            // Stuck repeating itself: stop the model and keep the good part.
            void e.mlc.interruptGenerate()
            text = `${trimLoop(text)}\n\n…`
            looped = true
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
        const visible = example ? proseOnly(text) : text
        const invented = inventedNames(visible, router.known)
        // The example is correct and on screen, so a wrong explanation is worth less than none.
        if (invented.length && example) patch(EXAMPLE_INTRO)
        else if (invented.length)
          setMessages(m => [
            ...m.slice(0, -1),
            { ...m[m.length - 1], invented },
          ])
        track(
          looped ? "looped" : stopped.current ? "stopped" : "answered",
          { skill, example, sources: docs },
          invented,
        )
      } catch (err) {
        cancelAnimationFrame(frame)
        track(engine.current ? "failed" : "no_model", {
          skill: routed?.skill,
          example: routed?.example,
          sources: routed?.docs,
        })
        const reason = String((err as Error)?.message ?? err)
        // The GPU was lost (phones do this when memory runs low or the tab sleeps):
        // drop the dead model so the retry button starts a fresh one.
        const gpuLost = /disposed|device.*lost/i.test(reason)
        if (gpuLost) {
          engine.current?.dispose()
          engine.current = null
          starting.current = null
          setStatus("idle")
        }
        patch(
          gpuLost
            ? `${text}\n\nThe model stopped, usually because the phone ran low on graphics memory or the tab went to sleep. Tap the retry button to start it again.`.trim()
            : `${text}\n\nSomething went wrong: ${reason}`.trim(),
        )
      } finally {
        setBusy(false)
      }
    },
    [busy, messages, router, startModel],
  )

  // /ask#filter-prompt opens the test results.
  const isLinked = useRef(window.location.hash === "#filter-prompt")
  useEffect(() => {
    if (!isLinked.current || !router || mode === "checking") return
    isLinked.current = false
    void ask(ACCURACY_QUESTION)
  }, [ask, mode, router])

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
      <>
        <p role="alert" className="text-sm break-words text-destructive">
          Could not start the model: {error}
        </p>
        <ChatDocsSearch />
      </>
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
            className="h-auto rounded-full px-3 py-1.5 text-left whitespace-normal"
          >
            {q}
          </Button>
        </li>
      ))}
    </ul>
  )
}

/** Which model sets filters best, one closed line until opened. Needs no model, so every device gets it. */
export function ChatAccuracy() {
  const { messages } = useChat()
  if (messages.length) return null
  const [best] = accuracy.models
  return (
    <Collapsible>
      <DisclosureTrigger>
        Best for AI filters:{" "}
        <span className="font-medium text-foreground">{best.name}</span>,{" "}
        {best.requests} of {accuracy.requests} right
      </DisclosureTrigger>
      <CollapsibleContent className="pt-2">
        <AccuracyCard />
      </CollapsibleContent>
    </Collapsible>
  )
}

/** After an answer, like ChatGPT and Google AI Mode: a closing question and plain follow-up lines to tap. */
export function ChatFollowUps() {
  const { ask, messages, busy, router } = useChat()
  const last = messages.at(-1)
  const questions = useMemo(
    () =>
      busy || !router
        ? []
        : router.nextMoves(messages.filter(m => m.role === "assistant")),
    [busy, messages, router],
  )
  // The feedback reply already asks the reader to write something.
  if (last?.role !== "assistant" || last.feedback || !questions.length)
    return null
  return (
    <div className="flex flex-col gap-1 text-sm motion-safe:animate-in motion-safe:fade-in-0">
      <ul aria-label="Follow-up questions" className="divide-y">
        {questions.map(q => (
          <li key={q}>
            <Button
              variant="ghost"
              onClick={() => ask(q)}
              className="h-auto w-full justify-start gap-2 rounded-none px-1 py-3 text-left font-normal whitespace-normal text-muted-foreground hover:text-foreground"
            >
              <CornerDownRightIcon />
              {q}
            </Button>
          </li>
        ))}
      </ul>
    </div>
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
  const { ask, stop, busy, messages } = useChat()
  // /ask?q=... fills the box (a shared link or a browser search shortcut); the reader still presses Ask.
  const [input, setInput] = useState(() =>
    (new URLSearchParams(window.location.search).get("q") ?? "").slice(
      0,
      MAX_QUESTION_CHARS,
    ),
  )
  return (
    <form
      className="sticky bottom-0 z-30 -mx-1 bg-background/95 px-1 py-3 backdrop-blur"
      onSubmit={e => {
        e.preventDefault()
        if (busy) return // keep the draft: it cannot be sent until the answer ends
        ask(input)
        setInput("")
      }}
    >
      <InputGroup className="h-12 rounded-full">
        <InputGroupInput
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={
            messages.length ? "Ask a follow-up" : "Ask about Niko Table"
          }
          aria-label="Ask about Niko Table"
          maxLength={MAX_QUESTION_CHARS}
          className="min-w-0 pl-4"
        />
        <InputGroupAddon align="inline-end">
          {busy ? (
            <InputGroupButton
              variant="default"
              size="icon-sm"
              className="rounded-full"
              onClick={stop}
              aria-label="Stop"
            >
              <SquareIcon className="size-3 fill-current" />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              variant="default"
              size="icon-sm"
              className="rounded-full"
              disabled={!input.trim()}
              aria-label="Ask"
            >
              <ArrowUpIcon />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}

/** For browsers with no WebGPU: the same index, as plain search. */
export function ChatDocsSearch() {
  const { router, mode } = useChat()
  const [query, setQuery] = useState("")
  const results = useMemo(
    () => (query.trim() && router ? router.search(query) : []),
    [query, router],
  )
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {mode === "search"
          ? "The AI assistant needs a computer with WebGPU and enough graphics memory, so here is the docs search instead."
          : "The AI assistant did not start on this device. Search the docs here, or ask a question to try again."}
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
