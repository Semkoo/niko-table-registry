import { blockCategories } from "@/data/blocks"

/** Blocks under their category, in the order the gallery shows them. */
export function blockGroups<T extends { category: string }>(
  blocks: readonly T[],
) {
  return blockCategories
    .map(category => ({
      category,
      id: category
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      items: blocks.filter(block => block.category === category),
    }))
    .filter(group => group.items.length > 0)
}
