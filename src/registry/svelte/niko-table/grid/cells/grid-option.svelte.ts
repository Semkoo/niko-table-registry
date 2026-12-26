import { useGridCell } from "../hooks/use-grid-cell.js"

/** One choice of a `GridComboboxCell` or `GridSelectCell`. */
export interface GridOption {
  label: string
  value: string
}

/** What a cell with options shows. */
export function useOptionText(
  props: () => {
    options: readonly GridOption[]
    placeholder: string
    displayLabel?: string | null
  },
) {
  const grid = useGridCell()
  const text = $derived.by(() => {
    const { raw, value, status } = grid.cell
    const { options, placeholder, displayLabel } = props()
    if (displayLabel) return displayLabel
    if (status === "invalid") return raw
    return options.find(option => option.value === value)?.label ?? placeholder
  })
  return {
    get current() {
      return text
    },
  }
}
