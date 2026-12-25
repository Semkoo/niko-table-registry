import type { AnyPgColumn } from "./mock-drizzle"

/** Stands in for the table in `db/schema.ts`. */
const products = {
  name: { name: "name", key: "name" },
  category: { name: "category", key: "category" },
  brand: { name: "brand", key: "brand" },
  price: { name: "price", key: "price" },
  stock: { name: "stock", key: "stock" },
  rating: { name: "rating", key: "rating" },
  inStock: { name: "in_stock", key: "inStock" },
  releaseDate: { name: "release_date", key: "releaseDate" },
} satisfies Record<string, AnyPgColumn>

/** The table's column ids to Drizzle's columns. An unknown id finds nothing. */
export const columnMap: Record<string, AnyPgColumn> = products

/** The text columns. The search box looks in these. */
export const searchableColumns: AnyPgColumn[] = [
  products.name,
  products.category,
  products.brand,
]
