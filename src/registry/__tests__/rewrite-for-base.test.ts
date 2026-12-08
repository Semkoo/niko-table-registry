/**
 * The build transform that rewrites Niko Table's source for each base
 * (scripts/rewrite-for-base.mjs).
 */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import {
  hasUiSdkVersion,
  rewriteForBase,
} from "../../../scripts/rewrite-for-base.mjs"

const REPO = join(__dirname, "../../..")

/** Module of each name a test body may use. */
const FILES: Record<string, string[]> = {
  "ui/button": ["Button"],
  "ui/checkbox": ["Checkbox"],
  "ui/command": ["CommandInput", "CommandItem"],
  "ui/dropdown-menu": ["DropdownMenuContent", "DropdownMenuTrigger"],
  "ui/popover": ["PopoverContent", "PopoverTrigger"],
  "ui/tooltip": ["TooltipTrigger"],
}

/** `body`, prefixed with the imports it uses. */
function src(body: string) {
  const imports = Object.entries(FILES).flatMap(([file, names]) => {
    const used = names.filter(name => new RegExp(`\\b${name}\\b`).test(body))
    return used.length
      ? [`import { ${used.join(", ")} } from "@/components/${file}"`]
      : []
  })
  return `${imports.join("\n")}\n\n${body}\n`
}

/** Files the builds ship: niko-table and registry/new-york. */
function sourceFiles() {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      const path = join(dir, entry.name)
      if (entry.isDirectory())
        return entry.name === "__tests__" ? [] : walk(path)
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

const radix = (code: string) => rewriteForBase(code, "radix", "x.tsx")
const uiSdk = (code: string) => rewriteForBase(code, "ui-sdk", "x.tsx")
const squash = (s: string) => s.replace(/\s+/g, " ")

describe("rewriteForBase", () => {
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
  it("leaves Base UI source as written", () => {
    const plain = src(`<PopoverTrigger render={<Button />} />`)
    expect(rewriteForBase(plain, "base", "x.tsx")).toBe(plain)
  })
  it("on UI SDK folds indeterminate into checked, and changes nothing else", () => {
    const body = `<PopoverTrigger render={<Button />} /><PopoverContent /><Checkbox checked={all} indeterminate={some} />`
    const out = uiSdk(src(body))
    expect(out).toContain(`checked={some ? "indeterminate" : all}`)
    expect(out).toContain(
      `<PopoverTrigger render={<Button />} /><PopoverContent />`,
    )
    expect(out).not.toContain("adapters")
  })
  it("has no React Aria rewrite: that code is written by hand", () => {
    expect(() => rewriteForBase(src(`<Button />`), "aria", "x.tsx")).toThrow(
      /x\.tsx:1: React Aria code is hand-written/,
    )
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
  it("returns a file with no shadcn import unchanged", () => {
    const code = `const T = PopoverTrigger\n`
    expect(radix(code)).toBe(code)
  })
  it("follows an import renamed with as", () => {
    const code = `import { PopoverTrigger as PT } from "@/components/ui/popover"\n<PT render={<b />}>x</PT>\n`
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
  it.each([
    `import * as P from "@/components/ui/popover"`,
    `export { PopoverTrigger } from "@/components/ui/popover"`,
    `<PopoverTrigger {...props} />`,
    `<Checkbox {...props} />`,
    `f(Checkbox)`,
  ])("refuses %s", body => {
    expect(() => radix(src(body))).toThrow(/^x\.tsx:\d+: /)
  })
  it("handles every file in the source tree", () => {
    for (const file of sourceFiles())
      for (const base of ["base", "radix"] as const) {
        const out = rewriteForBase(readFileSync(file, "utf8"), base, file)
        expect(syntaxErrors(out, file), `${base}: ${file}`).toEqual([])
        if (base === "radix")
          expect(out, file).not.toMatch(/(Trigger|Close)\s[^>]*\brender=/)
      }
  })
})

describe("hasUiSdkVersion", () => {
  it.each([
    `<Checkbox checked={a} indeterminate={b} />`,
    `<PopoverTrigger render={<Button />} />`,
    `<CommandItem onSelect={() => pick(x)}>X</CommandItem>`,
    `<RowMenuItem onClick={edit}>Edit</RowMenuItem>`,
    `<DropdownMenuItem onSelect={edit}>Edit</DropdownMenuItem>`,
    `<DropdownMenuContent><DropdownMenuGroup><DropdownMenuLabel>A</DropdownMenuLabel></DropdownMenuGroup><DropdownMenuSeparator /></DropdownMenuContent>`,
  ])("keeps %s", code => {
    expect(hasUiSdkVersion(code)).toBe(true)
  })
  it.each([
    `import { TooltipProvider } from "@/components/ui/tooltip"`,
    `<Calendar onSelect={f} />`,
    `<Calendar mode="single" selected={d} />`,
    `<CommandInput value={q} onValueChange={setQ} />`,
    `<Command shouldFilter={false} />`,
    `<CommandItem onSelect={value => pick(value)}>X</CommandItem>`,
    `<DropdownMenuItem onClick={() => copy(id)}>Copy</DropdownMenuItem>`,
    `<ContextMenuCheckboxItem onClick={f} />`,
    `<Select items={labels} />`,
    `<Popover><PopoverTrigger /></Popover>`,
    `<ContextMenuContent>X</ContextMenuContent>`,
    `<Tooltip><TooltipTrigger /></Tooltip>`,
    `<><DropdownMenuLabel>A</DropdownMenuLabel><DropdownMenuSeparator /></>`,
    `<ContextMenuGroup>X</ContextMenuGroup>`,
  ])("has none for %s", code => {
    expect(hasUiSdkVersion(code)).toBe(false)
  })
})
