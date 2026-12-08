/**
 * Remark plugin: each `tsx`/`jsx` code block that imports a shadcn component
 * becomes one block per distinct code (scripts/code-by-base.mjs), each in a
 * `<div data-bases="radix aria">` that global.css shows for those bases only.
 * Runs before Expressive Code (a rehype plugin), so each block is highlighted
 * and copies its own code. A snippet the transform cannot rewrite fails the
 * build. React Aria code is hand-written, so a snippet has no React Aria
 * version: React Aria readers get a note pointing at the example's own code.
 */
import { codeByBase, REWRITTEN } from "./code-by-base.mjs"

/** Shown to React Aria readers in place of a snippet that has no React Aria version. */
export const NO_ARIA_SNIPPET =
  "This snippet is written for Base UI. On React Aria the code differs: open the Code tab of the example at the top of this page for the React Aria version."

/** @param {{ root?: string }} [options] root: the repo (defaults to cwd) */
export function remarkBaseCode({ root = process.cwd() } = {}) {
  return async (tree, file) => {
    const blocks = []
    const visit = parent => {
      parent.children?.forEach((node, index) => {
        if (
          node.type === "code" &&
          (node.lang === "tsx" || node.lang === "jsx") &&
          REWRITTEN.test(node.value)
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
      const wrap = (bases, child) => ({
        type: "baseCode",
        data: { hName: "div", hProperties: { dataBases: bases.join(" ") } },
        children: [child],
      })
      parent.children.splice(
        index,
        1,
        ...groups.map(({ bases, code }) =>
          wrap(bases, { ...node, value: code }),
        ),
        ...(groups.some(({ bases }) => bases.includes("aria"))
          ? []
          : [
              wrap(["aria"], {
                type: "paragraph",
                children: [{ type: "text", value: NO_ARIA_SNIPPET }],
              }),
            ]),
      )
    }
  }
}
