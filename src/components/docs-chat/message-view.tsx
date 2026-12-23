import { memo, useEffect, useState } from "react"
import {
  BugIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  FlagIcon,
  LightbulbIcon,
  LinkIcon,
  Loader2Icon,
  RotateCwIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { FilterPromptAccuracy } from "@/components/markdown/filter-prompt-accuracy"
import { BasePreview } from "@/components/markdown/live-preview/base-preview"
import {
  EXAMPLE_MODULES,
  exampleFile,
} from "@/components/markdown/live-preview/preview-modules"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GITHUB_REPO_URL } from "@/data/env"
import { filterPromptAccuracy as accuracy } from "@/data/filter-prompt-accuracy"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { cn } from "@/lib/utils"
import { issueUrl, type IssueKind } from "@/lib/docs-chat/feedback"
import {
  copyTarget,
  parseBlocks,
  parseInline,
  proseOnly,
  EXAMPLE_INTRO,
  splitMessage,
  type ChatMessage,
} from "@/lib/docs-chat/message"

function Inline({ text }: { text: string }) {
  return parseInline(text).map((n, i) =>
    n.type === "code" ? (
      <code
        key={i}
        className="rounded bg-muted px-1 py-0.5 text-[0.85em] break-all"
      >
        {n.text}
      </code>
    ) : n.type === "bold" ? (
      <strong key={i}>{n.text}</strong>
    ) : n.type === "link" ? (
      <a key={i} href={n.href} className="underline underline-offset-2">
        {n.text}
      </a>
    ) : (
      n.text
    ),
  )
}

function Prose({ text }: { text: string }) {
  return parseBlocks(text).map((b, i) =>
    b.type === "h" ? (
      <p key={i} className="font-semibold">
        <Inline text={b.text} />
      </p>
    ) : b.type === "p" ? (
      <p key={i} className="break-words whitespace-pre-wrap">
        <Inline text={b.text} />
      </p>
    ) : b.type === "ul" ? (
      <ul key={i} className="list-disc space-y-1 pl-5">
        {b.items.map((t, j) => (
          <li key={j} className="break-words">
            <Inline text={t} />
          </li>
        ))}
      </ul>
    ) : (
      <ol key={i} start={b.start} className="list-decimal space-y-1 pl-5">
        {b.items.map((t, j) => (
          <li key={j} className="break-words">
            <Inline text={t} />
          </li>
        ))}
      </ol>
    ),
  )
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  const target = copyTarget({ lang, code })
  return (
    <div className="overflow-hidden rounded-md border bg-muted/40">
      <div className="flex items-center justify-between gap-2 border-b px-2 py-1">
        <span className="text-xs text-muted-foreground">{lang || "code"}</span>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => copyToClipboard(target.text)}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
          {isCopied ? "Copied" : target.label}
        </Button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs">
        <code>{code}</code>
      </pre>
    </div>
  )
}

// Each example's full source, fetched only when its Code tab opens.
const RAW = import.meta.glob<string>(
  "../../registry/bases/base/examples/niko-table/*.tsx",
  { query: "?raw", import: "default" },
)

function ExampleCode({ demo }: { demo: string }) {
  const [code, setCode] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const load = RAW[`../../registry/bases/base/examples/${demo}.tsx`]
    setFailed(false)
    void (load ? load() : Promise.resolve("// Source not found")).then(
      setCode,
      () => setFailed(true),
    )
  }, [demo, attempt])
  return failed ? (
    <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
      Could not load the code.
      <Button
        size="xs"
        variant="outline"
        onClick={() => setAttempt(n => n + 1)}
      >
        Try again
      </Button>
    </div>
  ) : code === null ? (
    <CodeSkeleton />
  ) : (
    <div className="max-h-[32rem] overflow-auto motion-safe:animate-in motion-safe:fade-in-0">
      <CodeBlock lang="tsx" code={code} />
    </div>
  )
}

// Indent and width of each placeholder line, so it reads as a component being written.
const CODE_LINES = [
  "w-40",
  "w-64",
  "w-56",
  "w-48",
  "ml-4 w-52",
  "ml-4 w-72 max-w-[70%]",
  "ml-8 w-60 max-w-[60%]",
  "ml-8 w-44",
  "ml-12 w-56 max-w-[50%]",
  "ml-8 w-24",
  "ml-4 w-20",
  "w-6",
]

/** A code-shaped placeholder, the Code tab's twin of TableSkeleton. Lines light up one after another. */
function CodeSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 rounded-md border bg-muted/40 p-3"
      aria-hidden
    >
      {CODE_LINES.map((line, i) => (
        <Skeleton
          key={i}
          className={cn("h-3 motion-reduce:animate-none", line)}
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  )
}

/** A table-shaped placeholder shown until the answer is done and the real table mounts. */
function TableSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton className="h-9 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-24" />
      </div>
      <div className="flex flex-col gap-2 rounded-md border p-3">
        <Skeleton className="h-5 w-full" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-full opacity-60" />
        ))}
      </div>
    </div>
  )
}

/** The docs example behind the answer: it runs, and its full code is one tab away. */
function ExampleCard({
  example,
  ready,
}: {
  example: NonNullable<ChatMessage["example"]>
  /** False while the answer is still being written: the preview and the code wait behind a skeleton. */
  ready: boolean
}) {
  return (
    <section
      className="flex min-w-0 flex-col gap-2 rounded-lg border p-3"
      aria-label="Working example"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium">Working example: {example.title}</p>
        <a
          href={example.url}
          className="text-xs text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground"
        >
          Open in docs
        </a>
      </div>
      {example.install && <CodeBlock lang="bash" code={example.install} />}
      <Tabs defaultValue="preview">
        <TabsList>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
        </TabsList>
        <TabsContent
          value="preview"
          // No vertical scroll box here: it would trap the mouse wheel and the page could not scroll past the card.
          className="min-w-0 overflow-x-auto overflow-y-clip rounded-md border p-3"
        >
          {ready ? (
            <BasePreview
              modules={EXAMPLE_MODULES}
              file={exampleFile(example.demo)}
            />
          ) : (
            <TableSkeleton />
          )}
        </TabsContent>
        <TabsContent value="code" className="min-w-0">
          {ready ? <ExampleCode demo={example.demo} /> : <CodeSkeleton />}
        </TabsContent>
      </Tabs>
    </section>
  )
}

function Sources({
  sources,
}: {
  sources: NonNullable<ChatMessage["sources"]>
}) {
  return (
    <ul
      className="flex flex-wrap gap-1.5"
      aria-label="Docs this answer is based on"
    >
      {sources.map(s => (
        <li key={s.url + s.heading} className="min-w-0">
          <a
            href={s.url}
            className="flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LinkIcon className="size-3 shrink-0" aria-hidden />
            <span className="truncate">
              {s.title}
              {s.heading ? `: ${s.heading}` : ""}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * What the assistant already did, shown while the model writes. The first two
 * steps are real and finished before the first word, so they tick at once and
 * only fade in one after another.
 */
function WorkSteps({
  message,
  writing,
  modelPercent,
}: {
  message: ChatMessage
  writing: boolean
  modelPercent?: number
}) {
  // Two sources can be sections of the same page.
  const pages = new Set(message.sources?.map(s => s.url)).size
  const rows = [
    pages
      ? `Searched the docs: ${pages} ${pages === 1 ? "page" : "pages"}`
      : null,
    message.example
      ? `Matched a working example: ${message.example.title}`
      : "No ready-made example for this question",
  ].filter((t): t is string => t !== null)
  return (
    <ol
      className="flex flex-col gap-1 text-xs text-muted-foreground"
      aria-hidden
    >
      {rows.map((text, i) => (
        <Step key={text} index={i}>
          <CheckIcon className="size-3.5 text-success" />
          {text}
        </Step>
      ))}
      <Step index={rows.length}>
        <Loader2Icon className="size-3.5 motion-safe:animate-spin" />
        {modelPercent !== undefined
          ? `Getting the model ready: ${modelPercent}%`
          : writing
            ? "Writing the explanation…"
            : "Reading the pages…"}
      </Step>
    </ol>
  )
}

function Step({
  index,
  children,
}: {
  index: number
  children: React.ReactNode
}) {
  return (
    <li
      className="flex items-center gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1"
      style={{ animationDelay: `${index * 120}ms`, animationFillMode: "both" }}
    >
      {children}
    </li>
  )
}

/** Stands in for the explanation until the first word arrives. */
function AnswerSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <Skeleton className="h-3.5 w-11/12" />
      <Skeleton className="h-3.5 w-9/12" />
      <Skeleton className="h-3.5 w-6/12" />
    </div>
  )
}

/** Copies the full prompt (rules, docs, question) so it can go to any other AI. */
export function CopyPromptButton({
  prompt,
}: {
  prompt: string | (() => string)
}) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  return (
    <Button
      size="xs"
      variant="ghost"
      onClick={() =>
        copyToClipboard(typeof prompt === "function" ? prompt() : prompt)
      }
      title="Copy the question with the matching docs, to paste into ChatGPT, Claude or any AI"
    >
      {isCopied ? <CheckIcon /> : <CopyIcon />}
      {isCopied ? "Copied" : "Copy prompt"}
    </Button>
  )
}

/** Opens GitHub's issue form with the question filled in. `ph-no-capture` keeps the question out of analytics. */
function IssueLink({
  kind,
  message,
  details,
  label,
  className,
  children,
}: {
  kind: IssueKind
  message: ChatMessage
  /** What the reader wrote in the feedback box. */
  details?: string
  /** Names the link when it shows only an icon. */
  label?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <a
      href={issueUrl(GITHUB_REPO_URL, kind, {
        question: message.question ?? "",
        answer: message.feedback ? undefined : message.content,
        details,
      })}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={`${label ? `${label}. ` : ""}Opens GitHub in a new tab. Issues are public: check the text before you submit.`}
      className={cn("ph-no-capture", className)}
    >
      {children}
    </a>
  )
}

/** The reader found a bug or has an idea: they write it here and it fills in the GitHub form. */
function FeedbackForm({ message }: { message: ChatMessage }) {
  const [details, setDetails] = useState("")
  const className = buttonVariants({ variant: "outline", size: "sm" })
  return (
    <div className="flex flex-col gap-2">
      <Textarea
        value={details}
        onChange={e => setDetails(e.target.value)}
        maxLength={2000}
        aria-label="Your bug or idea"
        placeholder="What happened, or what would you like? For example: the date filter resets when I change page."
        className="ph-no-capture min-h-24"
      />
      <div className="flex flex-wrap gap-2">
        <IssueLink
          kind="bug"
          message={message}
          details={details}
          className={className}
        >
          <BugIcon />
          Report a bug
        </IssueLink>
        <IssueLink
          kind="feature"
          message={message}
          details={details}
          className={className}
        >
          <LightbulbIcon />
          Suggest a feature
        </IssueLink>
      </div>
      <p className="text-xs text-muted-foreground">
        Opens GitHub with your text filled in. You check it and submit it there,
        and it is public.
      </p>
    </div>
  )
}

/** A quiet line that opens what is under it. Goes in a Collapsible. */
export function DisclosureTrigger({ children }: { children: React.ReactNode }) {
  return (
    <CollapsibleTrigger className="group -ml-1 flex items-center gap-1 rounded-md px-1 py-1 text-left text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      <ChevronRightIcon
        className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-90 motion-reduce:transition-none"
        aria-hidden
      />
      <span>{children}</span>
    </CollapsibleTrigger>
  )
}

/** The test results, with how they were made one tap away. */
export function AccuracyCard() {
  return (
    <section
      className="flex min-w-0 flex-col items-start gap-2"
      aria-label="Test results"
    >
      <div className="w-full">
        <FilterPromptAccuracy />
      </div>
      <Collapsible className="w-full">
        <DisclosureTrigger>How we tested</DisclosureTrigger>
        <CollapsibleContent>
          <ul className="list-disc space-y-1 pt-1 pl-6 text-muted-foreground">
            <li>
              {accuracy.requests} requests and {accuracy.followUps} follow-ups,
              in English, on three made-up tables. Follow-ups are asked with
              filters already on.
            </li>
            <li>
              One run per model on an M4 Max Mac. An answer counts only when it
              leaves exactly the right rows.
            </li>
            <li>
              The numbers are for filters, not for the answers in this chat.
            </li>
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}

/** A small model can make names up. These are checked against the docs and the source. */
function InventedWarning({ names }: { names: string[] }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-destructive/40 p-3 text-xs"
    >
      <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
      <span className="min-w-0 break-words">
        Do not copy this answer as is. The model made up{" "}
        {names.map((n, i) => (
          <span key={n}>
            {i > 0 && ", "}
            <code className="rounded bg-muted px-1 py-0.5 break-all">{n}</code>
          </span>
        ))}
        . Niko Table has nothing with{" "}
        {names.length === 1 ? "that name" : "those names"}.
      </span>
    </p>
  )
}

/** One chat turn. Memoized: while an answer streams, only its own item re-renders. */
export const MessageItem = memo(function MessageItem({
  message,
  streaming,
  modelPercent,
  onRegenerate,
}: {
  message: ChatMessage
  streaming: boolean
  /** Set only while this answer waits for the model to download or load. */
  modelPercent?: number
  onRegenerate?: () => void
}) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  if (message.role === "user") {
    return (
      <li className="mt-4 ml-auto max-w-[85%] scroll-mt-24 rounded-2xl bg-muted px-4 py-2.5 text-sm font-medium break-words first:mt-0">
        {message.content}
      </li>
    )
  }
  // A verified example below replaces the model's own, less reliable code.
  const content =
    message.example && message.content
      ? proseOnly(message.content) || (streaming ? "" : EXAMPLE_INTRO)
      : message.content
  const waiting = streaming && !content
  return (
    <li className="flex min-w-0 flex-col gap-4 text-sm leading-relaxed">
      {message.sources?.length ? <Sources sources={message.sources} /> : null}
      {streaming && (
        <WorkSteps
          message={message}
          writing={!waiting}
          modelPercent={modelPercent}
        />
      )}
      {waiting && <AnswerSkeleton />}
      {message.invented && <InventedWarning names={message.invented} />}
      {splitMessage(content).map((part, i) =>
        part.type === "code" ? (
          <CodeBlock key={i} lang={part.lang} code={part.code} />
        ) : (
          <Prose key={i} text={part.text} />
        ),
      )}
      {streaming && content && (
        <span
          aria-hidden
          className="-mt-1 inline-block h-4 w-1.5 bg-foreground/70 motion-safe:animate-pulse"
        />
      )}
      {message.example && (
        <ExampleCard example={message.example} ready={!streaming} />
      )}
      {message.accuracy && <AccuracyCard />}
      {message.feedback && <FeedbackForm message={message} />}
      {!streaming && message.content && !message.feedback && (
        <div className="-ml-1.5 flex items-center gap-0.5 text-muted-foreground">
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => copyToClipboard(content)}
            aria-label={isCopied ? "Copied" : "Copy answer"}
            title="Copy answer"
          >
            {isCopied ? <CheckIcon /> : <CopyIcon />}
          </Button>
          {onRegenerate && !message.accuracy && (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onRegenerate}
              aria-label="Regenerate"
              title="Regenerate"
            >
              <RotateCwIcon />
            </Button>
          )}
          <IssueLink
            kind="bug"
            message={message}
            label="Report a problem"
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          >
            <FlagIcon />
          </IssueLink>
          {message.prompt && <CopyPromptButton prompt={message.prompt} />}
        </div>
      )}
    </li>
  )
})
