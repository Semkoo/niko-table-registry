import { defineRouteMiddleware } from "@astrojs/starlight/route-data"
import { faqPages, faqSlug } from "@/data/faq"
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
  // A group is for the framework of its first page. Contributing is for both.
  const holdsOwn = (entry: Route["sidebar"][number]): boolean =>
    entry.type === "link"
      ? isOwn(entry) || pagePath(entry.href).startsWith("/contributing")
      : entry.entries.slice(0, 1).some(holdsOwn)
  route.sidebar = route.sidebar.filter(holdsOwn)
  const { prev, next } = route.pagination
  if (prev && !isOwn(prev)) route.pagination.prev = undefined
  if (next && !isOwn(next)) route.pagination.next = undefined
}

/**
 * A FAQ page renders its questions from data (faq.astro), so Starlight finds
 * no headings in the MDX. List the questions in "On this page" here.
 */
export const onRequest = defineRouteMiddleware(context => {
  const route = context.locals.starlightRoute
  const path = pagePath(context.url.pathname)
  keepFramework(route, path)
  const faq = faqPages[path]
  if (!faq) return
  route.toc?.items.push(
    ...faq.map(({ question }) => ({
      depth: 2,
      slug: faqSlug(question),
      text: question,
      children: [],
    })),
  )
})
