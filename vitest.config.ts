import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import { svelteTesting } from "@testing-library/svelte/vite"
import vue from "@vitejs/plugin-vue"
import { transformAsync } from "@babel/core"
import path from "node:path"
import { rewriteForBasePlugin } from "./scripts/vite-base-variants.mjs"
import { svelteAliases } from "./registry-svelte/aliases.ts"

const src = path.resolve(import.meta.dirname, "./src")
const radix = path.resolve(import.meta.dirname, "./registry-radix")

/** `@/components/niko-table/*` as `base`'s own tree (src/registry/bases/<base>). */
const tree = (base: string) => ({
  find: /^@\/components\/niko-table\/(.*)$/,
  replacement: `${src}/registry/bases/${base}/niko-table/$1`,
})

/** One `table` for every base: the previews have no copy of their own. */
const sharedTable = {
  find: "@/components/ui/table",
  replacement: `${src}/components/ui/table.tsx`,
}

/** Stock shadcn Radix components the Radix tests import (test-only). */
const RADIX_UI = [
  "button",
  "checkbox",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "popover",
  "sheet",
  "tooltip",
]
/** Runs the React Compiler on the table and its tests, as an app that turns it on does. */
const reactCompiler = {
  name: "react-compiler",
  enforce: "pre" as const,
  async transform(code: string, id: string) {
    if (
      !/\/(src\/registry\/bases|registry-base\/__tests__)\/.*\.tsx?$/.test(id)
    )
      return
    const result = await transformAsync(code, {
      filename: id,
      babelrc: false,
      configFile: false,
      sourceMaps: true,
      parserOpts: { plugins: ["typescript", "jsx"] },
      plugins: ["babel-plugin-react-compiler"],
    })
    return result?.code ? { code: result.code, map: result.map } : undefined
  },
}

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    projects: [
      {
        extends: true,
        test: {
          name: "base",
          include: [
            "src/**/*.{test,spec}.{ts,tsx}",
            "registry-base/__tests__/**/*.test.{ts,tsx}",
          ],
        },
        resolve: { alias: [tree("base"), { find: "@", replacement: src }] },
      },
      {
        // Base UI's tests again with the React Compiler on. A component that
        // reads a `column` or `row` without `useTableValue` shows old values
        // only here.
        extends: true,
        plugins: [reactCompiler],
        test: {
          name: "react-compiler",
          include: ["registry-base/__tests__/**/*.test.{ts,tsx}"],
        },
        resolve: { alias: [tree("base"), { find: "@", replacement: src }] },
      },
      {
        // The Radix code docs snippets show: the test rewritten as
        // scripts/rewrite-for-base.mjs does (render -> asChild) on stock
        // shadcn Radix components, so a broken transform fails `pnpm test`.
        // The Radix registry and previews use the hand-kept Radix tree.
        extends: true,
        plugins: [rewriteForBasePlugin("radix")],
        test: {
          name: "radix",
          include: ["registry-base/__tests__/triggers-render.test.tsx"],
        },
        resolve: {
          alias: [
            ...RADIX_UI.map(name => ({
              find: `@/components/ui/${name}`,
              replacement: `${radix}/__tests__/ui/${name}.tsx`,
            })),
            tree("base"),
            { find: "@", replacement: src },
          ],
        },
      },
      {
        // The React Aria tree on shadcn's React Aria components (the docs
        // previews' copies in src/previews/aria/ui).
        extends: true,
        test: {
          name: "aria",
          include: [
            "registry-aria/__tests__/**/*.test.tsx",
            "registry-base/__tests__/trimmed-features.test.tsx",
            "registry-base/__tests__/row-menu-latest.test.tsx",
          ],
        },
        resolve: {
          alias: [
            tree("aria"),
            sharedTable,
            {
              find: /^@\/components\/ui\/(.*)$/,
              replacement: `${src}/previews/aria/ui/$1.tsx`,
            },
            { find: "@", replacement: src },
          ],
        },
      },
      {
        // The UI SDK tree on shadcn's UI SDK components (the docs previews'
        // copies in src/previews/ui-sdk/ui). New York's TZ: a UTC parse of a
        // `yyyy-MM-dd` day lands on the day before.
        extends: true,
        test: {
          name: "ui-sdk",
          include: [
            "registry-ui-sdk/__tests__/**/*.test.tsx",
            "registry-base/__tests__/trimmed-features.test.tsx",
            "registry-base/__tests__/row-menu-latest.test.tsx",
          ],
          env: { TZ: "America/New_York" },
        },
        resolve: {
          alias: [
            tree("ui-sdk"),
            sharedTable,
            {
              find: /^@\/components\/ui\/(.*)$/,
              replacement: `${src}/previews/ui-sdk/ui/$1.tsx`,
            },
            { find: "@", replacement: src },
          ],
        },
      },
      {
        // The Vue tree on stock shadcn-vue components (src/previews/vue/ui).
        // Its own root config: the React plugin and setup stay out.
        plugins: [vue()],
        test: {
          name: "vue",
          environment: "jsdom",
          globals: true,
          setupFiles: ["./registry-vue/__tests__/setup.ts"],
          include: ["registry-vue/__tests__/**/*.test.ts"],
        },
        resolve: {
          alias: [
            {
              find: /^@\/components\/niko-table\/(.*)$/,
              replacement: `${src}/registry/vue/niko-table/$1`,
            },
            {
              find: /^@\/components\/ui\/(.*)$/,
              replacement: `${src}/previews/vue/ui/$1`,
            },
            { find: "@", replacement: src },
          ],
        },
      },
      {
        // The Svelte tree on stock shadcn-svelte components
        // (src/previews/svelte/ui). Its own root config, as Vue's.
        plugins: [svelte({ configFile: false }), svelteTesting()],
        test: {
          name: "svelte",
          environment: "jsdom",
          globals: true,
          setupFiles: ["./registry-svelte/__tests__/setup.ts"],
          include: ["registry-svelte/__tests__/**/*.test.ts"],
        },
        resolve: {
          alias: [...svelteAliases, { find: "@", replacement: src }],
        },
      },
    ],
  },
})
