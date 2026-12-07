/**
 * The build transform that writes Niko Table's adapters into their call
 * sites, for the Base UI and Radix builds (scripts/inline-adapters.mjs).
 */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { inlineAdapters } from "../../../scripts/inline-adapters.mjs"

const REPO = join(__dirname, "../../..")

/** Adapter file of each name a test body may use. */
const FILES: Record<string, string[]> = {
  button: ["Button"],
  checkbox: ["Checkbox"],
  command: ["CommandInput", "CommandItem", "CommandPanel"],
  "dropdown-menu": [
    "DropdownMenuContent",
    "DropdownMenuPanel",
    "DropdownMenuTrigger",
  ],
  popover: ["PopoverContent", "PopoverTrigger"],
  tooltip: ["TooltipTrigger"],
}

/** `body`, prefixed with the adapter imports it uses. */
function src(body: string) {
  const imports = Object.entries(FILES).flatMap(([file, names]) => {
    const used = names.filter(name => new RegExp(`\\b${name}\\b`).test(body))
    return used.length
      ? [
          `import { ${used.join(", ")} } from "@/components/niko-table/adapters/${file}"`,
        ]
      : []
  })
  return `${imports.join("\n")}\n\n${body}\n`
}

/** Files the builds ship: niko-table (not adapters/) and registry/new-york. */
function sourceFiles() {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      const path = join(dir, entry.name)
      if (entry.isDirectory())
        return ["adapters", "__tests__"].includes(entry.name) ? [] : walk(path)
      return /\.tsx?$/.test(entry.name) ? [path] : []
    })
  return [
    ...walk(join(REPO, "src/components/niko-table")),
    ...walk(join(REPO, "src/registry/new-york")),
  ]
}

/** Syntax errors in `code`, parsed as its file's kind (TS or TSX). */
const syntaxErrors = (code: string, fileName: string) =>
  (
    ts.createSourceFile(
      fileName,
      code,
      ts.ScriptTarget.Latest,
      false,
      fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    ) as unknown as { parseDiagnostics: ts.Diagnostic[] }
  ).parseDiagnostics.map(d =>
    ts.flattenDiagnosticMessageText(d.messageText, "\n"),
  )

const radix = (code: string) => inlineAdapters(code, "radix", "x.tsx")
const squash = (s: string) => s.replace(/\s+/g, " ")

describe("inlineAdapters", () => {
  it("moves render into asChild, trigger children winning", () => {
    const out = squash(
      radix(
        src(
          `<PopoverTrigger render={<Button>old</Button>}>new</PopoverTrigger>`,
        ),
      ),
    )
    expect(out).toContain(
      `<PopoverTrigger asChild><Button>new</Button></PopoverTrigger>`,
    )
  })
  it("keeps a non-literal render as the child", () => {
    expect(squash(radix(src(`<TooltipTrigger render={button} />`)))).toContain(
      `<TooltipTrigger asChild>{button}</TooltipTrigger>`,
    )
  })
  it("folds indeterminate into checked, keeping checked", () => {
    expect(
      radix(src(`<Checkbox checked={all} indeterminate={some} />`)),
    ).toContain(`checked={some ? "indeterminate" : all}`)
  })
  it("adds the edge margin only when unset", () => {
    expect(radix(src(`<PopoverContent />`))).toContain("collisionPadding={5}")
    expect(radix(src(`<PopoverContent collisionPadding={0} />`))).not.toContain(
      "{5}",
    )
  })
  it("labels a command input once", () => {
    expect(radix(src(`<CommandInput placeholder="Find" />`))).toContain(
      `aria-label="Find"`,
    )
    expect(
      radix(src(`<CommandInput aria-label="A" placeholder="Find" />`)),
    ).not.toContain(`aria-label="Find"`)
  })
  it("unwraps panels and drops their import", () => {
    const out = radix(src(`<DropdownMenuPanel><input /></DropdownMenuPanel>`))
    expect(out).not.toContain("DropdownMenuPanel")
    expect(out).toContain("<input />")
  })
  it("leaves render alone on Base UI", () => {
    const out = inlineAdapters(
      src(`<PopoverTrigger render={<Button />} />`),
      "base",
      "x.tsx",
    )
    expect(out).toContain("render={<Button />}")
    expect(out).not.toContain("niko-table/adapters")
  })
  it.each([
    `const T = PopoverTrigger`,
    `type P = React.ComponentProps<typeof PopoverTrigger>`,
    `<PopoverTrigger render={x}>label</PopoverTrigger>`,
    `<PopoverTrigger render={(props) => <button {...props} />} />`,
    `<PopoverTrigger render={function (props) { return <b {...props} /> }} />`,
    `<PopoverTrigger render={((props) => <b {...props} />)} />`,
    `<PopoverTrigger render={((props) => <b {...props} />) as Render} />`,
    `<PopoverTrigger render={((props) => <b {...props} />) satisfies Render} />`,
    `<PopoverTrigger render={((props) => <b {...props} />)!} />`,
  ])("refuses %s", body => {
    expect(() => radix(src(body))).toThrow(/^x\.tsx:\d+: /)
  })
  it("returns a file with no adapter import unchanged", () => {
    const code = `const T = PopoverTrigger\n`
    expect(radix(code)).toBe(code)
  })
  it("follows an import renamed with as", () => {
    const code = `import { PopoverTrigger as PT } from "@/components/niko-table/adapters/popover"\n<PT render={<b />}>x</PT>\n`
    expect(squash(radix(code))).toContain(`<PT asChild><b>x</b></PT>`)
  })
  it("rewrites nested elements", () => {
    const out = squash(
      radix(
        src(
          `<TooltipTrigger render={<PopoverTrigger render={<Button />} />}>go</TooltipTrigger>`,
        ),
      ),
    )
    expect(out).toContain(
      `<TooltipTrigger asChild><PopoverTrigger asChild><Button>go</Button></PopoverTrigger></TooltipTrigger>`,
    )
  })
  it("appends the shortcut slot to a command item once", () => {
    const out = radix(
      src(`<CommandItem><CommandInput placeholder="a" /></CommandItem>`),
    )
    expect(out.match(/command-shortcut/g)).toHaveLength(1)
    expect(out).toContain(`aria-label="a"`)
    expect(radix(src(`<CommandItem />`))).toContain(
      `<CommandItem><span data-slot="command-shortcut" hidden /></CommandItem>`,
    )
  })
  it("unwraps a panel among JSX children and keeps a fragment for many", () => {
    expect(
      squash(radix(src(`<div><CommandPanel><a /><b /></CommandPanel></div>`))),
    ).toContain(`<div><a /><b /></div>`)
    expect(
      squash(radix(src(`const x = <CommandPanel><a /><b /></CommandPanel>`))),
    ).toContain(`const x = <><a /><b /></>`)
  })
  it.each([
    `import * as P from "@/components/niko-table/adapters/popover"`,
    `export { PopoverTrigger } from "@/components/niko-table/adapters/popover"`,
    `<PopoverTrigger {...props} />`,
    `<Checkbox {...props} />`,
    `<CommandInput {...props} />`,
    `<CommandItem {...props} />`,
    `<DropdownMenuPanel className="x"><a /></DropdownMenuPanel>`,
    `const items = { CommandItem }`,
    `f(Checkbox)`,
  ])("refuses %s", body => {
    expect(() => radix(src(body))).toThrow(/^x\.tsx:\d+: /)
  })
  it("refuses a value use of CommandItem on Base UI too", () => {
    expect(() =>
      inlineAdapters(src(`f(CommandItem)`), "base", "x.tsx"),
    ).toThrow(/^x\.tsx:\d+: /)
  })
  it("handles every file in the source tree", () => {
    for (const file of sourceFiles())
      for (const base of ["base", "radix"] as const) {
        const out = inlineAdapters(readFileSync(file, "utf8"), base, file)
        expect(out, file).not.toContain("niko-table/adapters")
        expect(syntaxErrors(out, file), `${base}: ${file}`).toEqual([])
        if (base === "radix")
          expect(out, file).not.toMatch(/(Trigger|Close)\s[^>]*\brender=/)
      }
  })
})
