/** Runs in the browser (see run.mjs): asks one model every question, as `ask` in docs-chat.tsx does for a first question. */
import { CreateMLCEngine } from "@mlc-ai/web-llm"
import { streamAnswer } from "../../src/lib/docs-chat/engine"
import {
  inventedNames,
  isLooping,
  proseOnly,
  startsCode,
} from "../../src/lib/docs-chat/message"
import {
  createRouter,
  forOurModel,
  REFUSAL,
} from "../../src/lib/docs-chat/router"
import { QUESTIONS } from "./questions"
import { type Answer, whyWrong } from "./score"

async function askAll(model: string, rounds: number): Promise<Answer[]> {
  const bundle = await fetch("/dist/ai-bundle.json")
  const router = createRouter(await bundle.json())
  const mlc = await CreateMLCEngine(model, {
    initProgressCallback: r => console.log("load", r.progress.toFixed(1)),
  })
  const answers: Answer[] = []
  for (let round = 1; round <= rounds; round++)
    for (const { q } of QUESTIONS) {
      const { system, user, example } = router.route(q)
      let text = ""
      let looped = false
      let firstWord = 0
      if (router.isOnTopic(q)) {
        await mlc.resetChat()
        const start = performance.now()
        const prompt = forOurModel(
          { system, user },
          { example: !!example, onTopic: true },
        )
        for await (const chunk of streamAnswer(
          { mlc, dispose() {} },
          { ...prompt, history: [] },
        )) {
          firstWord ||= Math.round(performance.now() - start)
          text += chunk
          // The page shows its own example instead of the model's code.
          if (example && startsCode(text) && proseOnly(text)) {
            void mlc.interruptGenerate()
            break
          }
          if (isLooping(text)) {
            void mlc.interruptGenerate()
            looped = true
            break
          }
        }
      } else text = REFUSAL
      if (example) text = proseOnly(text)
      const invented = inventedNames(text, router.known)
      const answer = { round, q, text, invented, looped, firstWord }
      answers.push(answer)
      console.log("answer", round, whyWrong(answer) || "on target", "|", q)
    }
  await mlc.unload()
  return answers
}

Object.assign(window, { askAll })
