import type {
  Loaders,
  Module,
  VariantModules,
} from "@/components/markdown/live-preview/base-preview"

/*
 * Every preview file once more per base, with `?base=<b>`: compiled by
 * scripts/vite-base-variants.mjs on that base. All lazy, so only the picked
 * base's copy of a file downloads. Keys match the Base UI maps in
 * preview-modules.ts (same relative paths). Radix runs its own tree, keyed by
 * the Base UI file it mirrors.
 */

const radixTree = (loaders: Loaders): Loaders =>
  Object.fromEntries(
    Object.entries(loaders).map(([file, load]) => [
      file.replace("/bases/radix/", "/new-york/"),
      load,
    ]),
  )

export const EXAMPLE_VARIANTS: VariantModules = {
  radix: radixTree(
    import.meta.glob<Module>(
      "../../../registry/bases/radix/examples/niko-table/*.tsx",
      { query: "?base=radix" },
    ),
  ),
  aria: import.meta.glob<Module>(
    "../../../registry/new-york/examples/niko-table/*.tsx",
    { query: "?base=aria" },
  ),
  "ui-sdk": import.meta.glob<Module>(
    "../../../registry/new-york/examples/niko-table/*.tsx",
    { query: "?base=ui-sdk" },
  ),
}

export const BLOCK_VARIANTS: VariantModules = {
  radix: radixTree(
    import.meta.glob<Module>("../../../registry/bases/radix/blocks/*/*.tsx", {
      query: "?base=radix",
    }),
  ),
  aria: import.meta.glob<Module>("../../../registry/new-york/blocks/*/*.tsx", {
    query: "?base=aria",
  }),
  "ui-sdk": import.meta.glob<Module>(
    "../../../registry/new-york/blocks/*/*.tsx",
    { query: "?base=ui-sdk" },
  ),
}
