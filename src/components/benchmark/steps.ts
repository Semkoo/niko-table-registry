import type { StepKind } from "@/components/benchmark/measure"

export type View = "table" | "grid"

type Command = [name: string, value?: unknown]

export interface Step {
  id: string
  label: string
  kind: StepKind
  /** Scroll steps: the scroll position after `seconds` (`t` runs 0 to 1). */
  scrollTo?: (
    t: number,
    seconds: number,
    max: { top: number; left: number },
  ) => { top?: number; left?: number }
  /** Action steps: each command is timed on its own. */
  commands?: Command[]
  /** Untimed, to leave the table as it was. */
  after?: Command
}

export const VIEWS: Record<View, { label: string; demo: string }> = {
  table: { label: "Niko Table", demo: "niko-table/benchmark-table" },
  grid: { label: "Niko Grid", demo: "niko-table/benchmark-grid" },
}

const SHARED: Step[] = [
  {
    id: "scroll",
    label: "Scroll with the wheel",
    kind: "scroll",
    scrollTo: (_t, seconds) => ({ top: seconds * 2_000 }),
  },
  {
    id: "fling",
    label: "Fling the page",
    kind: "scroll",
    scrollTo: (_t, seconds) => ({ top: seconds * 40_000 }),
  },
  {
    id: "drag",
    label: "Drag the scrollbar to the end",
    kind: "scroll",
    scrollTo: (t, _seconds, max) => ({ top: t * max.top }),
  },
  {
    id: "sideways",
    label: "Scroll sideways",
    kind: "scroll",
    scrollTo: (t, _seconds, max) => ({
      top: 0,
      left: max.left * (1 - Math.abs(2 * t - 1)),
    }),
  },
  {
    id: "sort",
    label: "Sort a column",
    kind: "action",
    commands: [
      ["sort", "desc"],
      ["sort", "asc"],
      ["sort", "desc"],
    ],
    after: ["sort"],
  },
  {
    id: "filter",
    label: "Filter a column",
    kind: "action",
    commands: [
      ["filter", "Remote"],
      ["filter", "Active"],
      ["filter", "On leave"],
    ],
    after: ["filter"],
  },
  {
    id: "search",
    label: "Search every column",
    kind: "action",
    commands: [
      ["search", "olivia"],
      ["search", "berlin"],
      ["search", "sales"],
    ],
    after: ["search", ""],
  },
  {
    id: "select",
    label: "Select every row",
    kind: "action",
    commands: [
      ["select", true],
      ["select", false],
      ["select", true],
    ],
    after: ["select", false],
  },
]

const GRID_ONLY: Step[] = [
  {
    id: "edit",
    label: "Edit a cell",
    kind: "action",
    commands: [
      ["edit", "Ada"],
      ["edit", "Grace"],
      ["edit", "Katherine"],
    ],
  },
  {
    id: "paste",
    label: "Paste 1,000 cells",
    kind: "action",
    commands: [
      ["paste", "Ada"],
      ["paste", "Grace"],
      ["paste", "Katherine"],
    ],
  },
  {
    id: "undo",
    label: "Undo the paste",
    kind: "action",
    commands: [["undo"], ["redo"], ["undo"]],
  },
]

export const STEPS: Record<View, Step[]> = {
  table: SHARED,
  grid: [...SHARED, ...GRID_ONLY],
}
