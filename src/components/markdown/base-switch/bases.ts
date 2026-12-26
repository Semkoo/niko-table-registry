import { useSyncExternalStore } from "react"
import { captureEvent } from "@/lib/analytics"

/**
 * The base a reader picked in the docs (Base UI, Radix UI, React Aria, UI SDK).
 * One store for the whole site: every switch reads and writes it, and
 * `<html data-base>` mirrors it so static HTML can show the matching variant
 * with CSS (`[data-base-only]` in global.css). The head sets the attribute
 * before first paint (overrides/head.astro), so a saved pick never flashes.
 */
export const BASES = [
  {
    value: "base",
    label: "Base UI",
    styles: ["base-nova"],
    urlStyle: "",
    experimental: false,
  },
  {
    value: "radix",
    label: "Radix UI",
    styles: ["radix-nova", "new-york"],
    urlStyle: "new-york",
    experimental: false,
  },
  {
    value: "aria",
    label: "React Aria",
    styles: ["aria-nova"],
    urlStyle: "aria-nova",
    experimental: false,
  },
  {
    value: "ui-sdk",
    label: "UI SDK",
    styles: ["ui-sdk-nova"],
    urlStyle: "ui-sdk-nova",
    experimental: true,
  },
] as const

export type Base = (typeof BASES)[number]["value"]

export const DEFAULT_BASE: Base = "base"
export const BASE_STORAGE_KEY = "niko-table:base"
const CHANGE_EVENT = "niko-table:base-change"

function isBase(value: unknown): value is Base {
  return BASES.some(base => base.value === value)
}

function readBase(): Base {
  try {
    const saved = localStorage.getItem(BASE_STORAGE_KEY)
    return isBase(saved) ? saved : DEFAULT_BASE
  } catch {
    return DEFAULT_BASE
  }
}

export function setBase(base: Base) {
  try {
    localStorage.setItem(BASE_STORAGE_KEY, base)
  } catch {
    // Private mode: the pick still applies to this page.
  }
  document.documentElement.dataset.base = base
  window.dispatchEvent(new Event(CHANGE_EVENT))
  captureEvent("component_base_selected", { base })
}

function subscribe(onChange: () => void) {
  // `storage` fires in other tabs; mirror their pick onto this page too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== BASE_STORAGE_KEY) return
    document.documentElement.dataset.base = readBase()
    onChange()
  }
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}

/** The picked base. Server render and hydration use Base UI. */
export function useBase(): Base {
  return useSyncExternalStore(subscribe, readBase, () => DEFAULT_BASE)
}

/** The registry URL of an item for one base: Base UI is `/r/<name>.json`, others `/r/<style>/<name>.json`. */
export function installUrl(base: Base, name: string) {
  const urlStyle = BASES.find(b => b.value === base)?.urlStyle
  return `https://niko-table.com/r/${urlStyle ? `${urlStyle}/` : ""}${name}.json`
}

/**
 * `shadcn@latest add "<url>" …` for each base, for items installed by URL.
 * `runner` goes in front (`npx` for a bare command line).
 */
export function urlInstallCommands(
  names: string[],
  runner?: string,
): Record<Base, string> {
  return Object.fromEntries(
    BASES.map(({ value }) => [
      value,
      `${runner ? `${runner} ` : ""}shadcn@latest add ${names.map(name => `"${installUrl(value, name)}"`).join(" ")}`,
    ]),
  ) as Record<Base, string>
}

/** The highlighted source of one niko-table file for one base (pages/manual-install). */
export function manualInstallUrl(
  base: Base | "vue" | "svelte",
  fileId: string,
) {
  return `/manual-install/${base}/${fileId.split("/").map(encodeURIComponent).join("/")}.json`
}
