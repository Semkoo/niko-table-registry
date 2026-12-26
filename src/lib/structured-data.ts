import { blocks } from "@/data/blocks"
import { svelteBlocks } from "@/data/svelte-blocks"
import { vueBlocks } from "@/data/vue-blocks"
import { exampleGallery } from "@/data/example-gallery"
import type { Crumb } from "@/lib/breadcrumbs"
import type { PageDates } from "@/lib/docs-dates"

const REPO_URL = "https://github.com/Semkoo/niko-table-registry"
const SITE_DESCRIPTION =
  "Composable data table and data grid components for React, Vue and Svelte (shadcn/ui, shadcn-vue, shadcn-svelte), built with TanStack Table. Copy source via the registry CLI."

/** Gallery pages and the pages they list, by path. */
export const galleries: Record<string, string[]> = {
  "/examples": galleryPaths(group => !group.startsWith("grid-")),
  "/data-grid/examples": galleryPaths(group => group.startsWith("grid-")),
  "/blocks": blocks.map(block => `/blocks/${block.name}`),
  "/vue/blocks": vueBlocks.map(block => `/vue/blocks/${block.name}`),
  "/svelte/blocks": svelteBlocks.map(block => `/svelte/blocks/${block.name}`),
}

// Grid groups are named grid-* (see src/data/example-gallery.ts).
function galleryPaths(inGallery: (group: string) => boolean) {
  return Object.entries(exampleGallery)
    .filter(([group]) => inGallery(group))
    .flatMap(([, items]) => items.map(item => `/examples/${item.slug}`))
}

export type PageInput = {
  /** Site origin with a trailing slash: "https://niko-table.com/". */
  site: string
  /** Page path: "/" or "/examples/basic-table". */
  path: string
  title: string
  description: string
  /** Absolute URL of the page's share image. */
  image: string
  /** BreadcrumbList trail, from getStructuredBreadcrumbs. Ignored on home. */
  crumbs: Crumb[]
  dates?: PageDates
  /** Questions shown on the page; adds a FAQPage node (answers are HTML). */
  faq?: ReadonlyArray<{ question: string; answer: string }>
}

/**
 * One JSON-LD @graph per page: the site's shared entities (organization,
 * website, software), each with a stable @id, and the page's own node,
 * which points at them by @id. Home is a WebPage, a gallery a CollectionPage
 * with an ItemList, and every other docs page a TechArticle.
 */
export function buildGraph(page: PageInput) {
  const { site } = page
  const abs = (path: string) => new URL(path, site).href
  const id = (name: string) => ({ "@id": `${site}#${name}` })
  const url = abs(page.path)
  const isHome = page.path === "/"
  const items = galleries[page.path]

  const shared = [
    {
      "@type": "Organization",
      ...id("org"),
      name: "Niko Table",
      url: site,
      logo: {
        "@type": "ImageObject",
        url: abs("/android-chrome-512x512.png"),
      },
      sameAs: [REPO_URL],
    },
    {
      "@type": "WebSite",
      ...id("website"),
      name: "Niko Table",
      description: SITE_DESCRIPTION,
      url: site,
      inLanguage: "en",
      publisher: id("org"),
    },
    {
      "@type": ["SoftwareSourceCode", "SoftwareApplication"],
      ...id("software"),
      name: "Niko Table",
      description: SITE_DESCRIPTION,
      url: site,
      codeRepository: REPO_URL,
      programmingLanguage: "TypeScript",
      runtimePlatform: ["React", "Vue", "Svelte"],
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      license: "https://opensource.org/licenses/MIT",
      isAccessibleForFree: true,
      keywords:
        "react data table, vue data table, svelte data table, shadcn/ui, shadcn-vue, shadcn-svelte, TanStack Table, data grid, virtualization, tailwind css",
      author: id("org"),
      publisher: id("org"),
    },
  ]

  const common = {
    "@id": `${url}#webpage`,
    url,
    description: page.description,
    inLanguage: "en",
    isPartOf: id("website"),
    about: id("software"),
    image: page.image,
  }

  if (isHome)
    return graph([
      ...shared,
      { "@type": "WebPage", ...common, name: page.title },
    ])

  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: page.crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.label,
      item: abs(crumb.href),
    })),
  }

  const pageNode = items
    ? {
        "@type": "CollectionPage",
        ...common,
        name: page.title,
        breadcrumb: { "@id": breadcrumb["@id"] },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: items.map((path, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: abs(path),
          })),
        },
      }
    : {
        "@type": "TechArticle",
        ...common,
        headline: page.title,
        mainEntityOfPage: url,
        author: id("org"),
        publisher: id("org"),
        breadcrumb: { "@id": breadcrumb["@id"] },
        ...(page.dates && {
          datePublished: page.dates.published,
          dateModified: page.dates.modified,
        }),
      }

  // Structured data answers are plain text: drop the tags, keep link text.
  const faqNode = page.faq && {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    isPartOf: { "@id": pageNode["@id"] },
    mainEntity: page.faq.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer.replace(/<[^>]+>/g, ""),
      },
    })),
  }
  return graph([...shared, pageNode, breadcrumb, ...(faqNode ? [faqNode] : [])])
}

function graph(nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes }
}
