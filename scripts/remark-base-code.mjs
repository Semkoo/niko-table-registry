/**
 * Remark plugin: each `tsx`/`jsx` code block that imports a Niko Table adapter
 * becomes one block per distinct code (scripts/code-by-base.mjs), each in a
 * `<div data-bases="radix aria">` that global.css shows for those bases only.
 * Runs before Expressive Code (a rehype plugin), so each block is highlighted
 * and copies its own code. A snippet the transform cannot rewrite fails the
 * build.
 */
import { codeByBase } from "./code-by-base.mjs"

const PREFIX = "@/components/niko-table/adapters/"

/** @param {{ root?: string }} [options] root: the repo (defaults to cwd) */
export function remarkBaseCode({ root = process.cwd() } = {}) {
  return async (tree, file) => {
    const blocks = []
    const visit = parent => {
      parent.children?.forEach((node, index) => {
        if (
          node.type === "code" &&
          (node.lang === "tsx" || node.lang === "jsx") &&
          node.value.includes(PREFIX)
        )
          blocks.push({ parent, node, index })
        else visit(node)
      })
    }
    visit(tree)
    // Last first, so earlier indexes stay valid while splicing.
    for (const { parent, node, index } of blocks.reverse()) {
      let groups
      try {
        groups = await codeByBase(node.value, `snippet.${node.lang}`, root)
      } catch (error) {
        const line = node.position?.start.line ?? 0
        throw new Error(
          `${file?.path ?? "snippet"}:${line}: code block: ${error.message}`,
          { cause: error },
        )
      }
      parent.children.splice(
        index,
        1,
        ...groups.map(({ bases, code }) => ({
          type: "baseCode",
          data: { hName: "div", hProperties: { dataBases: bases.join(" ") } },
          children: [{ ...node, value: code }],
        })),
      )
    }
  }
}
