/**
 * The `react-compiler` Vitest project runs on Base UI's tree only. The other
 * trees must handle the React Compiler in the same places.
 */
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"

const BASES = join(__dirname, "../bases")

function compilerSpots(base: string) {
  const files = readdirSync(join(BASES, base), {
    recursive: true,
    encoding: "utf8",
  })
  return files
    .filter(file => /\.tsx?$/.test(file))
    .map(file => {
      const text = readFileSync(join(BASES, base, file), "utf8")
      return `${file} ${text.match(/useTableValue\(|freshContext\(|"use no memo"/g)?.length ?? 0}`
    })
    .filter(line => !line.endsWith(" 0"))
    .sort()
}

it.each(["radix", "aria", "ui-sdk"])("%s matches Base UI", base => {
  expect(compilerSpots(base)).toEqual(compilerSpots("base"))
})
