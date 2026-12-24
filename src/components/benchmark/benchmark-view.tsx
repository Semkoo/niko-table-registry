import { VIEWS, type View } from "@/components/benchmark/steps"
import { BasePreview } from "@/components/markdown/live-preview/base-preview"
import {
  EXAMPLE_MODULES,
  exampleFile,
} from "@/components/markdown/live-preview/preview-modules"

/** The benchmark's table or grid, on the picked base. */
export function BenchmarkView({ view }: { view: View }) {
  return (
    <BasePreview
      modules={EXAMPLE_MODULES}
      file={exampleFile(VIEWS[view].demo)}
    />
  )
}
