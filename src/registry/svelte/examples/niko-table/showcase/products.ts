/** The products of the showcase, as many as you ask for, and their columns. */
import { FILTER_VARIANTS } from "#lib/components/niko-table/lib/constants.js"
import { daysAgo } from "#lib/components/niko-table/lib/format.js"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import { categoryOptions, type Product } from "../shared/products.js"

const MAX_PRICE = 2000
const MAX_STOCK = 250
const MAX_RATING = 5
const RELEASE_SPAN_DAYS = 730

// Name, category, brand.
const CATALOG = [
  ["iPhone 15 Pro", "electronics", "apple"],
  ["Galaxy S24 Ultra", "electronics", "samsung"],
  ["Air Jordan 1", "sports", "nike"],
  ["Ultraboost 23", "sports", "adidas"],
  ["PlayStation 5", "electronics", "sony"],
  ["OLED C3 TV", "electronics", "lg"],
  ["XPS 15 Laptop", "electronics", "dell"],
  ["Spectre x360", "electronics", "hp"],
  ["MacBook Pro 16", "electronics", "apple"],
  ["Galaxy Book3", "electronics", "samsung"],
  ["Running Shorts", "clothing", "nike"],
  ["Training Jacket", "clothing", "adidas"],
  ["Garden Tools Set", "home-garden", "hp"],
  ["Programming Book", "books", "dell"],
  ["Wireless Mouse", "electronics", "lg"],
] as const

/** The same rows every time, so the server's HTML and the browser agree. */
export const makeProducts = (count: number) =>
  Array.from({ length: count }, (_, i): Product => {
    const [name, category, brand] = CATALOG[i % CATALOG.length] ?? CATALOG[0]
    const round = Math.floor(i / CATALOG.length)
    return {
      id: String(i + 1),
      name: round ? `${name} #${round + 1}` : name,
      category,
      brand,
      price: 5 + ((i * 37) % MAX_PRICE),
      stock: (i * 13) % MAX_STOCK,
      rating: 1 + (i % MAX_RATING),
      inStock: i % 7 !== 0,
      releaseDate: daysAgo(i % RELEASE_SPAN_DAYS),
    }
  })

const brandOptions = [...new Set(CATALOG.map(([, , brand]) => brand))].map(
  value => ({ label: value, value }),
)
export const inStockOptions = [
  { label: "Yes", value: "true" },
  { label: "No", value: "false" },
]

// Every option is written out: from a server the table holds one page, and that
// page does not have every value.
export const columns: DataTableColumns<Product> = [
  {
    accessorKey: "name",
    meta: { label: "Product Name", variant: FILTER_VARIANTS.TEXT },
  },
  {
    accessorKey: "category",
    meta: {
      variant: FILTER_VARIANTS.SELECT,
      options: categoryOptions,
      autoOptions: false,
    },
  },
  {
    accessorKey: "brand",
    meta: {
      variant: FILTER_VARIANTS.SELECT,
      options: brandOptions,
      autoOptions: false,
    },
  },
  {
    accessorKey: "price",
    meta: {
      unit: "$",
      variant: FILTER_VARIANTS.NUMBER,
      range: [0, MAX_PRICE + 5],
    },
  },
  { accessorKey: "stock", meta: { variant: FILTER_VARIANTS.NUMBER } },
  { accessorKey: "rating", meta: { variant: FILTER_VARIANTS.NUMBER } },
  {
    accessorKey: "inStock",
    meta: {
      label: "In Stock",
      variant: FILTER_VARIANTS.BOOLEAN,
      options: inStockOptions,
      autoOptions: false,
    },
  },
  {
    accessorKey: "releaseDate",
    meta: { label: "Release Date", variant: FILTER_VARIANTS.DATE },
  },
]
