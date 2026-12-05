import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  BASES,
  setBase,
  useBase,
  type Base,
} from "@/components/markdown/base-switch/bases"

/** Base UI | Radix UI | React Aria | UI SDK. Every switch on the site moves together. */
export function BaseSwitch() {
  const base = useBase()
  return (
    <ToggleGroup
      aria-label="Component base"
      value={[base]}
      // Single choice: pressing the picked base again keeps it picked.
      onValueChange={value => {
        if (value[0]) setBase(value[0] as Base)
      }}
      spacing={0}
      className="nt-switch nt-switch-scroll"
    >
      {BASES.map(({ value, label, experimental }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          title={experimental ? `${label} support is experimental` : undefined}
        >
          {label}
          {experimental ? (
            <>
              <span
                aria-hidden
                className="text-[0.625rem] text-muted-foreground uppercase"
              >
                Exp
              </span>
              <span className="sr-only">(experimental)</span>
            </>
          ) : null}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
