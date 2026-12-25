import type { APIRoute } from "astro"

import { BASES } from "@/components/markdown/base-switch/bases"
import {
  getManualInstallationFiles,
  highlightFile,
  type ManualInstallationFile,
} from "@/lib/manual-installation-files"

/** /manual-install/<base>/<id>.json, with `vue` and `svelte` as bases */
export async function getStaticPaths() {
  const paths = await Promise.all(
    [...BASES.map(({ value }) => value), "vue" as const, "svelte" as const].map(
      async tree =>
        (await getManualInstallationFiles(tree)).map(file => ({
          params: { file: `${tree}/${file.id}` },
          props: { file },
        })),
    ),
  )
  return paths.flat()
}

// Most files are the same on every base: highlight each text once.
const highlighted = new Map<string, Promise<string>>()

export const GET: APIRoute = async ({ props }) => {
  const { file } = props as { file: ManualInstallationFile }

  const key = `${file.path}\n${file.content}`
  const html = highlighted.get(key) ?? highlightFile(file)
  highlighted.set(key, html)

  return new Response(
    JSON.stringify({
      path: file.path,
      content: file.content,
      html: await html,
    }),
    { headers: { "Content-Type": "application/json" } },
  )
}
