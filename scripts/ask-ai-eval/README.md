# How we test Ask AI

[Ask AI](https://niko-table.com/ask) answers questions about Niko Table with a small model that runs in your browser. This folder holds the whole test: the questions, the rules, the script and every answer.

## Results, 28 December 2026

50 questions, asked 3 times each, on an M5 Pro Mac.

| Model                  | On target  | Old questions | New questions | Download | First word |
| ---------------------- | ---------- | ------------- | ------------- | -------- | ---------- |
| Qwen3.5 4B             | 104 of 150 | 72 of 90      | 32 of 60      | ~2.4 GB  | 4.3s       |
| Qwen3.5 2B (used here) | 91 of 150  | 71 of 90      | 20 of 60      | ~1.1 GB  | 2.0s       |
| Qwen3.5 0.8B           | 50 of 150  | 39 of 90      | 11 of 60      | ~0.5 GB  | 1.3s       |

We improved the docs search using the 30 old questions, so they are the easier ones. The 20 new questions were written for this test. They are the better guide to a question we have never seen.

## What we learned

1. **Finding the right docs page matters most.** For 41 questions, the model was given text with the answer in it. For the other 9, all of them new, it was not.

   | Model        | Answer was in the text | Answer was not |
   | ------------ | ---------------------- | -------------- |
   | Qwen3.5 4B   | 102 of 123             | 2 of 27        |
   | Qwen3.5 2B   | 89 of 123              | 2 of 27        |
   | Qwen3.5 0.8B | 47 of 123              | 3 of 27        |

2. **A bigger model helps less.** The 4B got 13 more answers right than the 2B. It is twice the download and takes twice as long to start, so Ask AI runs the 2B.
3. **The 0.8B is too small.** It was on target one time in three.
4. **Models rarely admit they do not know.** Without the answer in front of them, the 2B and the 4B mostly guessed.

## How it works

- Every question goes through the same docs search, prompt and settings as the real page (`src/lib/docs-chat`).
- An answer is **on target** when it names the correct part of Niko Table, makes no names up, does not get stuck repeating itself and does not say it is unsure. The rules are in `score.ts`, and what each answer has to name is in `questions.ts`.
- The questions and rules were committed before the models ran, and no question or answer was left out.
- We added the "answer was in the text" comparison after seeing the results. It uses the same answer keys and changes no score.

## What the scores do not tell you

- On target does not mean fully correct. The rules look for names, so other details in an answer can be wrong.
- Some answers were marked wrong too strictly. The rules expect `DataTablePagination`, for example, but `TablePagination` also exists. This cost the 2B about 11 answers and the 4B about 4. We kept the rules as they were.
- It is one computer, one language and first questions only, not follow-ups.
- The first scores we showed (74 of 90 for the 2B) came from an easier test: it left out questions the docs search could not answer.

## Run it yourself

You need a computer with WebGPU and about 4 GB of downloads. It took us about an hour.

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
node scripts/ask-ai-eval/run.mjs
```

The answers are saved in `results/`. Models do not answer the same way every time, so expect slightly different scores.
