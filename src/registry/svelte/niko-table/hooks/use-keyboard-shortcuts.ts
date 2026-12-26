import { onMount } from "svelte"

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
 * Page-wide keys, for as long as this component is there. Only the first match
 * runs, and never while someone types or is in a menu, a list or a select.
 */
export function useKeyboardShortcuts(shortcuts: () => KeyboardShortcut[]) {
  function handleKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || isTyping(event.target)) return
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
  }
  onMount(() => {
    window.addEventListener("keydown", handleKeydown)
    return () => window.removeEventListener("keydown", handleKeydown)
  })
}
