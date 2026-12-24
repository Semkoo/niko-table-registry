/**
 * How well each model answers questions about Niko Table through the /ask
 * pipeline (router, prompt and settings), measured in December 2026, before the
 * docs search learned to skip filler words. Every model gets the same questions
 * and rules; update every row together.
 */
export const askAiScores = {
  questions: 30,
  rounds: 3,
  answers: 90,
  models: [
    {
      id: "Qwen3.5-4B-q4f16_1-MLC",
      name: "Qwen3.5 4B",
      download: "~2.4 GB",
      right: 82,
      firstWord: "3.6s",
    },
    {
      id: "Qwen3.5-2B-q4f16_1-MLC",
      name: "Qwen3.5 2B",
      download: "~1.1 GB",
      right: 74,
      firstWord: "1.9s",
    },
    {
      id: "Qwen3.5-0.8B-q4f16_1-MLC",
      name: "Qwen3.5 0.8B",
      download: "~0.5 GB",
      right: 19,
      firstWord: "1.3s",
    },
  ],
} as const
