import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
    <Tabs
      value={base}
      onValueChange={value => setBase(value as Base)}
      className="max-w-full min-w-0 gap-0"
    >
      <TabsList
        aria-label="Component base"
        className="nt-switch nt-switch-scroll"
      >
        {BASES.map(({ value, label, experimental }) => (
          <TabsTrigger
            key={value}
            value={value}
            title={
              experimental ? `${label} support is experimental` : undefined
            }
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
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
