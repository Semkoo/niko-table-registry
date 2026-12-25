import { defineRouteMiddleware } from "@astrojs/starlight/route-data"
import { faq, faqSlug } from "@/data/faq"
import { frameworkOf } from "@/data/framework-switch"
import { pagePath } from "@/lib/page-path"

type Route = Parameters<
  Parameters<typeof defineRouteMiddleware>[0]
>[0]["locals"]["starlightRoute"]

/** A page lists and leads to pages for its own framework only. */
function keepFramework(route: Route, path: string) {
  const own = frameworkOf(path)
  const isOwn = ({ href }: { href: string }) =>
    frameworkOf(pagePath(href)) === own
  route.sidebar = route.sidebar.filter(entry =>
    entry.type === "link"
      ? isOwn(entry)
      : entry.entries.some(child => child.type === "link" && isOwn(child)),
  )
  const { prev, next } = route.pagination
  if (prev && !isOwn(prev)) route.pagination.prev = undefined
  if (next && !isOwn(next)) route.pagination.next = undefined
}

/**
 * The FAQ page renders its questions from data (faq.astro), so Starlight finds
 * no headings in the MDX. List the questions in "On this page" here.
 */
export const onRequest = defineRouteMiddleware(context => {
  const route = context.locals.starlightRoute
  keepFramework(route, pagePath(context.url.pathname))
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
