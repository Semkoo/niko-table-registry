import type { StarlightUserConfig } from "@astrojs/starlight/types"

/**
 * The docs sidebar. Read by Starlight (astro.config.mts), by the generated
 * llms.txt (src/pages/llms.txt.ts) and by scripts/check-sidebar-slugs.mjs.
 * A page shows its own framework's groups only (src/route-data.ts).
 */
export const sidebar = [
  {
    label: "Getting Started",
    items: [
      { label: "Introduction", slug: "getting-started/introduction" },
      { label: "Installation", slug: "getting-started/installation" },
      {
        label: "Manual Installation",
        slug: "getting-started/manual-installation",
      },
      { label: "Components", slug: "getting-started/components" },
      { label: "Table or Grid?", slug: "getting-started/table-or-grid" },
      { label: "Performance", slug: "getting-started/performance" },
      { label: "How It Is Tested", slug: "getting-started/testing" },
      { label: "FAQ", slug: "getting-started/faq" },
      { label: "Skills", slug: "getting-started/skills" },
      { label: "Changelog", slug: "changelog" },
    ],
  },
  {
    label: "Niko Table",
    items: [
      { label: "Introduction", slug: "niko-table/introduction" },
      {
        label: "Components",
        slug: "niko-table/overview/components",
      },
      { label: "Core", slug: "niko-table/overview/core" },
      {
        label: "Filters",
        slug: "niko-table/overview/filters",
      },
      { label: "Hooks", slug: "niko-table/overview/hooks" },
      { label: "Library", slug: "niko-table/overview/lib" },
      { label: "Types", slug: "niko-table/overview/types" },
      { label: "Config", slug: "niko-table/overview/config" },
    ],
  },
  {
    label: "Examples",
    items: [
      { label: "Gallery", slug: "examples" },
      {
        label: "Getting Started",
        collapsed: true,
        items: [
          { label: "Simple Table", slug: "examples/simple-table" },
          { label: "Basic Table", slug: "examples/basic-table" },
          { label: "Search Table", slug: "examples/search-table" },
        ],
      },
      {
        label: "Row & Column Features",
        collapsed: true,
        items: [
          {
            label: "Row Selection",
            slug: "examples/row-selection-table",
          },
          {
            label: "Row Expansion",
            slug: "examples/row-expansion-table",
          },
          {
            label: "Row Context Menu",
            slug: "examples/row-context-menu-table",
          },
          { label: "Inline Edit", slug: "examples/inline-edit-table" },
          {
            label: "Column Pinning",
            slug: "examples/column-pinning-table",
          },
          { label: "Grouping", slug: "examples/grouping-table" },
          {
            label: "Column Resize",
            slug: "examples/column-resize-table",
          },
          { label: "Tree Table", slug: "examples/tree-table" },
        ],
      },
      {
        label: "Drag & Drop",
        collapsed: true,
        items: [
          { label: "Row DnD", slug: "examples/row-dnd-table" },
          { label: "Column DnD", slug: "examples/column-dnd-table" },
        ],
      },
      {
        label: "Layout & Presentation",
        collapsed: true,
        items: [
          { label: "Aside", slug: "examples/aside-table" },
          {
            label: "Virtualization",
            slug: "examples/virtualization-table",
          },
          {
            label: "Infinite Scroll",
            slug: "examples/infinite-scroll-table",
          },
          {
            label: "Infinite Scroll (Virtualized)",
            slug: "examples/infinite-scroll-virtualized-table",
          },
        ],
      },
      {
        label: "Filtering",
        collapsed: true,
        items: [
          {
            label: "Faceted Filter",
            slug: "examples/faceted-filter-table",
          },
          { label: "Advanced Filter", slug: "examples/advanced-table" },
          {
            label: "Advanced Inline Filter",
            slug: "examples/advanced-inline-table",
          },
          {
            label: "AI Filter (Experimental)",
            slug: "examples/filter-prompt-table",
          },
        ],
      },
      {
        label: "Server-Side & URL State",
        collapsed: true,
        items: [
          {
            label: "Advanced Filter + Nuqs",
            slug: "examples/advanced-nuqs-table",
          },
          { label: "Server-Side", slug: "examples/server-side-table" },
          {
            label: "Server-Side + Nuqs",
            slug: "examples/server-side-nuqs-table",
          },
          { label: "Drizzle ORM", slug: "examples/drizzle-orm" },
          {
            label: "Drizzle ORM + Nuqs",
            slug: "examples/drizzle-orm-nuqs",
          },
        ],
      },
    ],
  },
  {
    label: "Niko Grid",
    items: [
      { label: "Introduction", slug: "data-grid/introduction" },
      {
        label: "Components",
        slug: "data-grid/overview/components",
      },
      { label: "Core", slug: "data-grid/overview/core" },
      {
        label: "Filters",
        slug: "data-grid/overview/filters",
      },
      { label: "Hooks", slug: "data-grid/overview/hooks" },
      { label: "Library", slug: "data-grid/overview/lib" },
      { label: "Types", slug: "data-grid/overview/types" },
      { label: "Config", slug: "data-grid/overview/config" },
      { label: "API Reference", slug: "data-grid/api" },
    ],
  },
  {
    label: "Niko Grid Examples",
    items: [
      { label: "Gallery", slug: "data-grid/examples" },
      {
        label: "Basics",
        collapsed: true,
        items: [
          { label: "Basic Grid", slug: "examples/basic-grid" },
          { label: "Composed Grid", slug: "examples/composed-grid" },
          { label: "Cell Types", slug: "examples/cell-types-grid" },
        ],
      },
      {
        label: "Editing & Validation",
        collapsed: true,
        items: [
          { label: "Validation", slug: "examples/validation-grid" },
          {
            label: "Dynamic Columns",
            slug: "examples/dynamic-columns-grid",
          },
        ],
      },
      {
        label: "Saving",
        collapsed: true,
        items: [
          { label: "Persistence", slug: "examples/persistence-grid" },
          { label: "Server Side", slug: "examples/server-side-grid" },
        ],
      },
    ],
  },
  {
    label: "Contributing",
    items: [
      { label: "Introduction", slug: "contributing" },
      {
        label: "Component Request",
        slug: "contributing/component-request",
      },
      {
        label: "Feature Request",
        slug: "contributing/feature-request",
      },
      {
        label: "Contributing Code",
        slug: "contributing/contributing-code",
      },
      {
        label: "Documentation Guidelines",
        slug: "contributing/documentation-guidelines",
      },
    ],
  },
  {
    label: "Vue",
    items: [
      { label: "Introduction", slug: "vue" },
      { label: "Installation", slug: "vue/installation" },
      { label: "Manual Installation", slug: "vue/manual-installation" },
      { label: "Components", slug: "vue/components" },
      { label: "Functions and Types", slug: "vue/api" },
      { label: "Niko Grid", slug: "vue/data-grid/introduction" },
      { label: "Grid Components", slug: "vue/data-grid/components" },
      { label: "Grid Functions and Types", slug: "vue/data-grid/api" },
      { label: "Blocks", link: "/vue/blocks" },
    ],
  },
  {
    label: "Vue Examples",
    items: [
      { label: "Simple Table", slug: "vue/examples/simple-table" },
      { label: "Basic Table", slug: "vue/examples/basic-table" },
      { label: "Search Table", slug: "vue/examples/search-table" },
      { label: "Row Selection", slug: "vue/examples/row-selection-table" },
      { label: "Faceted Filter", slug: "vue/examples/faceted-filter-table" },
      { label: "Advanced Filters", slug: "vue/examples/advanced-table" },
      {
        label: "Inline Filters",
        slug: "vue/examples/advanced-inline-table",
      },
      { label: "Row Expansion", slug: "vue/examples/row-expansion-table" },
      { label: "Tree Table", slug: "vue/examples/tree-table" },
      { label: "Grouping", slug: "vue/examples/grouping-table" },
      { label: "Row Menu", slug: "vue/examples/row-context-menu-table" },
      { label: "Inline Edit", slug: "vue/examples/inline-edit-table" },
      { label: "Infinite Scroll", slug: "vue/examples/infinite-scroll-table" },
      { label: "Virtualization", slug: "vue/examples/virtualization-table" },
      {
        label: "Infinite Scroll (Virtualized)",
        slug: "vue/examples/infinite-scroll-virtualized-table",
      },
      { label: "Row DnD", slug: "vue/examples/row-dnd-table" },
      { label: "Column DnD", slug: "vue/examples/column-dnd-table" },
      { label: "Column Pinning", slug: "vue/examples/column-pinning-table" },
      { label: "Column Resize", slug: "vue/examples/column-resize-table" },
      { label: "Aside Table", slug: "vue/examples/aside-table" },
      { label: "Server-Side", slug: "vue/examples/server-side-table" },
      { label: "URL State", slug: "vue/examples/advanced-url-table" },
      {
        label: "Server-Side and URL",
        slug: "vue/examples/server-side-url-table",
      },
      { label: "Drizzle ORM", slug: "vue/examples/drizzle-orm" },
      {
        label: "Drizzle ORM and URL",
        slug: "vue/examples/drizzle-orm-url",
      },
      {
        label: "AI Filter Prompt",
        slug: "vue/examples/filter-prompt-table",
      },
      { label: "Basic Grid", slug: "vue/examples/basic-grid" },
      { label: "Cell Types", slug: "vue/examples/cell-types-grid" },
      { label: "Composed Grid", slug: "vue/examples/composed-grid" },
      { label: "Dynamic Columns", slug: "vue/examples/dynamic-columns-grid" },
      { label: "Persistence", slug: "vue/examples/persistence-grid" },
      { label: "Server-Side Grid", slug: "vue/examples/server-side-grid" },
      { label: "Validation Grid", slug: "vue/examples/validation-grid" },
    ],
  },
  {
    label: "Svelte",
    items: [
      { label: "Introduction", slug: "svelte" },
      { label: "Installation", slug: "svelte/installation" },
      { label: "Components", slug: "svelte/components" },
      { label: "Functions and Types", slug: "svelte/api" },
      { label: "Niko Grid", slug: "svelte/data-grid/introduction" },
      { label: "Grid Components", slug: "svelte/data-grid/components" },
      { label: "Grid Functions and Types", slug: "svelte/data-grid/api" },
    ],
  },
  {
    label: "Svelte Examples",
    items: [
      { label: "Simple Table", slug: "svelte/examples/simple-table" },
      { label: "Basic Table", slug: "svelte/examples/basic-table" },
      { label: "Search Table", slug: "svelte/examples/search-table" },
      { label: "Row Selection", slug: "svelte/examples/row-selection-table" },
      { label: "Faceted Filter", slug: "svelte/examples/faceted-filter-table" },
      { label: "Advanced Filters", slug: "svelte/examples/advanced-table" },
      {
        label: "Inline Filters",
        slug: "svelte/examples/advanced-inline-table",
      },
      { label: "Aside Table", slug: "svelte/examples/aside-table" },
      { label: "Row Expansion", slug: "svelte/examples/row-expansion-table" },
      { label: "Tree Table", slug: "svelte/examples/tree-table" },
      { label: "Grouping", slug: "svelte/examples/grouping-table" },
      { label: "Row Menu", slug: "svelte/examples/row-context-menu-table" },
      { label: "Inline Edit", slug: "svelte/examples/inline-edit-table" },
      {
        label: "Infinite Scroll",
        slug: "svelte/examples/infinite-scroll-table",
      },
      { label: "Virtualization", slug: "svelte/examples/virtualization-table" },
      {
        label: "Infinite Scroll (Virtualized)",
        slug: "svelte/examples/infinite-scroll-virtualized-table",
      },
      {
        label: "Column Pinning",
        slug: "svelte/examples/column-pinning-table",
      },
      { label: "Column Resize", slug: "svelte/examples/column-resize-table" },
      { label: "Basic Grid", slug: "svelte/examples/basic-grid" },
      { label: "Cell Types", slug: "svelte/examples/cell-types-grid" },
      { label: "Composed Grid", slug: "svelte/examples/composed-grid" },
      {
        label: "Dynamic Columns",
        slug: "svelte/examples/dynamic-columns-grid",
      },
      { label: "Persistence", slug: "svelte/examples/persistence-grid" },
      { label: "Server-Side Grid", slug: "svelte/examples/server-side-grid" },
      { label: "Validation Grid", slug: "svelte/examples/validation-grid" },
    ],
  },
] satisfies NonNullable<StarlightUserConfig["sidebar"]>
