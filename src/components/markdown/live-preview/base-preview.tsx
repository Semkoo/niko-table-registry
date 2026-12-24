import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ComponentType,
  type ReactNode,
} from "react"
import { Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  BASES,
  useBase,
  type Base,
} from "@/components/markdown/base-switch/bases"

export type Module = Record<string, unknown>
export type Loaders = Record<string, () => Promise<Module>>
/** The other bases' lazy module maps (`import.meta.glob` with `?base=<b>`). */
export type VariantModules = Record<Exclude<Base, "base">, Loaders>
/** A preview's files: Base UI's map, and the others' maps, loaded on first pick. */
export type PreviewModules = {
  base: Loaders
  others: () => Promise<VariantModules>
}

const LABELS = Object.fromEntries(BASES.map(b => [b.value, b.label])) as Record<
  Base,
  string
>
const label = (base: Base) => LABELS[base]

/** The default export, else the first exported component. */
function componentOf(module: Module): ComponentType {
  const named = Object.values(module).find(value => typeof value === "function")
  const found = module.default ?? named
  if (typeof found !== "function") throw new Error("No component exported")
  return found as ComponentType
}

// One React.lazy per Base UI file, and one loaded component and one failure
// per base and file, shared by every preview on the page. A failure lasts
// until the reader picks another base; picking this one again retries.
const baseLazies = new Map<string, ComponentType>()
const loaded = new Map<string, ComponentType>()
/** "load": the copy did not download. "crash": it threw while rendering. */
const failures = new Map<string, "load" | "crash">()

function baseComponent(loaders: Loaders, file: string) {
  let Lazy = baseLazies.get(file)
  if (!Lazy) {
    const load = loaders[file]
    if (!load) throw new Error(`No preview file ${file}`)
    Lazy = lazy(async () => ({ default: componentOf(await load()) }))
    baseLazies.set(file, Lazy)
  }
  return Lazy
}

/** Falls back to Base UI when a base's copy throws while rendering. */
class VariantBoundary extends Component<
  { fallback: ReactNode; onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * A live preview that runs the picked base. The first paint (and the server
 * render) is the Base UI file; picking another base loads that base's copy of
 * the same file (compiled by scripts/vite-base-variants.mjs), then swaps. The
 * Base UI copy stays in view meanwhile, under a skeleton once the load takes
 * longer than 300ms, so a reload does not flicker. If the copy fails
 * to load or throws while rendering, Base UI stays and one line says which
 * (`[data-preview-fallback]`); picking that base again retries.
 *
 * The running base is on the root (`data-preview-base`) and in the frame's
 * top bar (`[data-preview-base-label]` inside the closest
 * `[data-preview-frame]`, across an iframe too).
 */
export function BasePreview({
  modules,
  file,
}: {
  modules: PreviewModules
  file: string
}) {
  const picked = useBase()
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  const rootRef = useRef<HTMLDivElement>(null)
  const key = `${picked}:${file}`

  useEffect(() => {
    if (picked === "base") return
    let live = true
    if (!loaded.has(key))
      modules
        .others()
        .then(others => {
          const load = others[picked][file]
          if (!load) throw new Error(`No ${picked} copy of ${file}`)
          return load()
        })
        .then(
          module => loaded.set(key, componentOf(module)),
          error => {
            console.warn(`Couldn't load the ${label(picked)} preview`, error)
            if (live) failures.set(key, "load")
          },
        )
        .finally(() => live && rerender())
    return () => {
      live = false
      // Leaving this base: picking it again retries.
      failures.delete(key)
    }
  }, [key, modules, picked, file])

  const BaseUi = baseComponent(modules.base, file)
  const failure = picked === "base" ? undefined : failures.get(key)
  const Variant = picked === "base" ? undefined : loaded.get(key)
  const loading = picked !== "base" && !Variant && !failure
  const failed = failure !== undefined
  const running: Base = picked === "base" || failed ? "base" : picked

  // Name the running base in the frame's top bar (outside this island).
  useEffect(() => {
    const frame =
      rootRef.current?.closest("[data-preview-frame]") ??
      window.frameElement?.closest("[data-preview-frame]")
    for (const el of frame?.querySelectorAll("[data-preview-base-label]") ?? [])
      el.textContent = label(loading ? picked : running)
  }, [loading, picked, running])

  const note = (
    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
      <p data-preview-fallback>
        {failure === "crash"
          ? `The ${label(picked)} preview hit an error. Showing Base UI.`
          : `Couldn't load the ${label(picked)} preview. Showing Base UI.`}
      </p>
      {/* A page opened before a deploy asks for files that are gone since. */}
      {failure === "load" ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.location.reload()}
        >
          Reload
        </Button>
      ) : null}
    </div>
  )
  // The same element every render: React then leaves the server-rendered table
  // alone when a saved base starts loading before this island has hydrated.
  const baseUi = useMemo(
    () => (
      <Suspense
        fallback={
          <div className="flex min-h-96 items-center justify-center">
            <Loader2Icon className="size-10 animate-spin text-muted-foreground" />
          </div>
        }
      >
        {/* eslint-disable-next-line react-hooks/static-components -- one lazy per file, cached in baseComponent */}
        <BaseUi />
      </Suspense>
    ),
    [BaseUi],
  )

  let content: ReactNode = null
  if (loading || running === "base")
    content = (
      <div className="relative">
        <div inert={loading} aria-hidden={loading || undefined}>
          {baseUi}
        </div>
        {loading ? (
          <div className="absolute inset-0 animate-in bg-background delay-300 duration-150 fill-mode-backwards fade-in">
            <Skeleton
              role="status"
              aria-label={`Loading the ${label(picked)} preview`}
              className="size-full rounded-lg"
            />
          </div>
        ) : null}
        {failed ? note : null}
      </div>
    )
  else if (Variant)
    content = (
      <VariantBoundary
        key={key}
        onError={() => {
          failures.set(key, "crash")
          rerender()
        }}
        fallback={null}
      >
        {/* eslint-disable-next-line react-hooks/static-components -- one component per base and file, cached in loaded */}
        <Variant />
      </VariantBoundary>
    )

  return (
    <div
      ref={rootRef}
      data-preview-base={loading ? undefined : running}
      className="w-full min-w-0"
    >
      {content}
    </div>
  )
}
