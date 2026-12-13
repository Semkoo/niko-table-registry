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
  `Found a problem, or have an idea? Please tell us, it makes Niko Table better.

I only read the docs, so I cannot check the code or list bugs myself. Write it below and I will fill in a GitHub issue for you, or look at the [open issues](${repo}/issues) first.

Is something in your own table not working? Describe it here (for example "my filters reset when I change page") and I will look in the docs.`
