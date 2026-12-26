/** What a piece needs the table to turn on. */
export interface FeatureRequirements {
  enableFilters?: boolean
  enablePagination?: boolean
  enableRowSelection?: boolean
  enableSorting?: boolean
  enableMultiSort?: boolean
  enableGrouping?: boolean
  enableExpanding?: boolean
  enableColumnResizing?: boolean
}

/** A column def as detection reads it; a group holds its children in `columns`. */
type DetectableColumn = {
  enableColumnFilter?: boolean
  columns?: ReadonlyArray<DetectableColumn>
}

/** The features the columns ask for by themselves. */
export function featuresOfColumns(
  columns: ReadonlyArray<DetectableColumn>,
): FeatureRequirements {
  const canFilter = (column: DetectableColumn): boolean =>
    !!column.enableColumnFilter || !!column.columns?.some(canFilter)
  return columns.some(canFilter) ? { enableFilters: true } : {}
}

/** The features found, as the server writes them in the page. */
export const toAttribute = (found: FeatureRequirements) =>
  Object.entries(found)
    .filter(([, isOn]) => isOn)
    .map(([name]) => name)
    .join(" ")

export const fromAttribute = (value: string): FeatureRequirements =>
  Object.fromEntries(
    value
      .split(" ")
      .filter(Boolean)
      .map(name => [name, true]),
  )
