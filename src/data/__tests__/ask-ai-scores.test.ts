import { expect, it } from "vitest"
import { askAiScores as scores } from "@/data/ask-ai-scores"
import { MODEL_ID, MODEL_SIZE } from "@/lib/docs-chat/engine"

it("has a score for the model /ask runs, so a new model is tested first", () => {
  const ours = scores.models.find(model => model.id === MODEL_ID)
  expect(ours?.download).toBe(MODEL_SIZE)
  expect(scores.questions * scores.rounds).toBe(scores.answers)
})
