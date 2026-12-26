/**
 * The colouring tool takes a `vue` block for a whole file: in a piece of a
 * template it colours only the outer tag. Such a piece is a `vue-html` block.
 */
import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { createHighlighter } from "shiki"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"
import { expect, it } from "vitest"

const theme = "github-dark"
const docs = resolve(import.meta.dirname, "../../src/content/docs/vue")
const blocks = readdirSync(docs, { recursive: true, encoding: "utf8" })
  .filter(file => file.endsWith(".mdx"))
  .flatMap(file => {
    const text = readFileSync(resolve(docs, file), "utf8")
    return [
      ...text.matchAll(
        /^([ \t]*)```(vue-html|vue)\b[^\n]*\n([\s\S]*?)^\1```/gm,
      ),
    ].map(({ 2: lang, 3: code = "", index }) => ({
      at: `${file}:${text.slice(0, index).split("\n").length}`,
      lang: lang as "vue" | "vue-html",
      code,
    }))
  })

it("colours every tag in the Vue docs' code", async () => {
  const highlighter = await createHighlighter({
    themes: [theme],
    langs: ["vue", "vue-html"],
    // jsdom cannot load the default engine, which is WebAssembly.
    engine: createJavaScriptRegexEngine(),
  })
  const plain = highlighter.getTheme(theme).fg.toLowerCase()
  const uncoloured = blocks.filter(({ code, lang }) =>
    highlighter
      .codeToTokensBase(code, { lang, theme })
      .flat()
      .some(
        ({ content, color }) =>
          /<\/?[a-z][\w.-]*/i.test(content) && color?.toLowerCase() === plain,
      ),
  )
  highlighter.dispose()
  expect(blocks.length).toBeGreaterThan(200)
  expect(uncoloured.map(({ at }) => at)).toEqual([])
})

it("keeps blocks with a script as whole files", () => {
  expect(
    blocks
      .filter(({ code, lang }) => lang === "vue-html" && /<script/.test(code))
      .map(({ at }) => at),
  ).toEqual([])
})
