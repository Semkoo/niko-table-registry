import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useLocalStorage } from "@/hooks/useLocalStorage"
import { CheckIcon, ClipboardIcon, TerminalIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useBase, type Base } from "@/components/markdown/base-switch/bases"
import { captureEvent, captureLog } from "@/lib/analytics"

export type Action = "install" | "run"

const PACKAGE_MANAGER_PREFIXES: Record<Action, Record<string, string>> = {
  install: {
    pnpm: `pnpm add`,
    npm: `npm install`,
    yarn: `yarn add`,
    bun: `bun add`,
  },
  run: {
    pnpm: `pnpm dlx`,
    npm: `npx`,
    yarn: `yarn dlx`,
    bun: `bunx --bun`,
  },
}

export function CliCommandCodeInternal({
  command,
  action,
}: {
  /** One command, or one per base (the picked base's command shows). */
  command: string | Record<Base, string>
  action: Action
}) {
  const base = useBase()
  // Built here, not passed in: as props, every command was serialized into
  // the page once per package manager and base.
  const picked = typeof command === "string" ? command : command[base]
  const commands = Object.entries(PACKAGE_MANAGER_PREFIXES[action]).map(
    ([label, prefix]) => ({ label, code: `${prefix} ${picked}` }),
  )
  const [selectedTab, setSelectedTab] = useLocalStorage(
    "cli-method",
    commands[0].label,
  )
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  )

  function handleCopy() {
    const command = commands.find(cmd => cmd.label === selectedTab)
    if (command) {
      navigator.clipboard
        .writeText(command.code)
        .then(() => {
          setCopyState("copied")
          captureEvent("install_command_copied", {
            source: "cli_tabs",
            action,
            package_manager: command.label,
            base,
            command: command.code,
          })
          captureLog("info", "install command copied", {
            source: "cli_tabs",
            package_manager: command.label,
            base,
          })
        })
        .catch(() => {
          setCopyState("error")
          captureLog("warn", "install command clipboard write failed", {
            source: "cli_tabs",
            package_manager: command.label,
          })
        })
        .finally(() => setTimeout(() => setCopyState("idle"), 2000))
    }
  }

  return (
    // text-[length:inherit] drops the text-sm that shadcn's Card and
    // TabsContent set, so the command keeps the page's type size.
    <Card className="not-content bg-code p-0 text-[length:inherit]">
      <CardContent className="p-0">
        <Tabs
          value={selectedTab}
          onValueChange={setSelectedTab}
          className="gap-0"
        >
          <div className="flex items-center border-b border-input px-3 py-1">
            <div className="mr-2 flex size-4 items-center justify-center bg-foreground/70">
              {/* No xmlns on these icons: Starlight's <Steps> rewrites it to
                  `:xmlns` in the server HTML, a hydration mismatch. Inline SVG
                  does not need it. */}
              <TerminalIcon className="size-3 text-code" xmlns={undefined} />
            </div>
            <TabsList className="font-mono">
              {commands.map((command, index) => (
                // .nt-pm-tab: shadcn's TabsTrigger class list, once in
                // global.css (Installation has 380 of these tabs).
                <TabsPrimitive.Tab
                  key={index}
                  data-slot="tabs-trigger"
                  value={command.label}
                  className="nt-pm-tab"
                >
                  {command.label}
                </TabsPrimitive.Tab>
              ))}
            </TabsList>
            <Tooltip open={copyState !== "idle"}>
              <TooltipTrigger
                render={
                  <Button
                    onClick={handleCopy}
                    variant="ghost"
                    className="ml-auto size-8 text-muted-foreground"
                  />
                }
              >
                {copyState === "idle" ? (
                  <ClipboardIcon xmlns={undefined} />
                ) : copyState === "copied" ? (
                  <CheckIcon xmlns={undefined} />
                ) : (
                  <XIcon className="text-destructive" xmlns={undefined} />
                )}
              </TooltipTrigger>
              <TooltipContent side="left">
                {copyState === "error" ? "Error!" : "Copied"}
              </TooltipContent>
            </Tooltip>
          </div>
          <div>
            {commands.map(command => (
              <TabsContent
                key={command.label}
                value={command.label}
                className="py-3.5 text-[length:inherit] text-muted-foreground"
              >
                {/* Long multi-item commands wrap at spaces instead of running off
                    the edge; copy still copies the one-line command. */}
                <pre className="[overflow-wrap:anywhere] whitespace-pre-wrap">
                  <code className="block px-4">
                    {command.code.split(" ").map((part, i) => (
                      // Each argument is one chunk, so lines break between
                      // items, never inside a name like @niko-table/data-table.
                      <span key={i}>
                        {i > 0 ? " " : null}
                        <span className="inline-block max-w-full">{part}</span>
                      </span>
                    ))}
                  </code>
                </pre>
              </TabsContent>
            ))}
          </div>
        </Tabs>
      </CardContent>
    </Card>
  )
}
