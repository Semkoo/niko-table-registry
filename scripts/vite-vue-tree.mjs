/**
 * Vite plugin for the Vue previews: inside the Vue tree, `@/components/ui/*`
 * and `@/components/niko-table/*` are the Vue files. Everywhere else they stay
 * the React ones, so both run on one site.
 */
import { join, sep } from "node:path"

const TARGETS = {
  ui: "src/previews/vue/ui",
  "niko-table": "src/registry/vue/niko-table",
}

/** The Vue file an import in the Vue tree means, or undefined to leave it. */
export function vueTarget(repo, source, importer) {
  const inVueTree = ["src/registry/vue", "src/previews/vue"].some(dir =>
    importer?.startsWith(join(repo, dir) + sep),
  )
  const match = /^@\/components\/(ui|niko-table)\/(.+)$/.exec(source)
  return inVueTree && match
    ? join(repo, TARGETS[match[1]], match[2])
    : undefined
}

export function vueTree({ repo }) {
  return {
    name: "niko-table:vue-tree",
    enforce: "pre",
    resolveId(source, importer, options) {
      const target = vueTarget(repo, source, importer)
      return target
        ? this.resolve(target, importer, { ...options, skipSelf: true })
        : null
    },
  }
}
