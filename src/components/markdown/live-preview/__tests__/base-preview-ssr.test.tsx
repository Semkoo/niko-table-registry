/**
 * The server sends a preview inline, not behind its loading spinner. React
 * streams a Suspense boundary over ~12KB (or still loading) as the fallback
 * plus hidden content that a script swaps in later, up to 300ms per boundary,
 * so the home grid flashed a spinner over its own rows on reload.
 */
import { renderToReadableStream } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { BasePreview, type PreviewModules } from "../base-preview"

// Bigger than React's 12,800-byte progressive chunk, like a table preview.
function BigDemo() {
  return (
    <ul>
      {Array.from({ length: 400 }, (_, i) => (
        <li key={i}>{`Row ${i} of the Base UI demo`}</li>
      ))}
    </ul>
  )
}

describe("BasePreview on the server", () => {
  it("sends a large preview inline, with no spinner to swap out", async () => {
    const file = "big.tsx"
    const modules: PreviewModules = {
      base: { [file]: () => Promise.resolve({ default: BigDemo }) },
      others: () => Promise.reject(new Error("not on the server")),
    }
    // Read at once, as Astro does (no `allReady`).
    const stream = await renderToReadableStream(
      <BasePreview modules={modules} file={file} />,
    )
    const html = await new Response(stream).text()

    expect(html).toContain("Row 399 of the Base UI demo")
    expect(html).not.toContain("animate-spin")
    // No boundary streamed out of order (`<!--$?-->` + a reveal script).
    expect(html).not.toContain("<!--$?-->")
  })
})
