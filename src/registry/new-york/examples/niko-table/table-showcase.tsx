"use client"

import * as React from "react"
import { daysAgo } from "@/components/niko-table/lib/format"
import { cn } from "@/lib/utils"
import AdvancedTableExample, { type Product } from "./advanced"

const ROW_COUNT_OPTIONS = [500, 10_000, 100_000, 500_000, 1_000_000] as const
const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact" })
const CATEGORIES = ["electronics", "clothing", "home-garden", "sports", "books"]
const BRANDS = [
  "apple",
  "samsung",
  "nike",
  "adidas",
  "sony",
  "lg",
  "dell",
  "hp",
]
const MAX_PRICE = 2000
const MAX_STOCK = 250
const MAX_RATING = 5
const RELEASE_SPAN_DAYS = 730

// Deterministic (no Math.random), so a row count always builds the same rows.
function makeProducts(count: number): Product[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    name: `Product ${i + 1}`,
    category: CATEGORIES[i % CATEGORIES.length]!,
    brand: BRANDS[i % BRANDS.length]!,
    price: 5 + ((i * 37) % MAX_PRICE),
    stock: (i * 13) % MAX_STOCK,
    rating: 1 + (i % MAX_RATING),
    inStock: i % 7 !== 0,
    releaseDate: daysAgo(i % RELEASE_SPAN_DAYS),
  }))
}

/** Home page showcase: the advanced table plus a stress test row count. */
export function TableShowcase() {
  const [rows, setRows] = React.useState<Product[]>()
  const [genMs, setGenMs] = React.useState<number | null>(null)
  const regenerate = React.useCallback((count: number) => {
    const t0 = performance.now()
    const next = makeProducts(count)
    setGenMs(Math.round(performance.now() - t0))
    setRows(next)
  }, [])

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">
          Stress test (rows):
        </span>
        {ROW_COUNT_OPTIONS.map(count => (
          <button
            key={count}
            type="button"
            onClick={() => regenerate(count)}
            className={cn(
              "rounded-md border border-border px-3 py-1.5 text-sm tabular-nums transition-colors",
              count === rows?.length
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted",
            )}
          >
            {COMPACT.format(count)}
          </button>
        ))}
        {genMs != null && rows && (
          <span className="text-xs text-muted-foreground tabular-nums">
            built {rows.length.toLocaleString("en-US")} rows in {genMs}ms
          </span>
        )}
      </div>
      <AdvancedTableExample data={rows} />
    </div>
  )
}
