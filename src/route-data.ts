import { defineRouteMiddleware } from "@astrojs/starlight/route-data"
import { faq, faqSlug } from "@/data/faq"

/**
 * The FAQ page renders its questions from data (faq.astro), so Starlight finds
 * no headings in the MDX. List the questions in "On this page" here.
 */
export const onRequest = defineRouteMiddleware(context => {
  const route = context.locals.starlightRoute
  if (route.id !== "getting-started/faq") return
  route.toc?.items.push(
    ...faq.map(({ question }) => ({
      depth: 2,
      slug: faqSlug(question),
      text: question,
      children: [],
    })),
  )
})
