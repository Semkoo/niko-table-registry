/**
 * How well each model answers questions about Niko Table through the /ask
 * pipeline (docs search, prompt and settings), measured on 28 December 2026.
 * The questions, scoring rules, script and every answer are in
 * scripts/ask-ai-eval. A test compares these numbers with the saved answers.
 */
export const askAiScores = {
  questions: 50,
  rounds: 3,
  answers: 150,
  /** Answers to the questions whose answer was in the text the model read. */
  withDocs: 123,
  models: [
    {
      id: "Qwen3.5-4B-q4f16_1-MLC",
      name: "Qwen3.5 4B",
      download: "~2.4 GB",
      right: 104,
      rightWithDocs: 102,
      firstWord: "4.3s",
    },
    {
      id: "Qwen3.5-2B-q4f16_1-MLC",
      name: "Qwen3.5 2B",
      download: "~1.1 GB",
      right: 91,
      rightWithDocs: 89,
      firstWord: "2.0s",
    },
    {
      id: "Qwen3.5-0.8B-q4f16_1-MLC",
      name: "Qwen3.5 0.8B",
      download: "~0.5 GB",
      right: 50,
      rightWithDocs: 47,
      firstWord: "1.4s",
    },
  ],
} as const
