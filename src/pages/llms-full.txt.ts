import type { APIRoute } from "astro"
import { getCollection } from "astro:content"
import { llmsFullText } from "@/lib/llms"

export const GET: APIRoute = async ({ site }) => {
  const origin = (site ?? new URL("https://niko-table.com")).origin
  return new Response(await llmsFullText(await getCollection("docs"), origin), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
