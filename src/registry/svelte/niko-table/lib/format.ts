/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */

export function formatDate(
  date: Date | string | number | undefined,
  opts: Intl.DateTimeFormatOptions = {},
) {
  if (!date) return ""

  try {
    return new Intl.DateTimeFormat("en-US", {
      month: opts.month ?? "long",
      day: opts.day ?? "numeric",
      year: opts.year ?? "numeric",
      ...opts,
    }).format(new Date(date))
  } catch {
    return ""
  }
}

/**
 * Format a value into a human-readable label.
 * Capitalizes first letter of each word and replaces hyphens/underscores with spaces.
 *
 * @example
 * formatLabel("firstName") // "FirstName"
 * formatLabel("first-name") // "First Name"
 * formatLabel("first_name") // "First Name"
 * formatLabel("true") // "Yes"
 * formatLabel("false") // "No"
 */
export function formatLabel(value: string): string {
  // Handle boolean values
  if (value === "true") return "Yes"
  if (value === "false") return "No"

  return value
    .replace(/[-_]/g, " ")
    .split(" ")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

/**
 * Create a date relative to a fixed epoch by subtracting days.
 * Deterministic — safe for mock data / SSR hydration (no `Date.now()`).
 * Local noon, so it is the same calendar day in every time zone: the server
 * and the browser write the same day, and date filters (local days) match it.
 *
 * @param days - Number of days to subtract from the mock epoch
 * @returns Date at local noon, N days before the epoch
 *
 * @example
 * daysAgo(7)   // 7 days before 2026-07-15
 * daysAgo(30)  // 30 days before 2026-07-15
 */
export function daysAgo(days: number): Date {
  return new Date(2026, 6, 15 - days, 12)
}

/**
 * Format URL query parameters into a human-readable query string for display.
 * Decodes URL-encoded values and formats JSON objects in a readable way.
 *
 * @param urlParams - The parsed URL parameters object
 * @param urlKeys - Mapping of parameter keys to URL query keys
 * @returns Formatted query string (e.g., `?search=i&global={"filters":[...]}`)
 *
 * @example
 * ```ts
 * const urlParams = { search: "i", globalFilter: { filters: [...], joinOperator: "mixed" } }
 * const urlKeys = { search: "search", globalFilter: "global" }
 * formatQueryString(urlParams, urlKeys)
 * // Returns: "?search=i&global={"filters":[...], "joinOperator":"mixed"}"
 * ```
 */
export function formatQueryString(
  urlParams: Record<string, unknown>,
  urlKeys: Record<string, string>,
): string {
  const parts: string[] = []

  // Helper to format JSON compactly for display (but show full for global filter)
  const formatJson = (obj: unknown, showFull = false): string => {
    try {
      if (showFull) {
        // For global filter, show full JSON
        return JSON.stringify(obj)
      }
      const str = JSON.stringify(obj)
      // For short values, return as-is
      if (str.length <= 80) {
        return str
      }
      // For arrays, show count
      if (Array.isArray(obj) && obj.length > 0) {
        return `[{...}] (${obj.length} items)`
      }
      // For objects, show structure
      if (typeof obj === "object" && obj !== null) {
        const keys = Object.keys(obj)
        if (keys.length > 0) {
          const firstKey = keys[0] ?? ""
          const firstValue = (obj as Record<string, unknown>)[firstKey]
          if (Array.isArray(firstValue)) {
            return `{${firstKey}: [...], ...}`
          }
          if (typeof firstValue === "object" && firstValue !== null) {
            return `{${firstKey}: {...}, ...}`
          }
          return `{${firstKey}: ${String(firstValue)}, ...}`
        }
      }
      // Fallback: truncate long strings
      return str.length > 100 ? `${str.slice(0, 100)}...` : str
    } catch {
      return String(obj)
    }
  }

  // Add all non-empty params using the URL key mapping
  if (urlParams.pageIndex !== undefined && urlParams.pageIndex !== 0) {
    parts.push(`${urlKeys.pageIndex}=${urlParams.pageIndex}`)
  }
  if (urlParams.pageSize !== undefined && urlParams.pageSize !== 10) {
    parts.push(`${urlKeys.pageSize}=${urlParams.pageSize}`)
  }
  if (
    urlParams.sort &&
    Array.isArray(urlParams.sort) &&
    urlParams.sort.length > 0
  ) {
    parts.push(`${urlKeys.sort}=${formatJson(urlParams.sort)}`)
  }
  if (
    urlParams.filters &&
    Array.isArray(urlParams.filters) &&
    urlParams.filters.length > 0
  ) {
    // Show full JSON for filters
    parts.push(`${urlKeys.filters}=${formatJson(urlParams.filters, true)}`)
  }
  if (urlParams.search && typeof urlParams.search === "string") {
    parts.push(`${urlKeys.search}=${urlParams.search}`)
  }
  // Only include globalFilter if it's an object (complex filters)
  // Show full JSON for global filter
  if (
    urlParams.globalFilter &&
    typeof urlParams.globalFilter === "object" &&
    urlParams.globalFilter !== null &&
    "filters" in urlParams.globalFilter
  ) {
    parts.push(
      `${urlKeys.globalFilter}=${formatJson(urlParams.globalFilter, true)}`,
    )
  }
  if (
    urlParams.columnVisibility &&
    typeof urlParams.columnVisibility === "object" &&
    urlParams.columnVisibility !== null &&
    Object.keys(urlParams.columnVisibility).length > 0
  ) {
    parts.push(
      `${urlKeys.columnVisibility}=${formatJson(urlParams.columnVisibility)}`,
    )
  }
  if (
    urlParams.inlineFilters &&
    Array.isArray(urlParams.inlineFilters) &&
    urlParams.inlineFilters.length > 0
  ) {
    parts.push(
      `${urlKeys.inlineFilters}=${formatJson(urlParams.inlineFilters)}`,
    )
  }
  if (urlParams.filterMode && urlParams.filterMode !== "standard") {
    parts.push(`${urlKeys.filterMode}=${urlParams.filterMode}`)
  }

  return parts.length > 0 ? `?${parts.join("&")}` : "No query params"
}
