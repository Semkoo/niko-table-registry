/** What a user's `#lib` imports are in this repo. */
import { resolve } from "node:path"

const src = resolve(import.meta.dirname, "../src")

export const svelteAliases = [
  {
    find: /^#lib\/components\/niko-table\/(.*)$/,
    replacement: `${src}/registry/svelte/niko-table/$1`,
  },
  {
    find: /^#lib\/components\/ui\/(.*)$/,
    replacement: `${src}/previews/svelte/ui/$1`,
  },
  { find: /^#lib\/utils\.js$/, replacement: `${src}/previews/svelte/utils.ts` },
]
