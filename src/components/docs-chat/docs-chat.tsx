import { useRef, useState } from "react"
import type { ModelMessage } from "ai"
import { detectBackend, streamAnswer, type Backend } from "@/lib/docs-chat/engine"
import { retrieveContext } from "@/lib/docs-chat/retrieve"

interface Msg {
  role: "user" | "assistant"
  content: string
}

export function DocsChat() {
  const [backend] = useState<Backend>(() => detectBackend())
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const abort = useRef(false)

  if (backend === "unsupported") {
    return (
      <p className="text-sm">
        Your browser can't run the local assistant (needs Chrome/Edge or WebGPU).
        Use the search bar or browse the docs instead.
      </p>
    )
  }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const q = input.trim()
    if (!q || busy) return
    setInput("")
    setBusy(true)
    abort.current = false
    const history: Msg[] = [...messages, { role: "user", content: q }]
    setMessages([...history, { role: "assistant", content: "" }])
    try {
      const context = await retrieveContext(q)
      const modelMessages: ModelMessage[] = history.map((m, i) =>
        i === history.length - 1
          ? { role: "user", content: `Documentation context:\n${context || "(none found)"}\n\nQuestion: ${q}` }
          : { role: m.role, content: m.content },
      )
      let text = ""
      for await (const chunk of streamAnswer(backend, modelMessages, setProgress)) {
        if (abort.current) break
        text += chunk
        setProgress(null)
        setMessages([...history, { role: "assistant", content: text }])
      }
    } catch (err) {
      setMessages([...history, { role: "assistant", content: `Something went wrong: ${String(err)}` }])
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">
        Runs on your device ({backend === "prompt-api" ? "browser built-in model" : "WebLLM, first use downloads ~1 GB"}). Answers can be wrong; check the docs.
      </p>
      <ul className="flex flex-col gap-2" aria-live="polite">
        {messages.map((m, i) => (
          <li key={i} className={m.role === "user" ? "font-medium" : "whitespace-pre-wrap"}>
            {m.content}
          </li>
        ))}
      </ul>
      {progress !== null && <progress value={progress} max={1} aria-label="Loading model" />}
      <form onSubmit={send} className="flex gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="How do I add server-side pagination?"
          aria-label="Ask about Niko Table"
          className="border-input flex-1 rounded-md border px-3 py-2 text-sm"
        />
        <button type="submit" disabled={busy} className="rounded-md border px-3 py-2 text-sm">
          {busy ? "..." : "Ask"}
        </button>
      </form>
    </div>
  )
}
