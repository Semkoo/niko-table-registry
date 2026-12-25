import { computed } from "vue"
import { useGridCell } from "../lib/use-grid-cell"

/** One choice of a `GridComboboxCell` or `GridSelectCell`. */
export interface GridOption {
  label: string
  value: string
}

/** What a cell with options shows. */
export function useOptionText(props: {
  options: readonly GridOption[]
  placeholder: string
  displayLabel?: string | null
}) {
  const { cell } = useGridCell()
  return computed(() => {
    const { raw, value, status } = cell.value
    if (props.displayLabel) return props.displayLabel
    if (status === "invalid") return raw
    const picked = props.options.find(option => option.value === value)
    return picked?.label ?? props.placeholder
  })
}
