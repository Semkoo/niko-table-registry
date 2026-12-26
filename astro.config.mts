import { defineConfig, envField } from "astro/config"
import starlight from "@astrojs/starlight"
import react from "@astrojs/react"
import svelte from "@astrojs/svelte"
import vue from "@astrojs/vue"
import sitemap from "@astrojs/sitemap"
import tailwindcss from "@tailwindcss/vite"
import starlightThemeBlack from "starlight-theme-black"
import { loadEnv } from "vite"
import { baseVariants } from "./scripts/vite-base-variants.mjs"
import { svelteTree } from "./scripts/vite-svelte-tree.mjs"
import { vueTree } from "./scripts/vite-vue-tree.mjs"
import { buildBundle } from "./scripts/build-ai-bundle.mjs"
import { cleanUrls } from "./scripts/clean-urls.mjs"
import { remarkBaseCode } from "./scripts/remark-base-code.mjs"
import { readLastmod } from "./scripts/sitemap-lastmod.mjs"
import { sidebar } from "./src/data/sidebar"

if (process.env.NODE_ENV == null) throw new Error("NODE_ENV is not set.")

const {
  GITHUB_REPO_URL = "https://github.com/Semkoo/niko-table-registry",
  DEPLOY_PRIME_URL = "http://localhost:4321",
  URL = "https://niko-table.com",
} = loadEnv(process.env.NODE_ENV, process.cwd(), "")

const SERVER_URL =
  process.env.NODE_ENV === "production" ? URL : DEPLOY_PRIME_URL

if (SERVER_URL === undefined) throw new Error("SERVER_URL is not set.")

const pageLastmod = readLastmod()

// https://astro.build/config
export default defineConfig({
  site: SERVER_URL,
  // Canonical URLs have no trailing slash: /examples/basic-table.
  // "preserve" writes each page as a flat file (examples/basic-table.html),
  // which Cloudflare Pages serves at /examples/basic-table. "file" would do the
  // same, but Starlight then prints ".html" in every sidebar and nav link.
  // The `/page/` and `/page.html` -> `/page` 301s are generated at build
  // (scripts/clean-urls.mjs).
  trailingSlash: "never",
  build: { format: "preserve", concurrency: 4 },
  redirects: {
    "/examples/all-features-grid": "/examples/composed-grid",
  },
  env: {
    schema: {
      GITHUB_REPO_URL: envField.string({
        context: "client",
        access: "public",
        default: "https://github.com/Semkoo/niko-table-registry",
      }),
      DEPLOY_PRIME_URL: envField.string({
        context: "client",
        access: "public",
        default: "http://localhost:4321",
      }),
      URL: envField.string({
        context: "client",
        access: "public",
        default: "https://niko-table.com",
      }),
    },
  },
  // Code blocks with shadcn imports show each base's code (before Expressive Code).
  markdown: { remarkPlugins: [remarkBaseCode] },
  integrations: [
    starlight({
      routeMiddleware: "./src/route-data.ts",
      components: {
        Head: "./src/components/overrides/head.astro",
        ContentPanel: "./src/components/overrides/content-panel.astro",
        Hero: "./src/components/overrides/hero.astro",
        PageTitle: "./src/components/overrides/page-title.astro",
        SiteTitle: "./src/components/overrides/site-title.astro",
        Sidebar: "./src/components/overrides/sidebar.astro",
        MobileMenuToggle: "./src/components/overrides/mobile-menu-toggle.astro",
        SocialIcons: "./src/components/overrides/social-icons.astro",
        Footer: "./src/components/overrides/footer.astro",
      },
      head: [
        // Add ICO favicon fallback for Safari.
        {
          tag: "link",
          attrs: {
            rel: "icon",
            href: "/favicon.ico",
          },
        },
        // Add dark mode favicon.
        {
          tag: "link",
          attrs: {
            rel: "icon",
            href: "/favicon-dark.svg",
            media: "(prefers-color-scheme: dark)",
            type: "image/svg+xml",
          },
        },
        // Add light mode favicon.
        {
          tag: "link",
          attrs: {
            rel: "icon",
            href: "/favicon.svg",
            media: "(prefers-color-scheme: light)",
            type: "image/svg+xml",
          },
        },
        // OG Images
        {
          tag: "meta",
          attrs: {
            property: "og:image",
            content: `${SERVER_URL}/og.webp`,
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image:secure_url",
            content: `${SERVER_URL}/og.webp`,
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image:width",
            content: "1200",
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image:height",
            content: "630",
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "twitter:image",
            content: `${SERVER_URL}/og.webp`,
          },
        },
      ],
      title: "Niko Table",
      editLink: {
        baseUrl: `${GITHUB_REPO_URL}/tree/main`,
      },
      logo: {
        dark: "./src/assets/logo/dark.svg",
        light: "./src/assets/logo/light.svg",
        replacesTitle: true,
      },
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: GITHUB_REPO_URL,
        },
      ],
      customCss: ["./src/styles/global.css"],
      sidebar,
      plugins: [
        starlightThemeBlack({
          // Render sidebar groups as <details> so nested `collapsed` groups fold.
          sidebar: { useDropdowns: true },
          navLinks: [
            {
              label: "Docs",
              link: "/getting-started/installation",
            },
            {
              label: "Table Examples",
              link: "/examples",
            },
            {
              label: "Grid Examples",
              link: "/data-grid/examples",
            },
            {
              label: "Blocks",
              link: "/blocks",
            },
            {
              label: "Contributing",
              link: "/contributing",
            },
            {
              label: "Ask AI",
              link: "/ask",
            },
          ],
        }),
      ],
    }),
    react(),
    // The live previews on the Vue pages.
    vue(),
    // And on the Svelte pages.
    svelte(),
    cleanUrls(),
    // Replaces Starlight's built-in sitemap so the noindex /view/ preview
    // frames stay out of it.
    sitemap({
      filter: page => !page.startsWith(`${SERVER_URL}/view/`),
      serialize: item => ({
        ...item,
        // `URL` is shadowed by the site URL from loadEnv above.
        lastmod: pageLastmod.get(new globalThis.URL(item.url).pathname),
      }),
    }),
  ],
  vite: {
    // Live previews on every base: `example.tsx?base=radix` runs that base's
    // own tree (scripts/vite-base-variants.mjs).
    plugins: [
      baseVariants({ repo: import.meta.dirname }),
      vueTree({ repo: import.meta.dirname }),
      svelteTree(),
      tailwindcss(),
      {
        // `pnpm dev` has no build step, so serve the docs index /ask needs from source.
        name: "ai-bundle-dev",
        configureServer(server) {
          server.middlewares.use("/ai-bundle.json", (_req, res) => {
            res.setHeader("content-type", "application/json")
            res.end(JSON.stringify(buildBundle()))
          })
        },
      },
    ],
    // Vite 8 (Rolldown) defaults CSS minification to the stricter lightningcss,
    // which rejects some valid-in-browser selectors emitted by dependencies.
    // Keep esbuild (Astro 6 / Vite 7 behavior) to avoid breaking the build.
    // The docs assistant runs its model in src/workers/llm.worker.ts.
    worker: { format: "es" },
    build: {
      cssMinify: "esbuild",
    },
    ssr: {
      // FIXME: Once starlight supports Zod 4 we can probably remove this.
      // Zod should normally be imported from astro, but I want my code to use its own zod version to reflect the version used in the shadcn components.
      noExternal: ["zod"],
    },
  },
  output: "static",
})
