// @vitest-environment node
/**
 * A group removed from `features` must also leave the bundle. esbuild keeps
 * anything it cannot prove pure (an unmarked call, a spread), so one such line
 * in `lib/data-table-features.ts` ships a feature to people who removed it.
 */
import { readFileSync } from "node:fs"
import path from "node:path"
import { build } from "esbuild"
import { describe, expect, it } from "vitest"

const BASES = path.resolve(import.meta.dirname, "../bases")

/** The TanStack feature folders behind each group, core left out. */
const FOLDERS = {
  filteringFeatures: ["column-filtering", "column-faceting"],
  sortingFeatures: ["row-sorting"],
  expandingFeatures: ["row-expanding"],
  groupingFeatures: ["column-grouping", "row-aggregation", "row-expanding"],
  paginationFeatures: ["row-pagination"],
  selectionFeatures: ["row-selection"],
}
const GROUPS = Object.keys(FOLDERS) as (keyof typeof FOLDERS)[]
const OPTIONAL = new Set(Object.values(FOLDERS).flat())

/** Bundles the file as a user trims it: with only `kept` left in `features`. */
async function shipped(base: string, kept: (keyof typeof FOLDERS)[]) {
  const { metafile } = await build({
    stdin: {
      contents: `export { features } from "./data-table-features"`,
      resolveDir: path.join(BASES, base, "niko-table/lib"),
    },
    bundle: true,
    write: false,
    metafile: true,
    format: "esm",
    external: ["react", "react-dom"],
    logLevel: "error",
    plugins: [
      {
        name: "trim",
        setup: ({ onLoad }) =>
          onLoad({ filter: /data-table-features\.ts$/ }, args => {
            const source = readFileSync(args.path, "utf8")
            const start = source.lastIndexOf("export const features")
            const features = GROUPS.filter(
              group => !kept.includes(group),
            ).reduce(
              (text, group) => text.replace(`  ...${group},\n`, ""),
              source.slice(start),
            )
            return { contents: source.slice(0, start) + features, loader: "ts" }
          }),
      },
    ],
  })
  const folders = Object.entries(Object.values(metafile.outputs)[0]!.inputs)
    // Every feature file also has a few shared helpers other features use.
    .filter(([file, input]) => input.bytesInOutput > 0 && !/utils/i.test(file))
    .map(([file]) => /features\/([\w-]+)\//.exec(file)?.[1] ?? "")
    .filter(folder => OPTIONAL.has(folder))
  return [...new Set(folders)].sort()
}

describe.each(["base", "radix", "aria", "ui-sdk"])("%s", base => {
  it("ships no group when none is kept", async () => {
    expect(await shipped(base, [])).toEqual([])
  })

  it.each(GROUPS)("ships only %s when it is the one kept", async group => {
    expect(await shipped(base, [group])).toEqual([...FOLDERS[group]].sort())
  })
})
