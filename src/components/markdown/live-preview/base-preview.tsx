import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useReducer,
  useRef,
  type ComponentType,
  type ReactNode,
} from "react"
import { Loader2Icon } from "lucide-react"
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

// One React.lazy per Base UI file, and one loaded component (or failure) per
// base and file, shared by every preview on the page.
const baseLazies = new Map<string, ComponentType>()
const loaded = new Map<string, ComponentType | "failed">()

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
 * the same file (compiled by scripts/vite-base-variants.mjs), shows a
 * skeleton the size of the preview meanwhile, then swaps. If the copy fails
 * to load or render, Base UI stays and one line says so.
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
    if (picked === "base" || loaded.has(key)) return
    let live = true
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
          loaded.set(key, "failed")
        },
      )
      .finally(() => live && rerender())
    return () => {
      live = false
    }
  }, [key, modules, picked, file])

  const BaseUi = baseComponent(modules.base, file)
  const entry = picked === "base" ? undefined : loaded.get(key)
  const loading = picked !== "base" && entry === undefined
  const failed = entry === "failed"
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
    <p className="mt-3 text-sm text-muted-foreground">
      Couldn&apos;t load the {label(picked)} preview. Showing Base UI.
    </p>
  )
  const baseUi = (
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
  )

  let content: ReactNode
  if (loading)
    // The Base UI copy, hidden, keeps the preview's size under the skeleton.
    content = (
      <div className="relative">
        <div inert aria-hidden className="invisible">
          {baseUi}
        </div>
        <Skeleton
          role="status"
          aria-label={`Loading the ${label(picked)} preview`}
          className="absolute inset-0 rounded-lg"
        />
      </div>
    )
  else if (failed || picked === "base")
    content = (
      <>
        {baseUi}
        {failed ? note : null}
      </>
    )
  else {
    const Variant = entry as ComponentType
    content = (
      <VariantBoundary
        key={key}
        onError={() => {
          loaded.set(key, "failed")
          rerender()
        }}
        fallback={null}
      >
        <Variant />
      </VariantBoundary>
    )
  }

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
