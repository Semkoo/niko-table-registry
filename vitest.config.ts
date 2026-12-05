import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "node:path"

const src = path.resolve(import.meta.dirname, "./src")
const radix = path.resolve(import.meta.dirname, "./registry-radix")
const uiSdk = path.resolve(import.meta.dirname, "./registry-ui-sdk")
const aria = path.resolve(import.meta.dirname, "./registry-aria")

/** Swapped by the Radix build (scripts/build-registry-variants.mjs). */
const RADIX_PRIMITIVES = [
  "checkbox",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "popover",
  "sheet",
  "tooltip",
]
/** Stock shadcn Radix components the swapped primitives wrap (test-only). */
const RADIX_UI = [...RADIX_PRIMITIVES, "button"]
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
        // The Radix build's primitives (render -> asChild) on stock shadcn
        // Radix components, so a broken translator fails `pnpm test`.
        extends: true,
        test: {
          name: "radix",
          include: [
            "src/components/niko-table/__tests__/primitives-render.test.tsx",
            "registry-radix/__tests__/**/*.test.tsx",
          ],
        },
        resolve: {
          alias: [
            ...RADIX_PRIMITIVES.map(name => ({
              find: `@/components/niko-table/primitives/${name}`,
              replacement: `${radix}/niko-table/primitives/${name}.tsx`,
            })),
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
                find: `@/components/niko-table/primitives/${name}`,
                replacement: `${uiSdk}/niko-table/primitives/${name}.tsx`,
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
              find: /^@\/components\/niko-table\/primitives\/(.*)$/,
              replacement: `${aria}/niko-table/primitives/$1.tsx`,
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
