import { Suspense } from "react"
import { Loader2Icon } from "lucide-react"
import type { BlockName } from "@/data/blocks"
import { BasePreview } from "@/components/markdown/live-preview/base-preview"
import {
  BLOCK_MODULES,
  blockFile,
} from "@/components/markdown/live-preview/preview-modules"

/** Renders one block by name, on the picked base. Used by the bare /view/<name>/ page. */
export function BlockView({ name }: { name: BlockName }) {
  // Client only (no server HTML to keep), so a spinner while the file loads.
  return (
    <Suspense
      fallback={
        <div className="flex min-h-96 items-center justify-center">
          <Loader2Icon className="size-10 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <BasePreview modules={BLOCK_MODULES} file={blockFile(name)} />
    </Suspense>
  )
}
