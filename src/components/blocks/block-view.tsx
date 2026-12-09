import type { BlockName } from "@/data/blocks"
import { BasePreview } from "@/components/markdown/live-preview/base-preview"
import {
  BLOCK_MODULES,
  blockFile,
} from "@/components/markdown/live-preview/preview-modules"

/** Renders one block by name, on the picked base. Used by the bare /view/<name>/ page. */
export function BlockView({ name }: { name: BlockName }) {
  return <BasePreview modules={BLOCK_MODULES} file={blockFile(name)} />
}
