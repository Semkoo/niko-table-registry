/**
 * Guards the docs promise that an example's code is the same on every base
 * (Base UI, Radix UI, React Aria, UI SDK). The docs site runs Base UI only,
 * so code that works there but breaks on another base is silent. Three ways
 * to break it:
 *
 * - a trigger-bearing shadcn component imported from `@/components/ui/<name>`
 *   instead of `@/components/niko-table/primitives/<name>` (each base's build
 *   swaps the primitives, so `render` works everywhere);
 * - `indeterminate` on shadcn's checkbox (Base UI only; Radix takes it on
 *   `checked`). Niko Table's checkbox primitive takes it on every base;
 * - a state attribute only one base sets (`data-panel-open` is Base UI,
 *   `data-[state=open]` is Radix) without the other beside it.
 */
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const EXAMPLES = join(
  __dirname,
  "../../../registry/new-york/examples/niko-table",
)

const PRIMITIVES = [
  "button",
  "calendar",
  "checkbox",
  "command",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "popover",
  "select",
  "sheet",
  "slider",
  "tooltip",
]

const FILES = readdirSync(EXAMPLES)
  .filter(name => name.endsWith(".tsx"))
  .map(name => ({
    name,
    lines: readFileSync(join(EXAMPLES, name), "utf8").split("\n"),
  }))

function offenders(test: (line: string) => boolean): string[] {
  return FILES.flatMap(({ name, lines }) =>
    lines.flatMap((line, i) => (test(line) ? [`${name}:${i + 1}`] : [])),
  )
}

describe("examples are base-neutral", () => {
  it("import trigger-bearing components through niko-table primitives", () => {
    const direct = new RegExp(
      `from "@/components/ui/(${PRIMITIVES.join("|")})"`,
    )
    expect(offenders(line => direct.test(line))).toEqual([])
  })

  it("pass indeterminate only to Niko Table's checkbox", () => {
    const niko = 'from "@/components/niko-table/primitives/checkbox"'
    expect(
      FILES.filter(
        ({ lines }) =>
          lines.some(line => /\bindeterminate=\{/.test(line)) &&
          !lines.some(line => line.includes(niko)),
      ).map(({ name }) => name),
    ).toEqual([])
  })

  it("style open state for both Base UI and Radix", () => {
    expect(
      offenders(
        line =>
          line.includes("data-panel-open") !==
          line.includes("data-[state=open]"),
      ),
    ).toEqual([])
  })
})
