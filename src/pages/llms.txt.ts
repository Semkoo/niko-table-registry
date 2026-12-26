import type { APIRoute } from "astro"
import { getCollection } from "astro:content"
import { blocks } from "@/data/blocks"
import { svelteBlocks } from "@/data/svelte-blocks"
import { vueBlocks } from "@/data/vue-blocks"
import { reactSidebar, svelteSidebar, vueSidebar } from "@/data/sidebar"
import { type LlmsPage, pageLines, sidebarSections, slugPath } from "@/lib/llms"

export const GET: APIRoute = async ({ site }) => {
  const origin = (site ?? new URL("https://niko-table.com")).origin
  const docs = await getCollection("docs")
  const pages = new Map<string, LlmsPage>(
    docs.map(({ id, data }) => [
      slugPath(id),
      { path: slugPath(id), title: data.title, description: data.description },
    ]),
  )
  const listed = new Set<string>()
  const sections = [
    ...sidebarSections(reactSidebar, pages, origin, listed),
    "## Vue",
    ...sidebarSections(vueSidebar, pages, origin, listed, 3),
    "## Svelte",
    ...sidebarSections(svelteSidebar, pages, origin, listed, 3),
  ]
  const blockPages: LlmsPage[] = [
    {
      path: "/blocks",
      title: "Blocks",
      description: "Full, ready-to-copy screens built from Niko Table.",
    },
    ...blocks.map(({ name, title, description }) => ({
      path: `/blocks/${name}`,
      title,
      description,
    })),
    {
      path: "/vue/blocks",
      title: "Blocks for Vue",
      description: "Full, ready-to-copy screens for shadcn-vue.",
    },
    ...vueBlocks.map(({ name, title, description }) => ({
      path: `/vue/blocks/${name}`,
      title: `${title} for Vue`,
      description,
    })),
    {
      path: "/svelte/blocks",
      title: "Blocks for Svelte",
      description: "Full, ready-to-copy screens for shadcn-svelte.",
    },
    ...svelteBlocks.map(({ name, title, description }) => ({
      path: `/svelte/blocks/${name}`,
      title: `${title} for Svelte`,
      description,
    })),
  ]
  const more = [
    ...[...pages.values()].filter(page => !listed.has(page.path)),
    {
      path: "/ask",
      title: "Ask AI about Niko Table",
      description:
        "An AI assistant that runs in your browser and answers from these docs.",
    },
  ]

  const text = `# Niko Table

> Niko Table is a composable data table and editable data grid for React (shadcn/ui), Vue (shadcn-vue) and Svelte (shadcn-svelte), built on TanStack Table and Tailwind CSS. You install the code into your project with the shadcn CLI (shadcn-vue or shadcn-svelte for those) and own it. Each component reuses your own shadcn components, so tables follow your theme. Niko Table covers sorting, filtering, pagination, row selection and expansion, row context menus, column pinning, grouping and resizing, drag and drop, virtualization for 1,000,000 rows, infinite scroll, server-side data and URL state (nuqs in React). Niko Grid adds spreadsheet editing on top: keyboard navigation, clipboard, fill, undo and redo, typed cell editors and validation.

## Install

Add the registry to \`components.json\`, then install with the shadcn CLI:

\`\`\`json
"registries": {
  "@niko-table": "${origin}/r/{style}/{name}.json"
}
\`\`\`

\`\`\`bash
npx shadcn@latest add @niko-table/data-table
npx shadcn@latest add @niko-table/data-table-grid
\`\`\`

The CLI reads \`style\` in \`components.json\` and installs the matching build: Base UI (\`base-*\`, the default), Radix UI (\`new-york\`, \`radix-*\`), React Aria (\`aria-*\`) or UI SDK (\`ui-sdk-*\`, experimental). shadcn's old \`default\` style is not supported: set \`"style": "new-york"\` and re-add \`button\`, \`select\` and \`dropdown-menu\` with \`--overwrite\`.

Which \`Button\` do I import? Your own, from \`@/components/ui/\`, on every base.

Using Vue? The same table and grid are available for shadcn-vue (experimental): start at ${origin}/vue. Using Svelte? The same table and grid are available for shadcn-svelte (experimental): start at ${origin}/svelte. Every page here is for React, unless its address starts with /vue or /svelte.

Every page below is also in one file: [llms-full.txt](${origin}/llms-full.txt).

## Agent skills

Teach a coding assistant to set up, migrate and update these tables ([what each skill covers](${origin}/getting-started/skills)):

\`\`\`bash
npx skills add Semkoo/niko-table-registry
\`\`\`

${sections.join("\n\n")}

## Blocks

${pageLines(origin, blockPages)}

## More

${pageLines(origin, more)}
`
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
