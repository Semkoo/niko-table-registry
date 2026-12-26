import registry from "../../registry.vue.json"
import { blocks } from "./blocks"

/**
 * The blocks Vue has: those with an item in registry.vue.json, which also says
 * what files they have, from the block's folder. The first file is the block, the
 * rest are its parts.
 */
export const vueBlocks = blocks.flatMap(({ name, title, category }) => {
  const item = registry.items.find(item => item.name === name)
  if (!item?.files) return []
  const files = item.files.map(file => file.split("/").slice(2).join("/"))
  return [
    {
      name,
      title,
      category,
      description: item.description,
      files,
      component: files[0]?.replace(".vue", "") ?? "",
    },
  ]
})
