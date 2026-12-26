import {
  KeyboardSensor,
  PointerActivationConstraints,
  PointerSensor,
  Scroller,
  type DragDropManager,
  type DragEndEvent,
  type Draggable,
  type Droppable,
} from "@dnd-kit/dom"
import { flushSync } from "svelte"
import { showPlace } from "./dnd-list.js"

const { Delay, Distance } = PointerActivationConstraints
/**
 * A drag begins when the mouse has moved a bit. dnd-kit's own begins at once, and
 * so takes the click from every button in a header.
 */
const pointerSensor = PointerSensor.configure({
  activationConstraints: ({ pointerType }) => [
    pointerType === "touch"
      ? new Delay({ value: 250, tolerance: 5 })
      : new Distance({ value: 5 }),
  ],
  // There the mouse selects text.
  preventActivation: ({ target }) =>
    target instanceof Element &&
    !!target.closest("input, textarea, select, [contenteditable]"),
})

type Direction = "up" | "down" | "left" | "right"

/**
 * dnd-kit's sensors, but an arrow key moves the dragged row or column one place
 * in the list. dnd-kit's own way takes the neighbour it finds on screen, and
 * scrolls to it by itself: in a table that scrolls it goes sideways, puts rows
 * under the header, and skips keys that come fast.
 */
export function sensorsWithKeys({
  steps,
  onStep,
  getMargins,
}: {
  steps: Partial<Record<Direction, 1 | -1>>
  /** Move the thing with this id one place on, or back. */
  onStep: (id: string, by: 1 | -1) => void
  /** What covers the edges of the table's box, as `scroll-margin`. */
  getMargins: () => string
}) {
  class KeySensor extends KeyboardSensor {
    private frame = 0
    private isMoved = false
    private stopHolding = () => {}

    protected override handleStart(
      event: KeyboardEvent,
      source: Draggable,
      options: Parameters<KeyboardSensor["bind"]>[1],
    ) {
      // It scrolls to the element and takes its middle. The handle has the focus,
      // and so is in view: that does nothing, but for the page behind a menu,
      // where it gets the place wrong.
      const { id, element, handle = element } = source
      const from = element?.getBoundingClientRect()
      const { scrollX: left, scrollY: top } = window
      this.stopHolding = holdScroll(element)
      super.handleStart(event, { id, element: handle } as Draggable, options)
      if (window.scrollX !== left || window.scrollY !== top)
        window.scrollTo({ left, top, behavior: "instant" })
      if (!from || this.manager.dragOperation.status.idle)
        return this.stopHolding()
      // The order comes from the keys, not from what the element is over.
      this.manager.collisionObserver.disable()
      this.isMoved = false
      this.follow(from)
    }

    protected override handleMove(direction: Direction, event: KeyboardEvent) {
      event.preventDefault()
      // A menu around a list would go to another option, and scroll to it.
      event.stopPropagation()
      const { source } = this.manager.dragOperation
      const by = steps[direction]
      if (!source || !by) return
      onStep(String(source.id), by)
      this.isMoved = true
    }

    protected override cleanup() {
      // A server has none, and it cleans up too.
      if (this.frame) cancelAnimationFrame(this.frame)
      this.manager.collisionObserver.enable()
      this.stopHolding()
      super.cleanup()
    }

    /** Brings the new place into view, and says it. */
    private show(place: HTMLElement) {
      const { dragOperation, monitor } = this.manager
      place.style.scrollMargin = getMargins()
      showPlace(place)
      // The browser takes the focus off an element that moves in the page.
      const { handle } = dragOperation.source ?? {}
      if (handle instanceof HTMLElement) handle.focus({ preventScroll: true })
      monitor.dispatch("dragover", {
        operation: dragOperation.snapshot(),
        cancelable: false,
        defaultPrevented: false,
        preventDefault() {},
      })
    }

    /** Keeps the dragged element over its place, also while things scroll. */
    private follow(from: DOMRect) {
      const { dragOperation, actions } = this.manager
      let last = ""
      const step = () => {
        this.frame = requestAnimationFrame(step)
        const place = placeholderOf(dragOperation.source)
        if (!place || !dragOperation.status.dragging) return
        // Where it is, not where it slides from: people would see it go twice.
        place.getAnimations().forEach(animation => animation.finish())
        if (this.isMoved) this.show(place)
        this.isMoved = false
        const { x, y } = place.getBoundingClientRect()
        if (`${x} ${y}` === last) return
        last = `${x} ${y}`
        const { initial } = dragOperation.position
        actions.move({
          to: { x: initial.x + x - from.x, y: initial.y + y - from.y },
        })
      }
      step()
    }
  }
  return [pointerSensor, KeySensor]
}

/**
 * Browsers scroll to keep what people look at in its place ("scroll anchoring").
 * WebKit takes a row that slides for that, and the page slides along. Gives what
 * turns it on again.
 */
function holdScroll(element: Element | undefined) {
  const undo: (() => void)[] = []
  for (let at = element?.parentElement; at; at = at.parentElement) {
    const { style } = at
    const { overflowAnchor } = style
    style.overflowAnchor = "none"
    undo.push(() => (style.overflowAnchor = overflowAnchor))
  }
  return () => undo.splice(0).forEach(back => back())
}

/**
 * For Escape in the middle of a drag: it puts the row or column back, and must
 * not close a dialog around the table.
 */
export function cancelDrag(event: KeyboardEvent, manager: DragDropManager) {
  if (event.key !== "Escape" || manager.dragOperation.status.idle) return
  event.stopPropagation()
  void manager.actions.stop({ event, canceled: true })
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
export function lookAgain(
  manager: DragDropManager,
  box: HTMLElement | null | undefined,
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
export function letGo(
  manager: DragDropManager,
  box: HTMLElement | null | undefined,
) {
  if (!box || !isByPointer(manager)) return
  const scroller = manager.registry.plugins.get(Scroller)
  // By nothing: it forgets the step that is due. And then no new one.
  scroller?.scroll({ by: { x: 0, y: 0 } })
  scroller?.disable()
  requestAnimationFrame(() => scroller?.enable())
  for (let i = 0; i < 5 && look(manager, box); i++) flushSync()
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

/**
 * After a drag by mouse or touch: back to the handle, for the browser takes the
 * focus off an element that moves in the page. After one by keyboard dnd-kit
 * does it.
 */
export function focusHandle({ operation: { source } }: DragEndEvent) {
  // The page, or what a dialog around the table gave it to.
  const atDrop = document.activeElement
  const step = () => {
    // It slides to its place first, and then moves in the page once more.
    if (source?.status === "dropping") return requestAnimationFrame(step)
    if (
      source?.handle instanceof HTMLElement &&
      [atDrop, document.body].includes(document.activeElement)
    )
      source.handle.focus({ preventScroll: true })
  }
  // After the drop has begun.
  requestAnimationFrame(() => requestAnimationFrame(step))
}

/** What dnd-kit puts in the place of the dragged element, right after it. */
const placeholderOf = (source: DragDropManager["dragOperation"]["source"]) =>
  (
    source?.element?.getRootNode() as ParentNode | undefined
  )?.querySelector<HTMLElement>("[data-dnd-placeholder]")
