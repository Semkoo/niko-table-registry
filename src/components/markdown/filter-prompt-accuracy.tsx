import { filterPromptAccuracy as accuracy } from "@/data/filter-prompt-accuracy"
import { cn } from "@/lib/utils"

const SCORES = [
  { label: "New requests", key: "requests" },
  { label: "Follow-ups", key: "followUps" },
] as const

// As wide as their share of the tests, so every mark is the same size.
const COLUMNS = "grid grid-cols-[40fr_12fr] gap-x-4 sm:gap-x-6"

/** One mark per test request: filled when the model set the right filters. */
function Marks({ right, total }: { right: number; total: number }) {
  return (
    <div className="flex h-4 gap-px sm:gap-0.5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "min-w-0 flex-1 rounded-[1px]",
            i < right ? "bg-primary" : "bg-foreground/15",
          )}
        />
      ))}
    </div>
  )
}

/** How often each model set the right filters, from src/data/filter-prompt-accuracy.ts. */
export function FilterPromptAccuracy() {
  return (
    <ul
      className="not-content flex list-none flex-col divide-y rounded-lg border bg-card p-0 text-card-foreground"
      aria-label="Correct filters by model"
    >
      {accuracy.models.map(model => (
        <li key={model.name} className="m-0 flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="m-0 text-sm font-medium">{model.name}</p>
            <p className="m-0 text-xs text-muted-foreground">
              {model.note}, {model.download}
            </p>
          </div>
          <dl className={cn("m-0", COLUMNS)}>
            {SCORES.map(({ label, key }) => (
              <div key={key} className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-col justify-between gap-x-2 sm:flex-row">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="m-0 text-xs font-medium tabular-nums">
                    {model[key]} of {accuracy[key]}
                  </dd>
                </div>
                <Marks right={model[key]} total={accuracy[key]} />
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  )
}
