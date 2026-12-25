import { describe, expect, it } from "vitest"
import { blocks } from "@/data/blocks"
import { buildGraph } from "../structured-data"

const SITE = "https://niko-table.com/"
type Node = Record<string, unknown>

function build(
  path: string,
  extra: Partial<Parameters<typeof buildGraph>[0]> = {},
) {
  return buildGraph({
    site: SITE,
    path,
    title: "Title",
    description: "Description",
    image: `${SITE}og/x.webp`,
    crumbs: [
      { label: "Home", href: "/" },
      { label: "Title", href: path },
    ],
    ...extra,
  })["@graph"] as Node[]
}

/** Every {"@id"} reference anywhere in the graph. */
function refs(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(refs)
  if (value === null || typeof value !== "object") return []
  const obj = value as Node
  const own =
    Object.keys(obj).length === 1 && typeof obj["@id"] === "string"
      ? [obj["@id"]]
      : []
  return [...own, ...Object.values(obj).flatMap(refs)]
}

const nodeOfType = (graph: Node[], type: string) =>
  graph.find(node => [node["@type"]].flat().includes(type))

describe("buildGraph", () => {
  it.each([
    "/",
    "/examples/basic-table",
    "/examples",
    "/blocks",
    "/vue/blocks",
    "/svelte/blocks",
  ])("resolves every @id inside the graph on %s", path => {
    const graph = build(path)
    const ids = new Set(graph.map(node => node["@id"]))
    for (const ref of refs(graph)) expect(ids).toContain(ref)
  })

  it("defines the shared entities with stable ids", () => {
    const ids = build("/").map(node => node["@id"])
    for (const name of ["org", "website", "software"])
      expect(ids).toContain(`${SITE}#${name}`)
    const software = nodeOfType(build("/"), "SoftwareApplication")
    expect(software).toMatchObject({
      applicationCategory: "DeveloperApplication",
      offers: { price: "0" },
    })
  })

  it("makes a docs page a TechArticle about the software, with git dates", () => {
    const dates = { published: "2026-01-01", modified: "2026-02-01" }
    const article = nodeOfType(
      build("/getting-started/installation", { dates }),
      "TechArticle",
    )
    expect(article).toMatchObject({
      headline: "Title",
      about: { "@id": `${SITE}#software` },
      author: { "@id": `${SITE}#org` },
      publisher: { "@id": `${SITE}#org` },
      image: `${SITE}og/x.webp`,
      datePublished: "2026-01-01",
      dateModified: "2026-02-01",
    })
  })

  it("leaves dates out when git has none", () => {
    const article = nodeOfType(build("/examples/basic-table"), "TechArticle")
    expect(article).not.toHaveProperty("datePublished")
  })

  it("only names the software on the software node", () => {
    const named = build("/getting-started/installation").filter(node =>
      [node["@type"]].flat().includes("SoftwareSourceCode"),
    )
    expect(named).toHaveLength(1)
  })

  it("lists a gallery's pages in an ItemList", () => {
    const page = nodeOfType(build("/blocks"), "CollectionPage")
    const list = (page?.mainEntity as Node).itemListElement as Node[]
    expect(list.map(item => item.url)).toEqual(
      blocks.map(block => `${SITE}blocks/${block.name}`),
    )
    const grid = nodeOfType(build("/data-grid/examples"), "CollectionPage")
    const gridList = (grid?.mainEntity as Node).itemListElement as Node[]
    expect(gridList.length).toBeGreaterThan(0)
    expect(gridList.map(item => String(item.url))).toContain(
      `${SITE}examples/basic-grid`,
    )
  })

  it("gives home no breadcrumb", () => {
    expect(nodeOfType(build("/"), "BreadcrumbList")).toBeUndefined()
  })
})
