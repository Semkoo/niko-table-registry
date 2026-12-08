/**
 * Rewrites Niko Table's source (plain Base UI shadcn code that imports
 * `@/components/ui/<name>`) into the code one base installs:
 *
 * - Base UI: the source as written.
 * - Radix: Base UI shapes rewritten to Radix ones at the call sites
 *   (`render` -> `asChild`, `indeterminate` folded into `checked`,
 *   `collisionPadding={5}` on popover and dropdown content). Only for docs
 *   code snippets: Radix files come from their own tree
 *   (src/registry/bases/radix).
 * - UI SDK: each `@/components/ui/<name>` import that base has an adapter for
 *   (`adapters`) points at `@/components/niko-table/adapters/<name>` instead,
 *   and the free-form content in menus (PANELS) is wrapped in that adapter's
 *   panel.
 * - React Aria: none. Its code is written by hand (src/registry/bases/aria);
 *   asking for it throws, so no React Aria code is ever made up.
 *
 * Splices text at AST positions, never reprints. A shape it cannot rewrite
 * safely throws `<fileName>:<line>: <why>` instead of writing wrong code.
 */
import ts from "typescript"

const UI = "@/components/ui/"
const ADAPTERS = "@/components/niko-table/adapters/"
/** The adapter each panel comes from on UI SDK. */
const PANEL_HOME = {
  DropdownMenuPanel: "dropdown-menu",
  CommandPanel: "command",
}
/**
 * Free-form content (a calendar, a slider, a drag-and-drop list) that sits in
 * a menu or a command list. Base UI and Radix render it as written; the UI
 * SDK build wraps it in the adapter's panel (a passthrough today). Each entry:
 * file (under niko-table/), panel, and the start of the element to wrap
 * (whitespace collapsed), which must match exactly one element in that file.
 */
const PANELS = [
  [
    "components/data-table-column-filter.tsx",
    "DropdownMenuPanel",
    '<div className={cn("flex items-center", className)}>',
  ],
  [
    "filters/table-column-faceted-filter.tsx",
    "DropdownMenuPanel",
    "<TableFacetedFilterContent",
  ],
  [
    "filters/table-column-date-filter.tsx",
    "DropdownMenuPanel",
    '<div className="px-2 py-2">',
  ],
  [
    "filters/table-column-slider-filter.tsx",
    "DropdownMenuPanel",
    '<div className="px-2 py-2">',
  ],
  [
    "filters/table-inline-filter.tsx",
    "CommandPanel",
    '<Calendar mode="single" captionLayout="dropdown" selected={value ?',
  ],
  ["filters/table-view-dnd-menu.tsx", "CommandPanel", "<DndContext"],
]
/** Radix triggers: Base UI `render` becomes `asChild`. Exact names only. */
const TRIGGERS = new Set([
  "PopoverTrigger",
  "TooltipTrigger",
  "DropdownMenuTrigger",
  "ContextMenuTrigger",
  "DialogTrigger",
  "DialogClose",
  "SheetClose",
])
const CONTENTS = new Set(["PopoverContent", "DropdownMenuContent"])
const RADIX = new Set([...TRIGGERS, ...CONTENTS, "Checkbox"])

/**
 * @param {string} source
 * @param {"base" | "radix" | "aria" | "ui-sdk"} base
 * @param {string} fileName
 * @param {Set<string>} [adapters] UI SDK: the names that base has an adapter for
 * @returns {string}
 */
export function rewriteForBase(source, base, fileName, adapters = new Set()) {
  if (base === "ui-sdk") return pointAtAdapters(source, adapters, fileName)
  if (base === "base") return source
  if (base === "aria")
    throw new Error(
      `${fileName}:1: React Aria code is hand-written (src/registry/bases/aria), not rewritten`,
    )
  if (base !== "radix") throw new Error(`${fileName}:1: unknown base "${base}"`)
  const paths = [UI]
  if (!source.includes(UI)) return source
  const watched = RADIX

  const parse = text =>
    ts.createSourceFile(
      fileName,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
  const fail = (sf, node, why) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    return new Error(`${fileName}:${line}: ${why}`)
  }

  // Checks run on the original text, so error lines match the file.
  const original = parse(source)
  const locals = watchedImports(original, paths, fail)
  checkValueUses(original, locals, watched, base, fail)
  collect(original, locals, watched, fail, true)

  let text = source
  for (let pass = 0; ; pass++) {
    if (pass > 100) throw new Error(`${fileName}:1: rewrite does not settle`)
    const sf = parse(text)
    const edits = collect(
      sf,
      watchedImports(sf, paths, fail),
      watched,
      fail,
      false,
    )
    if (!edits.length) break
    text = apply(text, edits)
  }

  return text
}

/** `fileName` is a full path or one relative to niko-table/. */
const isFile = (fileName, file) => {
  const path = fileName.replaceAll("\\", "/")
  return path === file || path.endsWith(`/niko-table/${file}`)
}

/** True for a file with free-form menu content to wrap (PANELS). */
export const hasPanels = fileName =>
  PANELS.some(([file]) => isFile(fileName, file))

/**
 * UI SDK: `@/components/ui/<name>` imports with an adapter point
 * at it, and each PANELS element of this file is wrapped in its panel, which
 * joins its adapter's import (or gets its own after the last import).
 */
function pointAtAdapters(source, adapters, fileName) {
  let text = source.replace(
    /(from ")@\/components\/ui\/([a-z-]+)"/g,
    (m, from, name) => (adapters.has(name) ? `${from}${ADAPTERS}${name}"` : m),
  )
  for (const [file, panel, start] of PANELS) {
    if (!isFile(fileName, file)) continue
    const home = PANEL_HOME[panel]
    if (!adapters.has(home))
      throw new Error(`${fileName}:1: no adapter exports ${panel}`)
    const sf = ts.createSourceFile(
      fileName,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    const found = []
    const visit = node => {
      if (
        (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) &&
        node.getText(sf).replace(/\s+/g, " ").startsWith(start)
      )
        found.push(node)
      ts.forEachChild(node, visit)
    }
    visit(sf)
    if (found.length !== 1)
      throw new Error(
        `${fileName}:1: ${found.length} elements start with \`${start}\`, ` +
          `want 1 to wrap in ${panel} (PANELS in scripts/rewrite-for-base.mjs)`,
      )
    const [node] = found
    const edits = [
      { start: node.getStart(sf), end: node.getStart(sf), text: `<${panel}>` },
      { start: node.end, end: node.end, text: `</${panel}>` },
    ]
    const imports = sf.statements.filter(ts.isImportDeclaration)
    const from = imports.find(
      i => i.moduleSpecifier.text === `${ADAPTERS}${home}`,
    )
    const names = from?.importClause?.namedBindings
    if (names && ts.isNamedImports(names))
      edits.push({
        start: names.elements.at(-1).end,
        end: names.elements.at(-1).end,
        text: `, ${panel}`,
      })
    else {
      const last = imports.at(-1)
      edits.push({
        start: last.end,
        end: last.end,
        text: `\nimport { ${panel} } from "${ADAPTERS}${home}"`,
      })
    }
    text = apply(text, edits)
  }
  return text
}

/**
 * `local name -> export name` for the imports from `paths`; throws on shapes
 * it cannot map.
 */
function watchedImports(sf, paths, fail) {
  const isWatched = text => paths.some(path => text.startsWith(path))
  const locals = new Map()
  const visit = node => {
    if (
      ts.isStringLiteralLike(node) &&
      isWatched(node.text) &&
      !(
        ts.isImportDeclaration(node.parent) &&
        node.parent.moduleSpecifier === node
      )
    )
      throw fail(sf, node, `${node.text} outside a plain import`)
    ts.forEachChild(node, visit)
  }
  visit(sf)
  for (const statement of sf.statements) {
    if (!isImportFrom(statement, isWatched)) continue
    const clause = statement.importClause
    if (
      !clause ||
      clause.name ||
      !clause.namedBindings ||
      !ts.isNamedImports(clause.namedBindings)
    )
      throw fail(
        sf,
        statement,
        `${statement.moduleSpecifier.text} import must be \`import { … }\``,
      )
    for (const spec of clause.namedBindings.elements)
      locals.set(spec.name.text, (spec.propertyName ?? spec.name).text)
  }
  return locals
}

const isImportFrom = (node, test) =>
  ts.isImportDeclaration(node) &&
  ts.isStringLiteral(node.moduleSpecifier) &&
  test(node.moduleSpecifier.text)

/** Throws on any use of a rewritten name that is not a JSX tag. */
function checkValueUses(sf, locals, watched, base, fail) {
  const visit = node => {
    if (ts.isIdentifier(node) && watched.has(locals.get(node.text))) {
      const name = locals.get(node.text)
      const p = node.parent
      const isTag =
        (ts.isJsxOpeningElement(p) ||
          ts.isJsxSelfClosingElement(p) ||
          ts.isJsxClosingElement(p)) &&
        p.tagName === node
      const isMember =
        (ts.isPropertyAccessExpression(p) ||
          ts.isQualifiedName(p) ||
          ts.isPropertyAssignment(p) ||
          ts.isPropertySignature(p) ||
          ts.isPropertyDeclaration(p) ||
          ts.isMethodDeclaration(p)) &&
        (p.name === node || p.right === node)
      const isTypeQuery = ts.isTypeQueryNode(p)
      if (isTypeQuery && base === "radix" && TRIGGERS.has(name))
        throw fail(
          sf,
          node,
          `\`typeof ${node.text}\`: the Radix ${name} has no \`render\``,
        )
      if (!ts.isImportSpecifier(p) && !isTag && !isMember && !isTypeQuery)
        throw fail(sf, node, `${node.text} used as a value, not a JSX tag`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}

/**
 * Edits for every rewritten JSX element. Skips the inside of an element it
 * edits (the next pass gets it), so edits never overlap; `all` visits every
 * element only to throw.
 */
function collect(sf, locals, watched, fail, all) {
  const edits = []
  const visit = node => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node
      const name =
        ts.isIdentifier(open.tagName) && locals.get(open.tagName.text)
      if (name && watched.has(name)) {
        if (open.typeArguments)
          throw fail(sf, node, `${name} with type arguments`)
        const found = rewrite(sf, node, open, name, fail)
        if (found.length) {
          edits.push(...found)
          if (!all) return
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return edits
}

/** The edits one element needs, all inside it. */
function rewrite(sf, node, open, name, fail) {
  const text = sf.text
  const props = open.attributes.properties
  const attr = key =>
    props.find(p => ts.isJsxAttribute(p) && p.name.getText(sf) === key)
  const spread = props.some(ts.isJsxSpreadAttribute)
  const tag = open.tagName.getText(sf)
  const children = ts.isJsxElement(node) ? node.children : []
  const kids = children.filter(isMeaningful)
  // `/>` of a self-closing tag, with the space before it.
  const tail = () => ({
    start: props.length ? open.attributes.end : open.tagName.end,
    end: node.end,
  })
  const atFirst = insert => ({
    start: open.tagName.end,
    end: open.tagName.end,
    text: ` ${insert}`,
  })
  if (attr("children"))
    throw fail(sf, node, `${name} with a \`children\` attribute`)

  if (CONTENTS.has(name))
    return attr("collisionPadding") ? [] : [atFirst("collisionPadding={5}")]

  if (name === "Checkbox") {
    // The spread may carry `indeterminate` or `checked`.
    if (spread) throw fail(sf, node, "Checkbox spreads props")
    const indeterminate = attr("indeterminate")
    if (!indeterminate) return []
    const checked = attr("checked")
    const value = a => {
      if (!a) return "undefined"
      if (!a.initializer) return "true"
      if (!ts.isJsxExpression(a.initializer) || !a.initializer.expression)
        throw fail(
          sf,
          a,
          `Checkbox \`${a.name.getText(sf)}\` must be an expression`,
        )
      return paren(a.initializer.expression, sf)
    }
    const folded = `checked={${value(indeterminate)} ? "indeterminate" : ${value(checked)}}`
    if (!checked)
      return [
        {
          start: indeterminate.getStart(sf),
          end: indeterminate.end,
          text: folded,
        },
      ]
    return [
      { start: checked.getStart(sf), end: checked.end, text: folded },
      { start: indeterminate.pos, end: indeterminate.end, text: "" },
    ].sort((a, b) => a.start - b.start)
  }

  // A Radix trigger.
  if (spread)
    throw fail(sf, node, `${name} spreads props, which may carry \`render\``)
  const render = attr("render")
  if (!render) return []
  if (attr("asChild"))
    throw fail(sf, node, `${name} with both \`render\` and \`asChild\``)
  const expr =
    render.initializer &&
    ts.isJsxExpression(render.initializer) &&
    render.initializer.expression
  if (!expr) throw fail(sf, render, `${name} \`render\` must be an expression`)
  // Radix cannot render a function child.
  let bare = skipParens(expr)
  while (
    ts.isAsExpression(bare) ||
    ts.isSatisfiesExpression(bare) ||
    ts.isNonNullExpression(bare)
  )
    bare = skipParens(bare.expression)
  if (ts.isArrowFunction(bare) || ts.isFunctionExpression(bare))
    throw fail(sf, render, `${name} \`render\` is a function`)
  const el = skipParens(expr)
  const inner = ts.isJsxElement(node)
    ? text.slice(open.end, node.closingElement.getStart(sf))
    : ""
  let child
  if (ts.isJsxElement(el) || ts.isJsxSelfClosingElement(el)) {
    const elOpen = ts.isJsxElement(el) ? el.openingElement : el
    if (elOpen.typeArguments)
      throw fail(sf, el, "render element with type arguments")
    child = el.getText(sf)
    if (kids.length) {
      // The trigger's children replace the element's, as cloneElement does.
      child = ts.isJsxElement(el)
        ? text.slice(el.getStart(sf), elOpen.end) +
          inner +
          text.slice(el.closingElement.getStart(sf), el.end)
        : text.slice(
            el.getStart(sf),
            elOpen.attributes.properties.length
              ? elOpen.attributes.end
              : elOpen.tagName.end,
          ) + `>${inner}</${elOpen.tagName.getText(sf)}>`
    }
  } else if (ts.isJsxFragment(el)) {
    throw fail(sf, render, `${name} \`render\` is a fragment`)
  } else {
    if (kids.length)
      throw fail(
        sf,
        render,
        `${name} with children and a non-element \`render\``,
      )
    child = `{${expr.getText(sf)}}`
  }
  const edits = [
    { start: render.getStart(sf), end: render.end, text: "asChild" },
  ]
  if (ts.isJsxElement(node))
    edits.push({
      start: open.end,
      end: node.closingElement.getStart(sf),
      text: child,
    })
  else edits.push({ ...tail(), text: `>${child}</${tag}>` })
  return edits
}

/** False for whitespace-only text and empty `{}` (React gets no child). */
const isMeaningful = child =>
  !(ts.isJsxText(child) && child.containsOnlyTriviaWhiteSpaces) &&
  !(ts.isJsxExpression(child) && !child.expression)

const skipParens = node =>
  ts.isParenthesizedExpression(node) ? skipParens(node.expression) : node

/** The expression's text, in parentheses unless it binds tighter than `?:`. */
function paren(expr, sf) {
  const plain =
    ts.isIdentifier(expr) ||
    ts.isPropertyAccessExpression(expr) ||
    ts.isElementAccessExpression(expr) ||
    ts.isCallExpression(expr) ||
    ts.isParenthesizedExpression(expr) ||
    ts.isPrefixUnaryExpression(expr) ||
    ts.isLiteralExpression(expr) ||
    expr.kind === ts.SyntaxKind.TrueKeyword ||
    expr.kind === ts.SyntaxKind.FalseKeyword
  return plain ? expr.getText(sf) : `(${expr.getText(sf)})`
}

/** Applies non-overlapping edits, last first so earlier offsets hold. */
function apply(text, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end)
  for (let i = 1; i < sorted.length; i++)
    if (sorted[i].end > sorted[i - 1].start)
      throw new Error("rewrite-for-base: overlapping edits")
  return sorted.reduce(
    (out, e) => out.slice(0, e.start) + e.text + out.slice(e.end),
    text,
  )
}
