/**
 * Feature detection matches by displayName, so every key in the map must be
 * a real component's displayName.
 */
import { expect, test } from "vitest"

import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import {
  detectFeaturesFromChildren,
  getRegisteredComponents,
} from "@/components/niko-table/config/feature-detection"
import { TableInline } from "@/components/niko-table/filters/table-inline-filter"

test("the inline filter turns filtering on", () => {
  expect(TableInline.displayName).toBe("TableInline")
  expect(getRegisteredComponents().TableInline).toEqual({
    enableFilters: true,
  })
})

test("the column header turns sorting on", () => {
  expect(DataTableColumnHeader.displayName).toBe("DataTableColumnHeader")
  const found = detectFeaturesFromChildren(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <DataTableColumnHeader {...({} as any)} />,
  )
  expect(found.enableSorting).toBe(true)
})

test("no key names a component that does not exist", () => {
  const registered = getRegisteredComponents()
  expect(registered).not.toHaveProperty("TableInlineFilter")
  expect(registered).not.toHaveProperty("TableColumnHeader")
})
