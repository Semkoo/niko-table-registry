import fs from "node:fs/promises"
import path from "node:path"
import { codeToHtml } from "shiki"

import type { Base } from "@/components/markdown/base-switch/bases"
import { BASES_DIR } from "../../scripts/build-registry-variants.mjs"

const DISPLAY_PREFIX = "components/niko-table"
// Tests are ours, not part of what users copy: they import vitest and
// testing-library, which the user's app may not have.
const EXCLUDED_FILES = ["README.md", "__tests__"]

export type ManualInstallationFile = {
  /** Path relative to the base's `niko-table` tree, also the JSON endpoint id. */
  id: string
  /** Path as the user should create it in their own project. */
  path: string
  content: string
}

export type ManualInstallationEntry = Omit<ManualInstallationFile, "content">

async function readComponentFiles(
  dir: string,
  baseDir: string,
): Promise<ManualInstallationFile[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const files: ManualInstallationFile[] = []

  for (const entry of entries) {
    if (EXCLUDED_FILES.includes(entry.name)) {
      continue
    }

    const fullPath = path.join(dir, entry.name)

    if (entry.isDirectory()) {
      files.unshift(...(await readComponentFiles(fullPath, baseDir)))
      continue
    }

    if (entry.isFile() && /\.(tsx?|vue|svelte)$/.test(entry.name)) {
      const id = path.relative(baseDir, fullPath).replace(/\\/g, "/")
      files.unshift({
        id,
        path: `${DISPLAY_PREFIX}/${id}`,
        content: await fs.readFile(fullPath, "utf-8"),
      })
    }
  }

  return files
}

/** What a reader can copy: a base of the React version, or another framework. */
export type ManualInstallationTree = Base | "vue" | "svelte"

/** The files one base's users copy, as the CLI installs them for it. */
export async function getManualInstallationFiles(
  tree: ManualInstallationTree,
): Promise<ManualInstallationFile[]> {
  // Every base installs its own tree.
  const dir =
    tree === "vue" || tree === "svelte"
      ? path.resolve(`src/registry/${tree}/niko-table`)
      : `${BASES_DIR}/${tree}/niko-table`
  return readComponentFiles(dir, dir)
}

/**
 * Directory tree for the collapsed browser. Deliberately drops `content` — the
 * island receives only this manifest and fetches each file's code on expand,
 * because serializing every file into island props pushed the built page past
 * Cloudflare Pages' 25 MiB per-file limit.
 */
export function groupFilesByDirectory(
  files: ManualInstallationFile[],
): Record<string, ManualInstallationEntry[]> {
  return files.reduce(
    (acc, file) => {
      const dir = path.dirname(file.path)
      acc[dir] ??= []
      acc[dir].push({ id: file.id, path: file.path })
      return acc
    },
    {} as Record<string, ManualInstallationEntry[]>,
  )
}

/** Syntax-highlighted markup with line numbers, in both light and dark themes. */
export async function highlightFile(
  file: Pick<ManualInstallationFile, "path" | "content">,
): Promise<string> {
  const extension = path.extname(file.path).slice(1)
  const lang = extension === "ts" ? "typescript" : extension
  const lines = file.content.split("\n")

  try {
    const [darkHtml, lightHtml] = await Promise.all([
      codeToHtml(file.content, { lang, theme: "github-dark" }),
      codeToHtml(file.content, { lang, theme: "github-light" }),
    ])

    const extractLines = (html: string) => {
      const match = html.match(/<code[^>]*>([\s\S]*?)<\/code>/)
      return match ? match[1].split("\n") : lines
    }

    const darkLines = extractLines(darkHtml)
    const lightLines = extractLines(lightHtml)
    const lnWidth = Math.max(2, String(lines.length).length)

    return `
<div class="expressive-code">
  <figure class="frame not-content" style="--lnWidth: ${lnWidth}ch">
    <pre data-language="tsx"><code>${lines
      .map((line, i) => {
        const lineNum = i + 1
        const darkLine = darkLines[i] || line
        const lightLine = lightLines[i] || line
        return `<div class="ec-line"><div class="gutter"><div class="ln" aria-hidden="true">${lineNum}</div></div><div class="code"><span class="dark-only">${darkLine}</span><span class="light-only">${lightLine}</span></div></div>`
      })
      .join("")}</code></pre>
  </figure>
</div>`
  } catch (error) {
    console.error(`Failed to highlight ${file.path}:`, error)
    return `<pre><code>${file.content}</code></pre>`
  }
}
