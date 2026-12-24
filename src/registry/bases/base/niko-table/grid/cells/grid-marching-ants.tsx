"use client"
"use no memo"

/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */
import * as React from "react"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/**
 * The "marching ants" copy outline for the copied cell — a self-contained,
 * animated SVG overlay (no global CSS / keyframes). Pinned to a `relative`
 * parent and non-interactive so it never blocks clicks on the cell beneath.
 * Under `prefers-reduced-motion` the outline stays still: CSS (and Tailwind's
 * `motion-reduce:`) cannot stop an SVG `<animate>`, so it is left out.
 */
export function GridMarchingAnts() {
  const reduceMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  )
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[6] size-full overflow-visible text-primary"
    >
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      >
        {reduceMotion ? null : (
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="-8"
            dur="0.5s"
            repeatCount="indefinite"
          />
        )}
      </rect>
    </svg>
  )
}
