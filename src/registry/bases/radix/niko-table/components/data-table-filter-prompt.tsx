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
import type { RowData } from "@tanstack/react-table"
import { registerComponentFeatures } from "../config/feature-detection"
import { useDataTable } from "../core/data-table-context"
import {
  TableFilterPrompt,
  type TableFilterPromptProps,
} from "../filters/table-filter-prompt"

/**
 * Lets users describe filters in their own words, connected to the DataTable
 * context. Nest the pieces from `filters/table-filter-prompt`.
 *
 * @example
 * // Outside the component, so every render shares them.
 * const models = [builtInModel(), webLlmModel()]
 *
 * <DataTableFilterPrompt models={models}>
 *   <TableFilterPromptInput />
 *   <TableFilterPromptSetup />
 *   <TableFilterPromptStatus />
 * </DataTableFilterPrompt>
 */
export function DataTableFilterPrompt<TData extends RowData>(
  props: Omit<TableFilterPromptProps<TData>, "table">,
) {
  const { table } = useDataTable<TData>()
  return <TableFilterPrompt<TData> table={table} {...props} />
}

DataTableFilterPrompt.displayName = "DataTableFilterPrompt"
// An add-on: it turns filtering on itself, so core does not need to know it.
registerComponentFeatures("DataTableFilterPrompt", { enableFilters: true })
