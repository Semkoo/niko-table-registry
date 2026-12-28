import { type Question, QUESTIONS } from "./questions"

/** One saved answer (`results/<model>.json`). `text` is what the reader sees. */
export interface Answer {
  round: number
  q: string
  text: string
  /** Niko Table names in the answer that do not exist. */
  invented: string[]
  /** Got stuck repeating itself. */
  looped: boolean
  /** Milliseconds to the first word. */
  firstWord: number
}

const byQuestion = new Map(QUESTIONS.map(question => [question.q, question]))

/** `data-table-inline-filter` names the same thing as `DataTableInlineFilter`. */
const withComponentNames = (text: string) =>
  [
    text,
    ...(text.match(/\bdata-table(-[a-z]+)+/g) ?? []).map(name =>
      name.replace(/(^|-)([a-z])/g, (_, _dash, letter) => letter.toUpperCase()),
    ),
  ].join(" ")

const UNSURE = /\b(I am|I'm) (\*\*)?not sure\b|\bI only know Niko\b/i

/** Why an answer is wrong, or "" when it is on target. */
export function whyWrong(answer: Answer): string {
  const question = byQuestion.get(answer.q)
  if (!question) throw new Error(`Not a test question: ${answer.q}`)
  if (answer.looped) return "repeats itself"
  if (answer.invented.length) return "made-up name"
  if (!answer.text.trim()) return "empty"
  if (UNSURE.test(answer.text.slice(0, 200))) return "says not sure"
  const text = withComponentNames(answer.text)
  return question.must.every(pattern => pattern.test(text))
    ? ""
    : "misses the answer"
}

/** Does the text a model reads hold the answer? Patterns that only forbid a claim do not count. */
export const holdsAnswer = (question: Question, text: string) =>
  question.must
    .filter(pattern => !pattern.source.startsWith("^(?!"))
    .every(pattern => pattern.test(text))

export function scoreAnswers(answers: Answer[]) {
  const right = answers.filter(answer => !whyWrong(answer))
  const times = answers.map(answer => answer.firstWord).sort((a, b) => a - b)
  // The two middle times, or the middle one twice when the count is odd.
  const half = times.length / 2
  const median =
    ((times[Math.ceil(half) - 1] ?? 0) + (times[Math.floor(half)] ?? 0)) / 2
  const wrong: Record<string, number> = {}
  for (const answer of answers) {
    const why = whyWrong(answer)
    if (why) wrong[why] = (wrong[why] ?? 0) + 1
  }
  return {
    answers: answers.length,
    right: right.length,
    freshRight: right.filter(answer => byQuestion.get(answer.q)?.fresh).length,
    firstWord: `${(median / 1000).toFixed(1)}s`,
    wrong,
  }
}
