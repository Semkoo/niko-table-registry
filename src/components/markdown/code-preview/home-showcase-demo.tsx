import { useEffect, useRef, useState } from "react"
import { CodePreviewDemo, type Demo } from "./_code-preview-internal"

/**
 * A home page demo that starts fresh each time its tab is shown: it remounts
 * when its tab panel is hidden, so Table and Grid never keep filters, sorting
 * or a big stress-test data set from an earlier visit.
 */
export function HomeShowcaseDemo({ demo }: { demo: Demo }) {
  const ref = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState(0)

  useEffect(() => {
    const panel = ref.current?.closest<HTMLElement>("[role=tabpanel]")
    if (!panel) return
    const observer = new MutationObserver(() => {
      if (panel.hidden) setRun(n => n + 1)
    })
    observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] })
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref}>
      <CodePreviewDemo key={run} demo={demo} />
    </div>
  )
}
