/**
 * Rewrites Niko Table's source (plain Base UI shadcn code that imports
 * `@/components/ui/<name>`) into the code one base installs. Only for docs
 * code snippets: every base's files come from its own tree
 * (src/registry/bases/<base>).
 *
 * - Base UI: the source as written.
 * - Radix: Base UI shapes rewritten to Radix ones at the call sites
 *   (`render` -> `asChild`, `indeterminate` folded into `checked`,
 *   `collisionPadding={5}` on popover and dropdown content).
 * - UI SDK: its shadcn API is Base UI-shaped; only a checkbox's
 *   `indeterminate` is folded into `checked`. Code that uses a shape UI SDK
 *   writes differently has no UI SDK version (`hasUiSdkVersion`).
 * - React Aria: none. Its code is written by hand; asking for it throws, so
 *   no React Aria code is ever made up.
 *
 * Splices text at AST positions, never reprints. A shape it cannot rewrite
 * safely throws `<fileName>:<line>: <why>` instead of writing wrong code.
 */
import ts from "typescript"

const UI = "@/components/ui/"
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
const UI_SDK = new Set(["Checkbox"])

/**
 * @param {string} source
 * @param {"base" | "radix" | "aria" | "ui-sdk"} base
 * @param {string} fileName
 * @returns {string}
 */
export function rewriteForBase(source, base, fileName) {
  if (base === "base") return source
  if (base === "aria")
    throw new Error(
      `${fileName}:1: React Aria code is hand-written (src/registry/bases/aria), not rewritten`,
    )
  if (base !== "radix" && base !== "ui-sdk")
    throw new Error(`${fileName}:1: unknown base "${base}"`)
  const paths = [UI]
  if (!source.includes(UI)) return source
  const watched = base === "radix" ? RADIX : UI_SDK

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

/** Menu parts UI SDK only renders inside a menu root. */
const MENU_PART = /^(?:DropdownMenu|ContextMenu)(?:Group|Label|Separator)$/
/** Whether a JSX tag sits inside a menu root or content in the snippet. */
const inMenu = node => {
  for (let up = node.parent; up; up = up.parent)
    if (
      ts.isJsxElement(up) &&
      /^(?:DropdownMenu|ContextMenu)(?:Content|SubContent)?$/.test(
        up.openingElement.tagName.getText(),
      )
    )
      return true
  return false
}

/** Menu items whose UI SDK version runs `onSelect` on a click and on Enter. */
const MENU_ITEM =
  /^(?:DropdownMenu|ContextMenu)(?:Item|CheckboxItem|RadioItem|SubTrigger)$/

/**
 * False when code uses a shadcn shape UI SDK writes differently and the
 * rewrite does not change: a `TooltipProvider` (UI SDK has none), a
 * react-day-picker `Calendar` (`selected` / `onSelect`), `CommandInput`
 * `value`, `Command` `shouldFilter`, a `CommandItem` `onSelect` that reads
 * its argument (UI SDK passes an event, not the value), a menu item's
 * `onClick` (Enter would miss it), a `Select`'s `items`, a `Popover` or
 * `ContextMenuContent` (UI SDK needs `container` in a table), a `Tooltip`
 * (the table's delay is written on it) or a menu group, label or separator
 * outside a menu (UI SDK's throw there).
 * @param {string} source
 */
export function hasUiSdkVersion(source) {
  const sf = ts.createSourceFile(
    "snippet.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let ok = true
  const visit = node => {
    if (ts.isIdentifier(node) && node.text === "TooltipProvider") ok = false
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf)
      const attr = name =>
        node.attributes.properties.find(
          p => ts.isJsxAttribute(p) && p.name.getText(sf) === name,
        )
      const has = (...names) => names.some(attr)
      const select = attr("onSelect")?.initializer?.expression
      if (
        (tag === "Calendar" && has("selected", "onSelect")) ||
        (tag === "CommandInput" && has("value", "onValueChange")) ||
        (tag === "Command" && has("shouldFilter")) ||
        (tag === "CommandItem" &&
          select &&
          !(ts.isArrowFunction(select) && !select.parameters.length)) ||
        (MENU_ITEM.test(tag) && has("onClick")) ||
        (tag === "Select" && has("items")) ||
        ["Popover", "ContextMenuContent", "Tooltip"].includes(tag) ||
        (MENU_PART.test(tag) && !inMenu(node))
      )
        ok = false
    }
    if (ok) ts.forEachChild(node, visit)
  }
  visit(sf)
  return ok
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
