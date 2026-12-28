import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { askAiScores as scores } from "@/data/ask-ai-scores"
import { MODEL_ID, MODEL_SIZE } from "@/lib/docs-chat/engine"
import { QUESTIONS } from "../../../scripts/ask-ai-eval/questions"
import { type Answer, scoreAnswers } from "../../../scripts/ask-ai-eval/score"

const result = (name: string) =>
  JSON.parse(readFileSync(`scripts/ask-ai-eval/results/${name}.json`, "utf8"))

it("has a score for the model /ask runs, so a new model is tested first", () => {
  const ours = scores.models.find(model => model.id === MODEL_ID)
  expect(ours?.download).toBe(MODEL_SIZE)
  expect(scores.questions).toBe(QUESTIONS.length)
  expect(scores.questions * scores.rounds).toBe(scores.answers)
})

it.each(scores.models)("shows what the saved answers of $name score", model => {
  const missed: string[] = result("missed-by-search")
  const answers: Answer[] = result(model.id).answers
  // One answer per question and round: a copy cannot hide a missing one.
  expect(new Set(answers.map(a => `${a.round} ${a.q}`)).size).toBe(
    scores.answers,
  )
  const all = scoreAnswers(answers)
  const withDocs = scoreAnswers(answers.filter(a => !missed.includes(a.q)))
  expect({
    answers: all.answers,
    right: all.right,
    firstWord: all.firstWord,
    withDocs: withDocs.answers,
    rightWithDocs: withDocs.right,
  }).toEqual({
    answers: scores.answers,
    right: model.right,
    firstWord: model.firstWord,
    withDocs: scores.withDocs,
    rightWithDocs: model.rightWithDocs,
  })
})
