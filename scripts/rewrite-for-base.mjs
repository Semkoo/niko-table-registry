/**
 * Rewrites Niko Table's source (plain Base UI shadcn code that imports
 * `@/components/ui/<name>`) into the code one base installs:
 *
 * - Base UI: drops the `DropdownMenuPanel` / `CommandPanel` markers
 *   (src/components/niko-table/lib/panels.tsx), keeping their children.
 * - Radix: the same, plus Base UI shapes rewritten to Radix ones at the call
 *   sites (`render` -> `asChild`, `indeterminate` folded into `checked`,
 *   `collisionPadding={5}` on popover and dropdown content).
 * - React Aria, UI SDK: each `@/components/ui/<name>` import that base has an
 *   adapter for (`adapters`) points at `@/components/niko-table/adapters/<name>`
 *   instead, and the panels come from those adapters.
 *
 * Splices text at AST positions, never reprints. A shape it cannot rewrite
 * safely throws `<fileName>:<line>: <why>` instead of writing wrong code.
 */
import ts from "typescript"

const UI = "@/components/ui/"
const PANELS_PATH = "@/components/niko-table/lib/panels"
const ADAPTERS = "@/components/niko-table/adapters/"
/** The adapter each panel comes from on React Aria and UI SDK. */
const PANEL_HOME = {
  DropdownMenuPanel: "dropdown-menu",
  CommandPanel: "command",
}
const PANELS = new Set(Object.keys(PANEL_HOME))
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
const RADIX = new Set([...PANELS, ...TRIGGERS, ...CONTENTS, "Checkbox"])

/**
 * @param {string} source
 * @param {"base" | "radix" | "aria" | "ui-sdk"} base
 * @param {string} fileName
 * @param {Set<string>} [adapters] React Aria, UI SDK: the names that base has an adapter for
 * @returns {string}
 */
export function rewriteForBase(source, base, fileName, adapters = new Set()) {
  if (base === "aria" || base === "ui-sdk")
    return pointAtAdapters(source, adapters, fileName)
  if (base !== "base" && base !== "radix")
    throw new Error(`${fileName}:1: unknown base "${base}"`)
  // Base UI only drops the panels; Radix also rewrites shadcn components.
  const paths = base === "radix" ? [PANELS_PATH, UI] : [PANELS_PATH]
  if (!paths.some(path => source.includes(path))) return source
  const watched = base === "radix" ? RADIX : PANELS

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

  const sf = parse(text)
  return apply(text, panelImportEdits(sf, text))
}

/**
 * React Aria, UI SDK: `@/components/ui/<name>` imports with an adapter point
 * at it; each panel joins the end of its adapter's import (or takes the panels
 * import's place when the file has none).
 */
function pointAtAdapters(source, adapters, fileName) {
  let text = source.replace(
    /(from ")@\/components\/ui\/([a-z-]+)"/g,
    (m, from, name) => (adapters.has(name) ? `${from}${ADAPTERS}${name}"` : m),
  )
  const panels =
    /^import \{([^}]*)\} from "@\/components\/niko-table\/lib\/panels"\n/m.exec(
      text,
    )
  if (!panels) return text
  const line = text.slice(0, panels.index).split("\n").length
  const list = names =>
    names
      .split(",")
      .map(n => n.trim())
      .filter(Boolean)
  const added = []
  text =
    text.slice(0, panels.index) +
    "\0" +
    text.slice(panels.index + panels[0].length)
  for (const name of list(panels[1])) {
    const home = PANEL_HOME[name]
    if (!home || !adapters.has(home))
      throw new Error(`${fileName}:${line}: no adapter exports ${name}`)
    const from = `} from "${ADAPTERS}${home}"`
    const target = new RegExp(`^import \\{([^}]*)\\${from}`, "m")
    const found = target.exec(text)
    if (!found) {
      added.push(`import { ${name} } from "${ADAPTERS}${home}"\n`)
      continue
    }
    const names = [...list(found[1]), name]
    text =
      text.slice(0, found.index) +
      `import { ${names.join(", ")} ${from}` +
      text.slice(found.index + found[0].length)
  }
  return text.replace("\0", added.join(""))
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

  if (PANELS.has(name)) {
    if (props.length) throw fail(sf, node, `${name} takes only children`)
    const inJsx = ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent)
    if (!ts.isJsxElement(node))
      return [
        inJsx
          ? dropLine(text, node.getStart(sf), node.end)
          : { start: node.getStart(sf), end: node.end, text: "<></>" },
      ]
    const close = node.closingElement
    if (inJsx)
      return [
        dropLine(text, open.getStart(sf), open.end),
        dropLine(text, close.getStart(sf), close.end),
      ]
    const [only] = kids
    if (
      kids.length === 1 &&
      (ts.isJsxElement(only) ||
        ts.isJsxSelfClosingElement(only) ||
        ts.isJsxFragment(only))
    )
      return [
        { start: node.getStart(sf), end: only.getStart(sf), text: "" },
        { start: only.end, end: node.end, text: "" },
      ]
    return [
      { start: open.getStart(sf), end: open.end, text: "<>" },
      { start: close.getStart(sf), end: close.end, text: "</>" },
    ]
  }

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

/** Removes [start, end), with its whole line when nothing else is on it. */
function dropLine(text, start, end) {
  let from = start
  while (text[from - 1] === " " || text[from - 1] === "\t") from--
  let to = end
  while (text[to] === " " || text[to] === "\t") to++
  const alone =
    (from === 0 || text[from - 1] === "\n") &&
    (to === text.length || text[to] === "\n")
  return alone
    ? { start: from, end: Math.min(to + 1, text.length), text: "" }
    : { start, end, text: "" }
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

/** Drops the panels import, whole line and line break. */
function panelImportEdits(sf, text) {
  return sf.statements
    .filter(statement => isImportFrom(statement, path => path === PANELS_PATH))
    .map(statement => ({
      start: statement.getStart(sf),
      end: text[statement.end] === "\n" ? statement.end + 1 : statement.end,
      text: "",
    }))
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
