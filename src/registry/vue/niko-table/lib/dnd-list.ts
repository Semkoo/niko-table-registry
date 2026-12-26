/** What the pieces of a list with rows to drag share. */
import {
  onUnmounted,
  type ComponentPublicInstance,
  type InjectionKey,
} from "vue"
import { useEventListener } from "@vueuse/core"
import {
  Accessibility,
  DragDropManager,
  KeyboardSensor,
  PointerActivationConstraints,
  PointerSensor,
  Scroller,
  type DragDropManagerInput,
  type Droppable,
} from "@dnd-kit/dom"
import { isSortable } from "@dnd-kit/dom/sortable"

/** A row's handle hands its button to the row with this. */
export const dndHandleKey: InjectionKey<
  (handle: Element | ComponentPublicInstance | null) => void
> = Symbol("niko-table-dnd-handle")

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

const { Delay, Distance } = PointerActivationConstraints
/**
 * A drag begins when the mouse has moved a bit. dnd-kit's own begins at once, and
 * so takes the click from every button in a header.
 */
const sensors: DragDropManagerInput["sensors"] = [
  PointerSensor.configure({
    activationConstraints: ({ pointerType }) => [
      pointerType === "touch"
        ? new Delay({ value: 250, tolerance: 5 })
        : new Distance({ value: 5 }),
    ],
    // There the mouse selects text.
    preventActivation: ({ target }) =>
      target instanceof Element &&
      !!target.closest("input, textarea, select, [contenteditable]"),
  }),
  KeyboardSensor,
]

/**
 * dnd-kit's manager for the rows or columns of a table that scrolls in `box`:
 * a drop is at the place people see.
 */
export function useTableDndManager(box: () => HTMLElement | null) {
  const manager = new DragDropManager({ plugins: dndListPlugins, sensors })
  onUnmounted(() => manager.destroy())
  useEventListener("scroll", () => lookAgain(manager, box()), {
    capture: true,
    passive: true,
  })
  useEventListener("pointerup", () => letGo(manager, box()), { capture: true })
  return { manager, sensors }
}

/** A drag by mouse or touch, and not by key. */
const isByPointer = ({ dragOperation }: DragDropManager) =>
  dragOperation.status.dragging &&
  !(dragOperation.activatorEvent instanceof KeyboardEvent)

/** Has the dragged one take the place it is over now. Gives whether it did. */
function look(manager: DragDropManager, box: HTMLElement) {
  const { actions, collisionObserver, registry } = manager
  const view = box.getBoundingClientRect()
  // As dnd-kit has it: what is out of view has no shape.
  for (const droppable of registry.droppables as Iterable<Droppable>)
    if (isInView(droppable.element, view)) droppable.refreshShape()
    else if (droppable.shape) droppable.shape = undefined
  const [over] = collisionObserver.computeCollisions()
  if (!over) return false
  // Off it first: dnd-kit does not say the same one twice.
  void actions.setDropTarget(null)
  void actions.setDropTarget(over.id)
  return true
}

/** How many more looks each has coming, all in one frame at a time. */
const looks = new WeakMap<DragDropManager, number>()

/**
 * For a scroll in the middle of a drag by mouse or touch: other rows or columns
 * are under the dragged one now. dnd-kit looks once, before it knows where they
 * are, and then not until the pointer moves.
 */
function lookAgain(
  manager: DragDropManager,
  box: HTMLElement | null,
  times = 5,
) {
  if (!box || !isByPointer(manager)) return
  const isWaiting = looks.has(manager)
  looks.set(manager, times)
  if (isWaiting) return
  // Later in this frame, when a virtual table has drawn its rows.
  requestAnimationFrame(() => {
    const left = (looks.get(manager) ?? 1) - 1
    looks.delete(manager)
    // The order is another after a look, and so may be what it is over.
    if (isByPointer(manager) && look(manager, box) && left)
      lookAgain(manager, box, left)
  })
}

/**
 * For the moment the pointer lets go, before dnd-kit hears of it: the drop is at
 * what people see then. A look may still be due, and dnd-kit would scroll on for
 * one or two steps.
 */
function letGo(manager: DragDropManager, box: HTMLElement | null) {
  if (!box || !isByPointer(manager)) return
  const scroller = manager.registry.plugins.get(Scroller)
  // By nothing: it forgets the step that is due. And then no new one.
  scroller?.scroll({ by: { x: 0, y: 0 } })
  scroller?.disable()
  requestAnimationFrame(() => scroller?.enable())
  look(manager, box)
}

function isInView(element: Element | undefined, view: DOMRect) {
  if (!element) return false
  const { top, bottom, left, right } = element.getBoundingClientRect()
  return (
    bottom > Math.max(view.top, 0) &&
    top < Math.min(view.bottom, innerHeight) &&
    right > Math.max(view.left, 0) &&
    left < Math.min(view.right, innerWidth)
  )
}
