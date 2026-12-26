import {
  CollisionPriority,
  CollisionType,
  type CollisionDetector,
} from "@dnd-kit/abstract"
import type { Draggable, Droppable } from "@dnd-kit/dom"
import { isSortable } from "@dnd-kit/dom/sortable"

/**
 * A row or column takes a place once its front edge is past the middle of the
 * one there. With dnd-kit's own rule, a narrow column over a wide one would jump
 * back and forth: after the swap, the pointer is still over the wide one.
 */
export const pastTheMiddle =
  (axis: "x" | "y"): CollisionDetector =>
  ({ dragOperation: { shape, source }, droppable }) => {
    const [dragged, other] = [
      source as unknown as Draggable | null,
      droppable as unknown as Droppable,
    ]
    if (!shape || !droppable.shape) return null
    if (!isSortable(dragged) || !isSortable(other)) return null
    // By place and not by pixels: the place it left may be out of view.
    const distance = other.index - dragged.index
    if (!distance) return null
    const middle = droppable.shape.center[axis]
    const { left, right, top, bottom } = shape.current.boundingRectangle
    const [start, end] = axis === "x" ? [left, right] : [top, bottom]
    if (distance > 0 ? end <= middle : start >= middle) return null
    return {
      id: droppable.id,
      type: CollisionType.Collision,
      priority: CollisionPriority.Normal,
      // The furthest one it is past.
      value: Math.abs(distance),
    }
  }
