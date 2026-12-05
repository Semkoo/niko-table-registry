import { useEffect, useRef } from "react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLocalStorage } from "@/hooks/useLocalStorage"
import { BaseSwitch } from "@/components/markdown/base-switch/base-switch"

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
        onValueChange={setSelectedTab}
        className="gap-0"
      >
        <TabsList className="nt-switch">
          <TabsTrigger value="cli">CLI</TabsTrigger>
          <TabsTrigger value="manual">Manual</TabsTrigger>
        </TabsList>
      </Tabs>
      <BaseSwitch />
    </div>
  )
}
