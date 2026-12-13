/** Turns a chat question into a prefilled GitHub issue. The reader reviews and submits it; nothing is sent for them. */

export type IssueKind = "bug" | "feature"

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}…` : text

const MAX_URL = 7500 // GitHub refuses links over about 8,000 characters

export function issueUrl(
  repo: string,
  kind: IssueKind,
  {
    question,
    answer,
    details,
  }: { question: string; answer?: string; details?: string },
): string {
  const own = details?.trim()
  const build = (share: number) => {
    const body = [
      own && clip(own, 2000 * share),
      `I asked the docs assistant (/ask): ${clip(question, 500 * share)}`,
      answer && `It answered:\n\n${clip(answer, 1200 * share)}`,
      !own && (kind === "bug" ? "What went wrong: " : "What I would like: "),
    ]
      .filter(Boolean)
      .join("\n\n")
    // Field names are the `id`s in .github/ISSUE_TEMPLATE/*.yaml.
    const params = new URLSearchParams(
      kind === "bug"
        ? { template: "bug_report.yaml", "bug-description": body }
        : { template: "feature_request.yaml", "feature-description": body },
    )
    return `${repo}/issues/new?${params}`
  }
  // One non-Latin character takes up to 9 in a URL, so cut more until it fits.
  let share = 1
  while (build(share).length > MAX_URL) share /= 2
  return build(share)
}

export const feedbackReply = (repo: string) =>
  `Tell us about it. Your report makes Niko Table better.

1. Look at the [open issues](${repo}/issues) to see if it is already there.
2. Write what happened, or your idea, in the box below.
3. Press a button. GitHub opens with your text filled in, and you submit it there.

I only read the docs, so I cannot list bugs myself. If your own table is not working, tell me what it does (for example "my filters reset when I change page") and I will look in the docs.`
