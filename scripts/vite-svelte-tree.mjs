/**
 * Vite plugin for the Svelte previews: `#lib/*`, which only the Svelte tree
 * imports, is the Svelte files, as in its tests.
 */
import { svelteAliases } from "../registry-svelte/aliases.ts"

export const svelteTree = () => ({
  name: "niko-table:svelte-tree",
  config: () => ({ resolve: { alias: svelteAliases } }),
})
