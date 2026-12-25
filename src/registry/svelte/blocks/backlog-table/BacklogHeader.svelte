<script lang="ts">
  /** The title, and how much of the backlog fits in the sprint. */
  import { Progress } from "#lib/components/ui/progress/index.js"
  import { CAPACITY, type Issue } from "./backlog-data.js"

  let {
    issues,
    below,
  }: {
    issues: Issue[]
    /** Keys of the issues that do not fit. */
    below: Set<string>
  } = $props()

  const pointsOf = (matches: (issue: Issue) => boolean) =>
    issues.filter(matches).reduce((sum, { estimate }) => sum + estimate, 0)
  const total = $derived(pointsOf(() => true))
  const done = $derived(pointsOf(({ status }) => status === "done"))
  const committed = $derived(pointsOf(({ key }) => !below.has(key)))
</script>

<div class="flex flex-col gap-3">
  <div class="flex flex-col gap-0.5">
    <h2 class="text-base font-semibold">Sprint backlog</h2>
    <p class="text-sm text-muted-foreground">
      {issues.length}
      {issues.length === 1 ? "issue" : "issues"} ·
      {total} points · {done} points done
    </p>
  </div>
  <div class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        <span class="font-medium tabular-nums">{committed}</span> of
        {CAPACITY} points fit this sprint
      </span>
      <span class={below.size ? "text-warning" : "text-muted-foreground"}>
        {below.size} below the line
      </span>
    </div>
    <Progress
      value={(committed / CAPACITY) * 100}
      aria-label={`${committed} of ${CAPACITY} points fit this sprint`}
      class="h-1.5 bg-muted"
    />
  </div>
</div>
