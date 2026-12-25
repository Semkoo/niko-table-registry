/** What the pieces of a list with rows to drag share. */
import { Accessibility, type DragDropManagerInput } from "@dnd-kit/dom"
import { isSortable } from "@dnd-kit/dom/sortable"
import type { Attachment } from "svelte/attachments"

/** A row gives its handle this, to put on the button. */
export const dndHandleKey = Symbol("niko-table-dnd-handle")
export type DndHandle = Attachment<HTMLElement>

type Plugins = DragDropManagerInput["plugins"]
type Source = Parameters<typeof isSortable>[0]
type DragEvent = { operation: { source: Source }; canceled?: boolean }
const place = ({ operation: { source } }: DragEvent) =>
  isSortable(source) ? source.index + 1 : 0

/** Says places ("position 2"), where dnd-kit reads out the rows' ids. */
export const dndListPlugins: Plugins = defaults =>
  defaults.map(plugin =>
    plugin === Accessibility
      ? Accessibility.configure({
          announcements: {
            dragstart: (event: DragEvent) =>
              `Picked up the item at position ${place(event)}.`,
            dragover: (event: DragEvent) =>
              `Moved to position ${place(event)}.`,
            dragend: (event: DragEvent) =>
              event.canceled
                ? "Move cancelled."
                : `Dropped at position ${place(event)}.`,
          },
        })
      : plugin,
  )
