/**
 * Remark plugin: each `tsx`/`jsx` code block that uses a shadcn component or a
 * row-menu piece (scripts/code-by-base.mjs `usesAriaShapedUi`, with or without
 * the import line) becomes one block per distinct code (scripts/code-by-base.mjs), each in a
 * `<div data-bases="radix aria">` that global.css shows for those bases only.
 * Runs before Expressive Code (a rehype plugin), so each block is highlighted
 * and copies its own code. A snippet the transform cannot rewrite fails the
 * build. React Aria code is hand-written, so a snippet has no React Aria
 * version: React Aria readers get a note pointing at the example's own code.
 */
import { codeByBase, usesAriaShapedUi } from "./code-by-base.mjs"

/** Shown to React Aria readers in place of a snippet that has no React Aria version. */
export const NO_ARIA_SNIPPET =
  "This snippet is written for Base UI. On React Aria the code differs: open the Code tab of the example at the top of this page for the React Aria version."

/** The note on a page with no example (no `<CodePreview>`) to point at. */
export const NO_ARIA_SNIPPET_NO_EXAMPLE =
  "This snippet is written for Base UI. On React Aria the code differs: the Code tab of each example page shows the React Aria version."

/** @param {{ root?: string }} [options] root: the repo (defaults to cwd) */
export function remarkBaseCode({ root = process.cwd() } = {}) {
  return async (tree, file) => {
    const blocks = []
    let hasExample = false
    const visit = parent => {
      parent.children?.forEach((node, index) => {
        if (node.name === "CodePreview") hasExample = true
        if (
          node.type === "code" &&
          (node.lang === "tsx" || node.lang === "jsx") &&
          usesAriaShapedUi(node.value, root)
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
        // Without an import codeByBase keeps React Aria; its code differs too.
        groups = (await codeByBase(node.value, `snippet.${node.lang}`, root))
          .map(({ bases, code }) => ({
            bases: bases.filter(base => base !== "aria"),
            code,
          }))
          .filter(({ bases }) => bases.length > 0)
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
                children: [
                  {
                    type: "text",
                    value: hasExample
                      ? NO_ARIA_SNIPPET
                      : NO_ARIA_SNIPPET_NO_EXAMPLE,
                  },
                ],
              }),
            ]),
      )
    }
  }
}
