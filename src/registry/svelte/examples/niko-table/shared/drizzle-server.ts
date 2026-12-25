/**
 * MOCK DATABASE. Stands in for the API route of the Drizzle guide: it runs the
 * guide's `buildWhere` and `buildOrderBy` on rows in memory, and also gives the
 * SQL that Postgres would get.
 */
import { buildOrderBy, buildWhere } from "./drizzle/build-where.js"
import { numberParams } from "./drizzle/mock-drizzle.js"
import type { ProductQuery as SqlQuery } from "./drizzle/types.js"
import { manyProducts } from "./products.js"
import type { ProductPage, ProductQuery } from "./products-api.js"

const rows = manyProducts(500)

type Request = ProductQuery & Pick<SqlQuery, "timeZone">
/** `debug` is for the demo. */
type Response = ProductPage & { debug: { sql: string; params: unknown[] } }

export function fetchProducts(
  request: Request,
  signal: AbortSignal,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    // As JSON, the way it would reach your route.
    const query = JSON.parse(JSON.stringify(request)) as SqlQuery
    const timer = setTimeout(() => {
      try {
        resolve(answer(query))
      } catch (error) {
        reject(error)
      }
    }, 400)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

function matching(query: SqlQuery, exceptColumn?: string) {
  const where = buildWhere(query, exceptColumn)
  return where ? rows.filter(where.test) : [...rows]
}

function answer(query: SqlQuery): Response {
  const where = buildWhere(query)
  const orderBy = buildOrderBy(query)
  const found = matching(query).sort((a, b) => {
    for (const { cmp } of orderBy) {
      const order = cmp(a, b)
      if (order) return order
    }
    return 0
  })
  const offset = query.page * query.pageSize
  const sql = [
    "SELECT * FROM products",
    where && `WHERE ${where.sql}`,
    orderBy.length && `ORDER BY ${orderBy.map(order => order.sql).join(", ")}`,
    `LIMIT ${query.pageSize} OFFSET ${offset}`,
  ]
  return {
    data: found.slice(offset, offset + query.pageSize),
    total: found.length,
    facets: computeFacets(query),
    debug: {
      sql: numberParams(sql.filter(Boolean).join("\n")),
      params: where?.params ?? [],
    },
  }
}

/** Counts for each filter, without that filter itself. */
function computeFacets(query: SqlQuery): ProductPage["facets"] {
  const count = (id: "category" | "brand") => {
    const counts = new Map<string, number>()
    for (const { [id]: value } of matching(query, id)) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
    return [...counts].map(([value, count]) => ({ value, count }))
  }
  const prices = matching(query, "price").map(({ price }) => price)
  return {
    select: { category: count("category"), brand: count("brand") },
    range: prices.length
      ? { price: [Math.min(...prices), Math.max(...prices)] }
      : {},
  }
}
