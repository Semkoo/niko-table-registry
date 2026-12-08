const BASE_TREE = "/src/registry/bases/base/"

/**
 * The links a DocsLink renders. A link into the Base UI tree gets one link
 * per base whose tree has the same file, marked with the bases it shows for
 * (`data-bases`); a base without the file sees the Base UI link. Any other
 * link is one unmarked link, shown for every base.
 */
export function baseLinks(
  href: string,
  bases: readonly string[],
  exists: (repoPath: string) => boolean,
): { bases: string | undefined; href: string }[] {
  const at = href.indexOf(BASE_TREE)
  if (at === -1) return [{ bases: undefined, href }]
  const file = href.slice(at + BASE_TREE.length).replace(/[#?].*$/, "")
  const others = bases.filter(base => base !== "base")
  const own = others.filter(base =>
    exists(`src/registry/bases/${base}/${file}`),
  )
  if (own.length === 0) return [{ bases: undefined, href }]
  const fallback = others.filter(base => !own.includes(base))
  return [
    { bases: ["base", ...fallback].join(" "), href },
    ...own.map(base => ({
      bases: base,
      href: href.replace(BASE_TREE, `/src/registry/bases/${base}/`),
    })),
  ]
}
