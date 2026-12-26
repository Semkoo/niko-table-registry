import type { GetStaticPaths } from "astro"
import { getCollection } from "astro:content"
import { blocks } from "@/data/blocks"
import { svelteBlocks } from "@/data/svelte-blocks"
import { vueBlocks } from "@/data/vue-blocks"
import { frameworkOf } from "@/data/framework-switch"
import { generateOpenGraphImage } from "@/lib/generateOpenGraphImage"
import { ogSection } from "@/lib/og-image"

// One share image per docs page and block page; the home page keeps /og.webp.
export const getStaticPaths = (async () => {
  const docs = (await getCollection("docs"))
    .filter(entry => entry.id !== "index")
    .map(entry => ({ slug: entry.id, title: entry.data.title }))
  const pages = [
    ...docs,
    { slug: "blocks", title: "Blocks" },
    { slug: "ask", title: "Ask AI about Niko Table" },
    ...blocks.map(block => ({
      slug: `blocks/${block.name}`,
      title: block.title,
    })),
    { slug: "vue/blocks", title: "Blocks for Vue" },
    ...vueBlocks.map(block => ({
      slug: `vue/blocks/${block.name}`,
      title: `${block.title} for Vue`,
    })),
    { slug: "svelte/blocks", title: "Blocks for Svelte" },
    ...svelteBlocks.map(block => ({
      slug: `svelte/blocks/${block.name}`,
      title: `${block.title} for Svelte`,
    })),
  ]
  return pages.map(({ slug, title }) => ({
    params: { slug },
    props: { title },
  }))
}) satisfies GetStaticPaths

export function GET({
  params,
  props,
}: {
  params: { slug: string }
  props: { title: string }
}) {
  return generateOpenGraphImage({
    title: props.title,
    section: ogSection(params.slug),
    framework: frameworkOf(`/${params.slug}`),
  })
}
