import { useEffect, useRef } from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { Tabs, TabsList } from "@/components/ui/tabs"
import { useLocalStorage } from "@/hooks/useLocalStorage"
import { BaseSwitch } from "@/components/markdown/base-switch/base-switch"
import { captureEvent } from "@/lib/analytics"

/**
 * Tab chrome only: CLI | Manual and the base switch. The CLI steps and the
 * Manual content are static siblings in `installation-tabs.astro`, shown by
 * `data-state` on `[data-installation-tabs]` (like `CodePreviewTabBar`), so
 * Astro does not render them a second time as island children.
 */
export function InstallationTabBar() {
  const [selectedTab, setSelectedTab] = useLocalStorage(
    "installation-method",
    "cli",
  )
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    rootRef.current
      ?.closest("[data-installation-tabs]")
      ?.setAttribute("data-state", selectedTab)
  }, [selectedTab])

  return (
    <div
      ref={rootRef}
      className="flex flex-wrap items-center justify-between gap-x-1 gap-y-2 sm:gap-x-2"
    >
      <Tabs
        value={selectedTab}
        onValueChange={value => {
          setSelectedTab(value)
          captureEvent("installation_method_selected", { method: value })
        }}
        className="gap-0"
      >
        <TabsList className="nt-switch">
          {/* .nt-switch-tab: shadcn's TabsTrigger class list, once in global.css. */}
          <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            className="nt-switch-tab"
            value="cli"
          >
            CLI
          </TabsPrimitive.Tab>
          <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            className="nt-switch-tab"
            value="manual"
          >
            Manual
          </TabsPrimitive.Tab>
        </TabsList>
      </Tabs>
      <BaseSwitch />
    </div>
  )
}
