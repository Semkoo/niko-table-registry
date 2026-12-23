/**
 * How often each model turned a plain-language request into the right filters
 * (`DataTableFilterPrompt`). Shown on /ask and the example page. One run per
 * model; update every row together, from the same test set.
 */
export const filterPromptAccuracy = {
  requests: 40,
  followUps: 12,
  models: [
    {
      name: "Qwen3.5 4B",
      note: "Default download",
      download: "~2.2 GB, once",
      requests: 37,
      followUps: 11,
    },
    {
      name: "Chrome's built-in AI",
      note: "Used first",
      download: "~4 GB, if Chrome lacks it",
      requests: 34,
      followUps: 12,
    },
    {
      name: "Qwen3.5 2B",
      note: "Smaller download",
      download: "~1.1 GB, once",
      requests: 33,
      followUps: 9,
    },
  ],
} as const
