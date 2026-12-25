import { defineRouteMiddleware } from "@astrojs/starlight/route-data"
import { faq, faqSlug } from "@/data/faq"
import { isVuePage } from "@/data/frameworks"
import { pagePath } from "@/lib/page-path"

type Route = Parameters<
  Parameters<typeof defineRouteMiddleware>[0]
>[0]["locals"]["starlightRoute"]

/** React pages list and lead to React pages, Vue pages to Vue pages. */
function keepFramework(route: Route, path: string) {
  const isVue = isVuePage(path)
  const isOwn = ({ href }: { href: string }) =>
    isVuePage(pagePath(href)) === isVue
  const holdsOwn = (entry: Route["sidebar"][number]): boolean =>
    entry.type === "link" ? isOwn(entry) : entry.entries.some(holdsOwn)
  route.sidebar = route.sidebar.filter(holdsOwn)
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
