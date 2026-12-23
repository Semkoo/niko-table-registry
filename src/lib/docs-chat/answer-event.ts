import type { ChatMessage } from "./message"
import { ACCURACY_QUESTION, NEXT_MOVES, STARTERS } from "./router"

export type Outcome =
  | "answered"
  /** The model got stuck repeating itself and was cut off. */
  | "looped"
  | "stopped"
  | "failed"
  /** The model never started: the download was cancelled or broke. */
  | "no_model"
  | "refused"
  | "feedback"
  /** The test results of the AI filter prompt. */
  | "accuracy"

const OURS = new Set([
  ...STARTERS,
  ACCURACY_QUESTION,
  ...NEXT_MOVES.table,
  ...NEXT_MOVES.grid,
])

/**
 * What PostHog may know about one answer. The privacy policy promises that
 * nothing the reader types is sent: no question, no answer text, and no
 * made-up name the model copied from the reader.
 */
export function answerEvent(
  outcome: Outcome,
  answer: Pick<ChatMessage, "skill" | "example" | "sources">,
  invented: string[],
  typed: string[],
) {
  const question = typed.at(-1) ?? ""
  const all = typed.join("\n").toLowerCase()
  return {
    outcome,
    turn: typed.length,
    skill: answer.skill,
    example: answer.example?.demo,
    sources: answer.sources?.map(s => s.url),
    // Only our own wording, from a tapped suggestion.
    suggestion: OURS.has(question) ? question : undefined,
    invented_count: invented.length,
    invented: invented.filter(n => !all.includes(n.toLowerCase())),
  }
}
