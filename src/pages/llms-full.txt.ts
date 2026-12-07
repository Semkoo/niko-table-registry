import type { APIRoute } from "astro"
import { getCollection } from "astro:content"
import { mdxToMarkdown, slugPath } from "@/lib/llms"

export const GET: APIRoute = async ({ site }) => {
  const origin = (site ?? new URL("https://niko-table.com")).origin
  const docs = (await getCollection("docs")).sort((a, b) =>
    a.id.localeCompare(b.id),
  )
  const text = docs
    .map(({ id, data, body = "" }) => {
      const path = slugPath(id)
      const url = path === "/" ? `${origin}/` : `${origin}${path}`
      return `# ${data.title}\n\nURL: ${url}\n\n${data.description ? `> ${data.description}\n\n` : ""}${mdxToMarkdown(body).replaceAll("](/", `](${origin}/`)}`
    })
    .join("\n\n---\n\n")
  return new Response(
    `# Niko Table: full documentation\n\nEvery docs page as markdown. Index: ${origin}/llms.txt\n\nImports: in your own code, import shadcn components from \`@/components/ui/\`. Code copied from a Niko Table example keeps its imports (on React Aria and UI SDK some point at \`@/components/niko-table/adapters/\`, which is otherwise internal). Base UI and Radix installs have no \`adapters/\` folder.\n\n---\n\n${text}\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  )
}
