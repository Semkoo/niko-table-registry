import type {
  Module,
  PreviewModules,
} from "@/components/markdown/live-preview/base-preview"

/*
 * Every preview file. Base UI is the plain file, loaded with the page. The
 * other bases' copies (variant-modules.ts) load only when a reader picks one:
 * their map lists every chunk, too heavy for a reader who never switches.
 * The server only renders Base UI, so it skips them.
 */
const others = () =>
  import.meta.env.SSR
    ? Promise.reject(new Error("Only Base UI renders on the server"))
    : import("@/components/markdown/live-preview/variant-modules")

export const EXAMPLE_MODULES: PreviewModules = {
  base: import.meta.glob<Module>(
    "../../../registry/bases/base/examples/niko-table/*.tsx",
  ),
  others: () => others().then(m => m.EXAMPLE_VARIANTS),
}

/** Each block's entry file (`<name>/<name>.tsx`); the block page shows it in an iframe. */
export const BLOCK_MODULES: PreviewModules = {
  base: import.meta.glob<Module>("../../../registry/bases/base/blocks/*/*.tsx"),
  others: () => others().then(m => m.BLOCK_VARIANTS),
}

export const exampleFile = (demo: string) =>
  `../../../registry/bases/base/examples/${demo}.tsx`

export const blockFile = (name: string) =>
  `../../../registry/bases/base/blocks/${name}/${name}.tsx`
