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

/** The heading id of a question, shared by the page and its "On this page" list. */
export const faqSlug = (question: string) =>
  question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
