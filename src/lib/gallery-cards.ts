import { getEntry } from "astro:content"
import {
  exampleGallery,
  type ExampleGalleryGroup,
} from "@/data/example-gallery"
import { pageFor, type Framework } from "@/data/framework-switch"

/** React's example gallery with another framework's pages, in the same order. */
export async function galleryCards(
  framework: Exclude<Framework, "react">,
  group: ExampleGalleryGroup,
) {
  const cards = await Promise.all(
    exampleGallery[group].map(async ({ slug }) => {
      const react = `/examples/${slug}`
      const href = pageFor(framework, react)
      const page = href !== react && (await getEntry("docs", href.slice(1)))
      if (!page) return []
      // The card shows the page's first demo.
      const demo = page.body?.match(/<\w+Preview demo="([^"]+)"/)?.[1]
      if (!demo) throw new Error(`${href} has no preview`)
      return [{ href, demo, ...page.data }]
    }),
  )
  return cards.flat()
}
