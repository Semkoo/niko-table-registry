import { type ReactNode } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLocalStorage } from "@/hooks/useLocalStorage"
import { BaseSwitch } from "@/components/markdown/base-switch/base-switch"

export function InstallationTabsInternal({
  children,
  cliSteps,
}: {
  children: ReactNode
  cliSteps: ReactNode
}) {
  const [selectedTab, setSelectedTab] = useLocalStorage(
    "installation-method",
    "cli",
  )
  return (
    <Tabs
      value={selectedTab}
      onValueChange={setSelectedTab}
      className="not-content"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-2 sm:gap-x-2">
        <TabsList className="nt-switch">
          <TabsTrigger value="cli">CLI</TabsTrigger>
          <TabsTrigger value="manual">Manual</TabsTrigger>
        </TabsList>
        <BaseSwitch />
      </div>
      <TabsContent value="cli">{cliSteps}</TabsContent>
      <TabsContent value="manual">{children}</TabsContent>
    </Tabs>
  )
}
