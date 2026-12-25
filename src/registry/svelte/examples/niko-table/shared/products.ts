/** The products of the server and address bar examples, and their columns. */
import { FILTER_VARIANTS } from "#lib/components/niko-table/lib/constants.js"
import { daysAgo } from "#lib/components/niko-table/lib/format.js"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"

export type Product = {
  id: string
  name: string
  category: string
  brand: string
  price: number
  stock: number
  rating: number
  inStock: boolean
  releaseDate: Date
}

export const categoryOptions = [
  { label: "Electronics", value: "electronics" },
  { label: "Clothing", value: "clothing" },
  { label: "Home & Garden", value: "home-garden" },
  { label: "Sports", value: "sports" },
  { label: "Books", value: "books" },
]

export const brandOptions = [
  { label: "Apple", value: "apple" },
  { label: "Samsung", value: "samsung" },
  { label: "Nike", value: "nike" },
  { label: "Adidas", value: "adidas" },
  { label: "Sony", value: "sony" },
  { label: "LG", value: "lg" },
  { label: "Dell", value: "dell" },
  { label: "HP", value: "hp" },
]

export const columnIds = [
  "name",
  "category",
  "brand",
  "price",
  "stock",
  "rating",
  "inStock",
  "releaseDate",
]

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
    },
  },
  {
    accessorKey: "brand",
    meta: {
      variant: FILTER_VARIANTS.SELECT,
      options: brandOptions,
    },
  },
  {
    accessorKey: "price",
    meta: { unit: "$", variant: FILTER_VARIANTS.NUMBER },
  },
  { accessorKey: "stock", meta: { variant: FILTER_VARIANTS.NUMBER } },
  { accessorKey: "rating", meta: { variant: FILTER_VARIANTS.NUMBER } },
  {
    accessorKey: "inStock",
    meta: { label: "In Stock", variant: FILTER_VARIANTS.BOOLEAN },
  },
  {
    accessorKey: "releaseDate",
    meta: { label: "Release Date", variant: FILTER_VARIANTS.DATE },
  },
]

export const products: Product[] = [
  {
    id: "1",
    name: "iPhone 15 Pro",
    category: "electronics",
    brand: "apple",
    price: 999,
    stock: 45,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(5),
  },
  {
    id: "2",
    name: "Galaxy S24 Ultra",
    category: "electronics",
    brand: "samsung",
    price: 1199,
    stock: 32,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(10),
  },
  {
    id: "3",
    name: "Air Jordan 1",
    category: "sports",
    brand: "nike",
    price: 170,
    stock: 8,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(25),
  },
  {
    id: "4",
    name: "Ultraboost 23",
    category: "sports",
    brand: "adidas",
    price: 190,
    stock: 15,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(50),
  },
  {
    id: "5",
    name: "PlayStation 5",
    category: "electronics",
    brand: "sony",
    price: 499,
    stock: 0,
    rating: 5,
    inStock: false,
    releaseDate: daysAgo(365),
  },
  {
    id: "6",
    name: "OLED C3 TV",
    category: "electronics",
    brand: "lg",
    price: 1499,
    stock: 12,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(90),
  },
  {
    id: "7",
    name: "XPS 15 Laptop",
    category: "electronics",
    brand: "dell",
    price: 1899,
    stock: 20,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(120),
  },
  {
    id: "8",
    name: "Spectre x360",
    category: "electronics",
    brand: "hp",
    price: 1599,
    stock: 18,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(15),
  },
  {
    id: "9",
    name: "MacBook Pro 16",
    category: "electronics",
    brand: "apple",
    price: 2499,
    stock: 25,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(30),
  },
  {
    id: "10",
    name: "Galaxy Book3",
    category: "electronics",
    brand: "samsung",
    price: 1399,
    stock: 14,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(180),
  },
  {
    id: "11",
    name: "Running Shorts",
    category: "clothing",
    brand: "nike",
    price: 45,
    stock: 120,
    rating: 3,
    inStock: true,
    releaseDate: daysAgo(60),
  },
  {
    id: "12",
    name: "Training Jacket",
    category: "clothing",
    brand: "adidas",
    price: 85,
    stock: 65,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(45),
  },
  {
    id: "13",
    name: "Garden Tools Set",
    category: "home-garden",
    brand: "hp",
    price: 120,
    stock: 30,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(75),
  },
  {
    id: "14",
    name: "Programming Book",
    category: "books",
    brand: "dell",
    price: 60,
    stock: 50,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(200),
  },
  {
    id: "15",
    name: "Wireless Mouse",
    category: "electronics",
    brand: "lg",
    price: 35,
    stock: 200,
    rating: 3,
    inStock: true,
    releaseDate: daysAgo(150),
  },
]

/** As many products as you ask for: the ones above, each time a bit different. */
export const manyProducts = (count: number) =>
  Array.from({ length: Math.ceil(count / products.length) }, (_, round) =>
    products.map((base): Product => {
      const stock = Math.max(0, base.stock - round * 5)
      return {
        ...base,
        id: `${base.id}-${round}`,
        name: round ? `${base.name} (${round + 1})` : base.name,
        price: base.price + round * 10,
        stock,
        inStock: stock > 0,
        releaseDate: new Date(base.releaseDate.getTime() - round * 86_400_000),
      }
    }),
  )
    .flat()
    .slice(0, count)
