import type {
  Loaders,
  Module,
  VariantModules,
} from "@/components/markdown/live-preview/base-preview"

/*
 * Every preview file once more per base, with `?base=<b>`: compiled by
 * scripts/vite-base-variants.mjs on that base. All lazy, so only the picked
 * base's copy of a file downloads. Each base runs its own tree
 * (src/registry/bases/<b>), keyed by the Base UI file it mirrors, as the
 * Base UI maps in preview-modules.ts are.
 */

const fromTree = (base: string, loaders: Loaders): Loaders =>
  Object.fromEntries(
    Object.entries(loaders).map(([file, load]) => [
      file.replace(`/bases/${base}/`, "/bases/base/"),
      load,
    ]),
  )

export const EXAMPLE_VARIANTS: VariantModules = {
  radix: fromTree(
    "radix",
    import.meta.glob<Module>(
      "../../../registry/bases/radix/examples/niko-table/*.tsx",
      { query: "?base=radix" },
    ),
  ),
  aria: fromTree(
    "aria",
    import.meta.glob<Module>(
      "../../../registry/bases/aria/examples/niko-table/*.tsx",
      { query: "?base=aria" },
    ),
  ),
  "ui-sdk": fromTree(
    "ui-sdk",
    import.meta.glob<Module>(
      "../../../registry/bases/ui-sdk/examples/niko-table/*.tsx",
      { query: "?base=ui-sdk" },
    ),
  ),
}

export const BLOCK_VARIANTS: VariantModules = {
  radix: fromTree(
    "radix",
    import.meta.glob<Module>("../../../registry/bases/radix/blocks/*/*.tsx", {
      query: "?base=radix",
    }),
  ),
  aria: fromTree(
    "aria",
    import.meta.glob<Module>("../../../registry/bases/aria/blocks/*/*.tsx", {
      query: "?base=aria",
    }),
  ),
  "ui-sdk": fromTree(
    "ui-sdk",
    import.meta.glob<Module>("../../../registry/bases/ui-sdk/blocks/*/*.tsx", {
      query: "?base=ui-sdk",
    }),
  ),
}
