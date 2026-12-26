/**
 * The questions on /getting-started/faq. The page and its FAQPage structured
 * data both render from this list, so they always match (test:seo checks it).
 * Answers are HTML: links and inline code only.
 */
export const faq = [
  {
    question: "Is Niko Table free?",
    answer:
      "Yes. Niko Table is MIT licensed, so you can use it in personal and commercial projects.",
  },
  {
    question: "Is Niko Table an npm package?",
    answer:
      'No. The shadcn CLI copies the source into your project, so you own the code and can change it. You still install its dependencies, such as <code>@tanstack/react-table</code>. See <a href="/getting-started/installation">Installation</a>.',
  },
  {
    question: "Which shadcn/ui bases does it support?",
    answer:
      "Base UI, Radix UI, React Aria and UI SDK (experimental). The <code>{style}</code> line in your <code>components.json</code> registries installs the build that matches your shadcn style.",
  },
  {
    question: "How many rows can it handle?",
    answer:
      'The home page stress tests load up to 1,000,000 rows on both the Table tab and the Grid tab, all in the browser. With virtual scrolling only the visible rows are in the DOM. For larger data, use server-side pagination. See <a href="/getting-started/performance">Performance</a> for measured numbers.',
  },
  {
    question: "Does it support server-side pagination, sorting and filtering?",
    answer:
      'Yes. The table sends one serializable request to your API, so it works with SQL, Prisma, Drizzle, Supabase, REST or GraphQL. See the <a href="/examples/server-side-table">Server-Side Table</a> and <a href="/examples/drizzle-orm">Drizzle ORM</a> examples.',
  },
  {
    question: "Can I keep filters and sorting in the URL?",
    answer:
      'Yes, with nuqs. See <a href="/examples/advanced-nuqs-table">Advanced Filter + Nuqs</a> and <a href="/examples/server-side-nuqs-table">Server-Side + Nuqs</a>.',
  },
  {
    question: "Should I use Niko Table or Niko Grid?",
    answer:
      'Use Niko Table when people read, filter and act on rows. Use Niko Grid when people type into cells like a spreadsheet. See <a href="/getting-started/table-or-grid">Table or Grid?</a>.',
  },
  {
    question: "Does it work with Next.js?",
    answer:
      "Yes. It works in any React project, including the Next.js App Router and Vite.",
  },
  {
    question: "Does it work with Vue or Svelte?",
    answer:
      'Yes, as experimental versions with the same table and grid. See <a href="/vue">Niko Table for Vue</a> (shadcn-vue, Vite and Nuxt) and <a href="/svelte">Niko Table for Svelte</a> (shadcn-svelte and SvelteKit).',
  },
  {
    question: "Which TanStack Table version does it use?",
    answer:
      "TanStack Table v9. You register only the features you use in <code>lib/data-table-features.ts</code>.",
  },
  {
    question: "Is it accessible?",
    answer:
      'It uses the accessible primitives of your shadcn base, keyboard-friendly menus and ARIA labels, and a browser test uses them with the keyboard only on every base. There is no third-party WCAG certification, so test complex tables in your own app. See <a href="/getting-started/testing">How it is tested</a>.',
  },
  {
    question: "How is Niko Table tested?",
    answer:
      'Every change runs type checks, unit tests and real browser tests on Base UI, Radix UI, React Aria and UI SDK. See <a href="/getting-started/testing">How it is tested</a> for each promise and the check behind it.',
  },
] as const

/** The same for the Vue docs, on /vue/getting-started/faq. */
export const vueFaq = [
  {
    question: "Is Niko Table free?",
    answer:
      "Yes. Niko Table is MIT licensed, so you can use it in personal and commercial projects.",
  },
  {
    question: "Is Niko Table for Vue an npm package?",
    answer:
      'No. The shadcn-vue CLI copies the source into your project, so you own the code and can change it. It also installs what the code needs, such as <code>@tanstack/vue-table</code>. See <a href="/vue/getting-started/installation">Installation</a>.',
  },
  {
    question: "Is the Vue version ready to use?",
    answer:
      'It is experimental: it has the same table, grid and blocks as the React version and passes its own tests, but its parts may still change. See <a href="/vue/getting-started/testing">How it is tested</a>.',
  },
  {
    question: "Which component library does it use?",
    answer:
      'Your own <a href="https://www.shadcn-vue.com">shadcn-vue</a> components, on Reka UI and Tailwind CSS 4. The table follows your theme.',
  },
  {
    question: "How many rows can it handle?",
    answer:
      'The <a href="/vue/examples/composed-grid">Composed Grid</a> example loads up to 1,000,000 rows in the browser. With virtual scrolling only the rows in view are drawn. For more rows, load them page by page from your server. See <a href="/vue/getting-started/performance">Performance</a>.',
  },
  {
    question: "Does it support server-side pagination, sorting and filtering?",
    answer:
      'Yes, with any API or database. See the <a href="/vue/examples/server-side-table">Server-Side Table</a> and <a href="/vue/examples/drizzle-orm">Drizzle ORM</a> examples.',
  },
  {
    question: "Can I keep filters and sorting in the URL?",
    answer:
      'Yes. See <a href="/vue/examples/advanced-url-table">Advanced Filter + URL</a> and <a href="/vue/examples/server-side-url-table">Server-Side + URL</a>.',
  },
  {
    question: "Should I use Niko Table or Niko Grid?",
    answer:
      'Use Niko Table when people read, filter and act on rows. Use Niko Grid when people type into cells like a spreadsheet. See <a href="/vue/getting-started/table-or-grid">Table or Grid?</a>.',
  },
  {
    question: "Does it work with Nuxt?",
    answer:
      "Yes, in Nuxt and in Vite. In Nuxt the server sends the right rows in the first HTML.",
  },
  {
    question: "Which TanStack Table version does it use?",
    answer:
      "TanStack Table v9. You choose which features to keep in <code>lib/data-table-features.ts</code>.",
  },
  {
    question: "Is it accessible?",
    answer:
      'It uses the accessible components of Reka UI and gives every control a name, and a browser test uses them with the keyboard only. There is no third-party WCAG certification, so test complex tables in your own app. See <a href="/vue/getting-started/testing">How it is tested</a>.',
  },
  {
    question: "What is different from the React version?",
    answer:
      'The names and the nesting are the same. Cells are slots, state is <code>v-model</code>, and callbacks are events. See <a href="/vue#if-you-know-the-react-version">the list</a>.',
  },
] as const

/** And for the Svelte docs, on /svelte/getting-started/faq. */
export const svelteFaq = [
  {
    question: "Is Niko Table free?",
    answer:
      "Yes. Niko Table is MIT licensed, so you can use it in personal and commercial projects.",
  },
  {
    question: "Is Niko Table for Svelte an npm package?",
    answer:
      'No. The shadcn-svelte CLI copies the source into your project, so you own the code and can change it. It also installs what the code needs, such as <code>@tanstack/svelte-table</code>. See <a href="/svelte/getting-started/installation">Installation</a>.',
  },
  {
    question: "Is the Svelte version ready to use?",
    answer:
      'It is experimental: it has the same table, grid and blocks as the React version and passes its own tests, but its parts may still change. See <a href="/svelte/getting-started/testing">How it is tested</a>.',
  },
  {
    question: "Which component library does it use?",
    answer:
      'Your own <a href="https://www.shadcn-svelte.com">shadcn-svelte</a> components, on Bits UI and Tailwind CSS 4. The table follows your theme.',
  },
  {
    question: "How many rows can it handle?",
    answer:
      'With virtual scrolling only the rows in view are drawn, and people can scroll up to a million rows in the browser. For more rows, load them page by page from your server. See <a href="/svelte/getting-started/performance">Performance</a>.',
  },
  {
    question: "Does it support server-side pagination, sorting and filtering?",
    answer:
      'Yes, with any API or database. See the <a href="/svelte/examples/server-side-table">Server-Side Table</a> and <a href="/svelte/examples/drizzle-orm">Drizzle ORM</a>.',
  },
  {
    question: "Can I keep filters and sorting in the URL?",
    answer:
      'Yes, with a small file you copy, and one for SvelteKit. See <a href="/svelte/examples/advanced-url-table">Advanced URL Table</a> and <a href="/svelte/examples/server-side-url-table">Server-Side URL Table</a>.',
  },
  {
    question: "Should I use Niko Table or Niko Grid?",
    answer:
      'Use Niko Table when people read, filter and act on rows. Use Niko Grid when people type into cells like a spreadsheet. See <a href="/svelte/getting-started/table-or-grid">Table or Grid?</a>.',
  },
  {
    question: "Does it work with SvelteKit?",
    answer:
      "Yes, in SvelteKit and in Vite. In SvelteKit the server sends the right rows in the first HTML.",
  },
  {
    question: "Which TanStack Table version does it use?",
    answer:
      "TanStack Table v9. You choose which features to keep in <code>lib/data-table-features.ts</code>.",
  },
  {
    question: "Is it accessible?",
    answer:
      'It uses the accessible components of Bits UI and gives every control a name, and a browser test uses them with the keyboard only. There is no third-party WCAG certification, so test complex tables in your own app. See <a href="/svelte/getting-started/testing">How it is tested</a>.',
  },
  {
    question: "What is different from the React version?",
    answer:
      'The names and the nesting are the same. Cells are snippets, state is <code>bind:</code>, and callbacks get the new value. See <a href="/svelte#if-you-know-the-react-version">the list</a>.',
  },
] as const

type Faq = ReadonlyArray<{ question: string; answer: string }>

/** The FAQ pages by address, for their contents list and structured data. */
export const faqPages: Record<string, Faq | undefined> = {
  "/getting-started/faq": faq,
  "/vue/getting-started/faq": vueFaq,
  "/svelte/getting-started/faq": svelteFaq,
}

/** The heading id of a question, shared by the page and its "On this page" list. */
export const faqSlug = (question: string) =>
  question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
