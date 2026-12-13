import { streamText, type ModelMessage } from "ai"
import { browserAI, doesBrowserSupportBrowserAI } from "@browser-ai/core"
import { webLLM, doesBrowserSupportWebLLM } from "@browser-ai/web-llm"

export type Backend = "prompt-api" | "webllm" | "unsupported"

export const WEBLLM_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC"

export const SYSTEM_PROMPT = [
  "You are the Niko Table docs assistant.",
  "Niko Table is a shadcn-compatible React data table and data grid registry built on TanStack Table.",
  "Help users build tables. Install with: pnpm dlx shadcn@latest add @niko-table/data-table",
  "Answer ONLY from the provided documentation context. If it is not covered, say you are not sure and point to https://niko-table.com.",
  "Never invent props, components or file paths. Keep answers short and include a small TypeScript snippet when useful.",
].join("\n")

export function detectBackend(): Backend {
  if (typeof window === "undefined") return "unsupported"
  if (doesBrowserSupportBrowserAI()) return "prompt-api"
  if (doesBrowserSupportWebLLM()) return "webllm"
  return "unsupported"
}

export async function* streamAnswer(
  backend: Backend,
  messages: ModelMessage[],
  onProgress?: (fraction: number) => void,
): AsyncGenerator<string> {
  const model =
    backend === "prompt-api"
      ? browserAI()
      : webLLM(WEBLLM_MODEL, {
          initProgressCallback: report => onProgress?.(report.progress),
        })
  const result = streamText({ model, system: SYSTEM_PROMPT, messages })
  for await (const chunk of result.textStream) yield chunk
}
