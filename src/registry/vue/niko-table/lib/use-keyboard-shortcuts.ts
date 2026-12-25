import { onActivated, onDeactivated } from "vue"
import { useEventListener } from "@vueuse/core"

export interface KeyboardShortcut {
  /** Such as `"f"` or `"Enter"`. */
  key: string
  onTrigger: () => void
  requireShift?: boolean
  /** Ctrl, or Cmd on a Mac. */
  requireCtrl?: boolean
  requireAlt?: boolean
  /** Only when this holds, such as while no dialog is open. */
  condition?: () => boolean
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.matches("input, textarea, select, [contenteditable=true]") ||
    // Here a letter goes to the choice that starts with it.
    target.closest(
      "[role=menu], [role=listbox], [data-slot=select-trigger]",
    ) !== null)

/**
 * Page-wide keys. Only the first match runs, and never while someone types or is
 * in a menu.
 */
export function useKeyboardShortcuts(shortcuts: () => KeyboardShortcut[]) {
  // `<KeepAlive>` keeps a page that is out of view, and its listeners.
  let isInView = true
  onActivated(() => (isInView = true))
  onDeactivated(() => (isInView = false))

  useEventListener("keydown", event => {
    if (!isInView || event.defaultPrevented || isTyping(event.target)) return
    const match = shortcuts().find(
      shortcut =>
        event.key.toLowerCase() === shortcut.key.toLowerCase() &&
        event.shiftKey === !!shortcut.requireShift &&
        (event.ctrlKey || event.metaKey) === !!shortcut.requireCtrl &&
        event.altKey === !!shortcut.requireAlt &&
        (shortcut.condition?.() ?? true),
    )
    if (!match) return
    event.preventDefault()
    match.onTrigger()
  })
}
