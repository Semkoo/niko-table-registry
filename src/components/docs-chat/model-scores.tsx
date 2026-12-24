import { ChevronRightIcon } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { askAiScores as scores } from "@/data/ask-ai-scores"
import { MODEL_ID } from "@/lib/docs-chat/engine"

const percent = (right: number) =>
  `${Math.round((right / scores.answers) * 100)}%`

/** How well each model answers questions about Niko Table: one closed line until opened. */
export function ModelScores() {
  const ours = scores.models.find(model => model.id === MODEL_ID)
  if (!ours) return null
  return (
    <Collapsible>
      <CollapsibleTrigger className="group -ml-1 flex items-center gap-1 rounded-md px-1 py-1 text-left text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <ChevronRightIcon
          className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-90 motion-reduce:transition-none"
          aria-hidden
        />
        <span>
          Runs <span className="font-medium text-foreground">{ours.name}</span>,{" "}
          {ours.right} of {scores.answers} on target
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 pt-2">
        <ul
          className="flex flex-col divide-y rounded-lg border bg-card text-card-foreground"
          aria-label="Answers on target by model"
        >
          {scores.models.map(model => (
            <li key={model.id} className="flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-xs text-muted-foreground">
                <span className="text-sm font-medium text-foreground">
                  {model.name}
                </span>
                <span>
                  {model.id === MODEL_ID ? "Used here, " : ""}
                  {model.download} download, first word in {model.firstWord}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/15"
                  aria-hidden
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: percent(model.right) }}
                  />
                </div>
                <span className="text-xs font-medium tabular-nums">
                  {model.right} of {scores.answers}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {scores.questions} questions about building tables and grids, asked{" "}
          {scores.rounds} times each, in English, on an M5 Pro Mac. An answer is
          on target when it names the correct part of Niko Table and no made-up
          ones; other details can still be wrong. The answer was always in the
          docs the model read.
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}
