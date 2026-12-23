import { useEffect, useRef, useState } from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { Tabs, TabsList } from "@/components/ui/tabs"
import { BasePreview } from "@/components/markdown/live-preview/base-preview"
import {
  EXAMPLE_MODULES,
  exampleFile,
} from "@/components/markdown/live-preview/preview-modules"
import { captureEvent } from "@/lib/analytics"

export type Demo =
  | "niko-table/simple"
  | "niko-table/basic"
  | "niko-table/search"
  | "niko-table/advanced"
  | "niko-table/all-features-table"
  | "niko-table/row-selection"
  | "niko-table/row-selection-state"
  | "niko-table/row-expansion"
  | "niko-table/row-expansion-state"
  | "niko-table/tree-table"
  | "niko-table/tree-table-state"
  | "niko-table/virtualization-table"
  | "niko-table/virtualization-table-state"
  | "niko-table/faceted"
  | "niko-table/faceted-state"
  | "niko-table/filter-prompt"
  | "niko-table/filter-prompt-state"
  | "niko-table/aside"
  | "niko-table/aside-state"
  | "niko-table/advanced-state"
  | "niko-table/advanced-inline"
  | "niko-table/advanced-inline-state"
  | "niko-table/advanced-nuqs-state"
  | "niko-table/server-side-state"
  | "niko-table/server-side-nuqs-state"
  | "niko-table/drizzle-state"
  | "niko-table/drizzle-nuqs-state"
  | "niko-table/basic-state"
  | "niko-table/search-state"
  | "niko-table/row-dnd"
  | "niko-table/row-dnd-state"
  | "niko-table/column-dnd"
  | "niko-table/column-dnd-state"
  | "niko-table/column-pinning"
  | "niko-table/column-pinning-state"
  | "niko-table/grouping"
  | "niko-table/grouping-state"
  | "niko-table/column-resize"
  | "niko-table/column-resize-state"
  | "niko-table/column-resize-autofit"
  | "niko-table/column-resize-persisted"
  | "niko-table/virtualized-row-dnd"
  | "niko-table/virtualized-column-dnd"
  | "niko-table/row-context-menu"
  | "niko-table/inline-edit"
  | "niko-table/inline-edit-state"
  | "niko-table/grid-all-features"
  | "niko-table/grid-showcase"
  | "niko-table/table-showcase"
  | "niko-table/grid-basic"
  | "niko-table/grid-basic-state"
  | "niko-table/grid-cell-types"
  | "niko-table/grid-cell-types-state"
  | "niko-table/grid-dynamic-columns"
  | "niko-table/grid-dynamic-columns-state"
  | "niko-table/grid-save"
  | "niko-table/grid-save-state"
  | "niko-table/grid-server-side-state"
  | "niko-table/grid-validation"
  | "niko-table/grid-validation-state"
  | "niko-table/grid-portaled-cell"
  | "niko-table/infinite-scroll-table"
  | "niko-table/infinite-scroll-table-state"
  | "niko-table/infinite-scroll-virtualized-table"
  | "niko-table/infinite-scroll-virtualized-table-state"

type Tab = "preview" | "code"

/**
 * Tab chrome only. The highlighted `<Code>` block is SSR’d as a sibling in
 * `code-preview.astro` (outside this island) so Expressive Code’s stylesheet
 * is emitted onto the page — client-island slots strip that CSS link.
 */
export function CodePreviewTabBar() {
  const [tab, setTab] = useState<Tab>("preview")
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    rootRef.current
      ?.closest("[data-code-preview]")
      ?.setAttribute("data-state", tab)
  }, [tab])

  return (
    <div ref={rootRef}>
      <Tabs
        value={tab}
        onValueChange={value => {
          setTab(value as Tab)
          captureEvent("code_preview_tab_selected", { tab: value })
        }}
        className="gap-0"
      >
        <TabsList className="nt-switch">
          {/* .nt-switch-tab: shadcn's TabsTrigger class list, once in global.css. */}
          <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            className="nt-switch-tab"
            value="preview"
          >
            Preview
          </TabsPrimitive.Tab>
          <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            className="nt-switch-tab"
            value="code"
          >
            Code
          </TabsPrimitive.Tab>
        </TabsList>
      </Tabs>
    </div>
  )
}

/** The live preview of one example, on the picked base. */
export function CodePreviewDemo({ demo }: { demo: Demo }) {
  return <BasePreview modules={EXAMPLE_MODULES} file={exampleFile(demo)} />
}
