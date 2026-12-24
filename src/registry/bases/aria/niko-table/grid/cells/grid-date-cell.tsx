"use client"
"use no memo"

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
import {
  fromDate,
  getLocalTimeZone,
  toCalendarDate,
} from "@internationalized/date"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverTrigger } from "@/components/ui/popover"

import type { CellEditorProps } from "./cell-props"
import { cellTriggerClass } from "./cell-styles"
import { GridCellDisplay } from "./grid-cell-display"

export interface GridDateCellProps extends CellEditorProps {
  placeholder?: string
  /**
   * Days the calendar does not offer, such as days outside a season. It covers
   * the calendar only: check pasted and filled dates in your `resolveCell`.
   */
  isDateDisabled?: (date: Date) => boolean
}

/** Parse an ISO `YYYY-MM-DD` (local, no TZ shift), or undefined. */
function parseISODate(raw: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
  if (!m) return undefined
  const y = Number(m[1])
  const mo = Number(m[2])
  const day = Number(m[3])
  const d = new Date(y, mo - 1, day)
  // Reject calendar-invalid values JS silently rolls over (2026-02-31 → Mar 3).
  if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== day) {
    return undefined
  }
  return d
}

function toISODate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * Date cell. Display shows the stored `YYYY-MM-DD`; editing opens a portaled
 * calendar (double-click / Enter / typing). Picking a day commits the ISO date.
 * The calendar + popover live in `GridDateEditor`, mounted ONLY while editing.
 *
 * Deliberate divergence from the text cell: typing opens the calendar but the
 * typed character is NOT seeded (`editSeed` is ignored) — a calendar has no
 * text affordance to seed. Escape / click-away closes without committing.
 */
export function GridDateCell(props: GridDateCellProps) {
  const { cell, placeholder, isFocused, isSelected, isEditing } = props
  if (!isEditing) {
    return (
      <GridCellDisplay
        status={cell.status}
        error={cell.error}
        isFocused={isFocused}
        isSelected={isSelected}
      >
        {cell.raw || placeholder}
      </GridCellDisplay>
    )
  }
  return <GridDateEditor {...props} />
}

/** The open calendar popover — mounted only while this cell is being edited. */
function GridDateEditor({
  required,
  isDateDisabled,
  cell,
  placeholder,
  isSelected,
  onCommit,
  onEditingChange,
}: GridDateCellProps) {
  const selected = parseISODate(cell.raw)
  const value = selected
    ? toCalendarDate(fromDate(selected, getLocalTimeZone()))
    : null
  return (
    <PopoverTrigger
      isOpen
      onOpenChange={open => {
        if (!open) onEditingChange(false)
      }}
    >
      <Button
        variant="ghost"
        // React Aria's Button drops `aria-invalid`; put it on the <button>.
        render={domProps => (
          <button {...domProps} aria-invalid={cell.status === "invalid"} />
        )}
        className={cellTriggerClass({
          status: cell.status,
          isFocused: true,
          isSelected,
          isEmpty: cell.status === "empty",
        })}
      >
        <span className="flex-1 truncate">{cell.raw || placeholder}</span>
        {required && <span className="sr-only">Required</span>}
      </Button>
      <Popover
        data-grid-cell-editor=""
        placement="bottom start"
        className="w-auto p-0"
      >
        <Calendar
          isDateUnavailable={date =>
            isDateDisabled?.(date.toDate(getLocalTimeZone())) ?? false
          }
          autoFocus
          value={value}
          defaultFocusedValue={value ?? undefined}
          onChange={next => {
            const iso = toISODate(next.toDate(getLocalTimeZone()))
            // Only commit a real change — re-picking the same day would
            // otherwise push a phantom undo-history entry.
            if (iso !== cell.raw) {
              onCommit({ raw: iso, value: iso, status: "valid" })
            }
            onEditingChange(false)
          }}
        />
      </Popover>
    </PopoverTrigger>
  )
}
