"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's calendar adapter, UI SDK build. The react-day-picker shaped
 * API Niko Table uses (`mode` "single" | "range", `selected` / `onSelect` with
 * JS `Date`s, `defaultMonth`) on top of the UI SDK shadcn `Calendar`, whose
 * values are ISO `"yyyy-MM-dd"` strings. `date-fns` converts both ways in
 * local time, so the day never shifts.
 */
import { format, parseISO } from "date-fns"

import { Calendar as CalendarPrimitive } from "@/components/ui/calendar"

/** Same shape as react-day-picker's `DateRange`. */
type DateRange = { from: Date | undefined; to?: Date | undefined }

type CalendarProps = {
  className?: string
  captionLayout?: "label" | "dropdown"
  defaultMonth?: Date
  /** react-day-picker option; the popover moves focus into the calendar. */
  autoFocus?: boolean
  "aria-label"?: string
} & (
  | {
      mode: "single"
      selected?: Date
      onSelect?: (date: Date | undefined) => void
    }
  | {
      mode: "range"
      selected?: DateRange
      onSelect?: (range: DateRange | undefined) => void
    }
)

const ISO_DATE = "yyyy-MM-dd"

function toISODate(date: Date | undefined): string | null {
  return date ? format(date, ISO_DATE) : null
}

function toDate(iso: string): Date {
  // parseISO reads a bare date as local midnight (new Date(iso) is UTC).
  return parseISO(iso)
}

function Calendar(props: CalendarProps) {
  const common = {
    className: props.className,
    captionLayout: props.captionLayout,
    "aria-label": props["aria-label"],
    defaultMonth: props.defaultMonth
      ? format(props.defaultMonth, "yyyy-MM")
      : undefined,
  }

  if (props.mode === "range") {
    const { selected, onSelect } = props
    const start = toISODate(selected?.from)
    const end = toISODate(selected?.to)
    return (
      <CalendarPrimitive
        {...common}
        mode="range"
        value={start && end ? [start, end] : null}
        onValueChange={value =>
          onSelect?.(
            Array.isArray(value) && value.length === 2
              ? { from: toDate(value[0]), to: toDate(value[1]) }
              : undefined,
          )
        }
      />
    )
  }

  const { selected, onSelect } = props
  return (
    <CalendarPrimitive
      {...common}
      mode="single"
      deselectable
      value={toISODate(selected)}
      onValueChange={value =>
        onSelect?.(typeof value === "string" ? toDate(value) : undefined)
      }
    />
  )
}

export { Calendar }
