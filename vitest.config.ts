import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { inlineAdaptersPlugin } from "./scripts/vite-base-variants.mjs"

const src = path.resolve(import.meta.dirname, "./src")
const radix = path.resolve(import.meta.dirname, "./registry-radix")
const uiSdk = path.resolve(import.meta.dirname, "./registry-ui-sdk")
const aria = path.resolve(import.meta.dirname, "./registry-aria")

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
/** Swapped by the UI SDK build; tested on recording stand-ins. */
const UI_SDK_PRIMITIVES = [
  "calendar",
  "checkbox",
  "command",
  "context-menu",
  "dropdown-menu",
  "popover",
  "select",
  "tooltip",
]

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    projects: [
      {
        extends: true,
        test: { name: "base", include: ["src/**/*.{test,spec}.{ts,tsx}"] },
        resolve: { alias: { "@": src } },
      },
      {
        // The Radix build: adapters written into the tests (render ->
        // asChild, scripts/inline-adapters.mjs) on stock shadcn Radix
        // components, so a broken transform fails `pnpm test`.
        extends: true,
        plugins: [inlineAdaptersPlugin("radix", { tagged: false })],
        test: {
          name: "radix",
          include: [
            "src/components/niko-table/__tests__/primitives-render.test.tsx",
          ],
        },
        resolve: {
          alias: [
            ...RADIX_UI.map(name => ({
              find: `@/components/ui/${name}`,
              replacement: `${radix}/__tests__/ui/${name}.tsx`,
            })),
            { find: "@", replacement: src },
          ],
        },
      },
      {
        // The UI SDK build's converting primitives. TZ west of UTC, so a day
        // shift in the calendar conversion fails.
        extends: true,
        test: {
          name: "ui-sdk",
          include: ["registry-ui-sdk/__tests__/**/*.test.tsx"],
          env: { TZ: "America/New_York" },
        },
        resolve: {
          alias: [
            ...UI_SDK_PRIMITIVES.flatMap(name => [
              {
                find: `@/components/niko-table/adapters/${name}`,
                replacement: `${uiSdk}/niko-table/adapters/${name}.tsx`,
              },
              {
                find: `@/components/ui/${name}`,
                replacement: `${uiSdk}/__tests__/ui/${name}.tsx`,
              },
            ]),
            { find: "@", replacement: src },
          ],
        },
      },
      {
        // The React Aria build's primitives on shadcn's React Aria components
        // (the docs previews' copies in src/previews/aria/ui).
        extends: true,
        test: {
          name: "aria",
          include: ["registry-aria/__tests__/**/*.test.tsx"],
        },
        resolve: {
          alias: [
            {
              find: /^@\/components\/niko-table\/adapters\/(.*)$/,
              replacement: `${aria}/niko-table/adapters/$1.tsx`,
            },
            {
              find: /^@\/components\/ui\/(.*)$/,
              replacement: `${src}/previews/aria/ui/$1.tsx`,
            },
            { find: "@", replacement: src },
          ],
        },
      },
    ],
  },
})
