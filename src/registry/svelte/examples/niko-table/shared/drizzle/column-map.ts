import type { AnyPgColumn } from "./mock-drizzle.js"

/** Stands in for the table in `db/schema.ts`. */
const products = {
  name: { name: "name", key: "name", dataType: "string" },
  category: { name: "category", key: "category", dataType: "string" },
  brand: { name: "brand", key: "brand", dataType: "string" },
  price: { name: "price", key: "price", dataType: "number" },
  stock: { name: "stock", key: "stock", dataType: "number" },
  rating: { name: "rating", key: "rating", dataType: "number" },
  inStock: { name: "in_stock", key: "inStock", dataType: "boolean" },
  releaseDate: { name: "release_date", key: "releaseDate", dataType: "date" },
} satisfies Record<string, AnyPgColumn>

/** The table's column ids to Drizzle's columns. */
const columnMap: Record<string, AnyPgColumn> = products

export function findColumn(id: string): AnyPgColumn | undefined {
  // `hasOwn`: every object has a `constructor`, and an id can come from a link.
  return Object.hasOwn(columnMap, id) ? columnMap[id] : undefined
}

/** The text columns. The search box looks in these. */
export const searchableColumns: AnyPgColumn[] = [
  products.name,
  products.category,
  products.brand,
]
