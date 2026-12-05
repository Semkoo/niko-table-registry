import { Toggle } from "@base-ui/react/toggle"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup } from "@/components/ui/toggle-group"
import {
  BASES,
  setBase,
  useBase,
  type Base,
} from "@/components/markdown/base-switch/bases"

// Closed dropdown on a phone: short names, so it fits beside Preview | Code at 320px.
const SHORT_LABELS: Record<Base, string> = {
  base: "Base UI",
  radix: "Radix",
  aria: "Aria",
  "ui-sdk": "UI SDK",
}

function ExperimentalMark({ long }: { long?: boolean }) {
  return (
    <>
      <span
        aria-hidden
        className="text-[0.625rem] text-muted-foreground uppercase"
      >
        {long ? "Experimental" : "Exp"}
      </span>
      <span className="sr-only">(experimental)</span>
    </>
  )
}

/**
 * Base UI | Radix UI | React Aria | UI SDK. Toggles from `sm` up, a compact
 * dropdown below it so the picker shares the row with Preview | Code on a
 * phone. One store, so every picker on the site moves together.
 */
export function BaseSwitch() {
  const base = useBase()
  return (
    <>
      {/* Wrappers carry the breakpoint: `.nt-switch` sets its own display. */}
      <div className="max-sm:hidden">
        <ToggleGroup
          aria-label="Component base"
          value={[base]}
          // Single choice: pressing the picked base again keeps it picked.
          onValueChange={value => {
            if (value[0]) setBase(value[0] as Base)
          }}
          spacing={0}
          className="nt-switch"
        >
          {BASES.map(({ value, label, experimental }) => (
            // .nt-switch-toggle: shadcn's ToggleGroupItem class list, once in
            // global.css (this switch repeats many times on a page).
            <Toggle
              key={value}
              value={value}
              data-slot="toggle-group-item"
              data-variant="default"
              data-size="default"
              data-spacing={0}
              className="nt-switch-toggle"
              title={
                experimental ? `${label} support is experimental` : undefined
              }
            >
              {label}
              {experimental ? <ExperimentalMark /> : null}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
      {/* Stretches to its row, so the trigger matches the tab group beside it. */}
      <div className="flex self-stretch sm:hidden">
        <Select
          items={SHORT_LABELS}
          value={base}
          onValueChange={value => {
            if (value) setBase(value as Base)
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label="Component base"
            className="nt-switch-select gap-1 pr-1.5 pl-2"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            align="end"
            alignItemWithTrigger={false}
            className="w-auto"
          >
            {BASES.map(({ value, label, experimental }) => (
              <SelectItem key={value} value={value} className="min-h-8">
                {label}
                {experimental ? <ExperimentalMark long /> : null}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  )
}
