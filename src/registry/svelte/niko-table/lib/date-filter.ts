/** What the date filters share: dates as the table stores and shows them. */
import { formatDate } from "./format.js"

/** A stored day: a timestamp, or one as text (from a URL). */
export function toDate(value: unknown): Date | undefined {
  if (!value || (typeof value !== "number" && typeof value !== "string")) {
    return undefined
  }
  const date = new Date(Number(value))
  return Number.isNaN(date.getTime()) ? undefined : date
}

/** "July 9, 2026", or "July 9, 2026 - July 20, 2026". */
export const dateText = (dates: (Date | undefined)[]) =>
  dates
    .filter(date => date !== undefined)
    .map(date => formatDate(date))
    .join(" - ")
