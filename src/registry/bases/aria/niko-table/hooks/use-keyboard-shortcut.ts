/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */

"use no memo"

import { useEffect, useCallback, useLayoutEffect, useRef } from "react"

export interface UseKeyboardShortcutOptions {
  /**
   * The key to listen for (e.g., 'f', 's', 'Enter')
   */
  key: string

  /**
   * Function to call when the shortcut is triggered
   */
  onTrigger: () => void

  /**
   * Whether the shortcut is enabled
   * @default true
   */
  enabled?: boolean

  /**
   * Whether to require Shift key
   * @default false
   */
  requireShift?: boolean

  /**
   * Whether to require Ctrl/Cmd key
   * @default false
   */
  requireCtrl?: boolean

  /**
   * Whether to require Alt key
   * @default false
   */
  requireAlt?: boolean

  /**
   * Whether to prevent default browser behavior
   * @default true
   */
  preventDefault?: boolean

  /**
   * Whether to stop event propagation
   * @default false
   */
  stopPropagation?: boolean

  /**
   * Condition function to determine if shortcut should trigger
   * Useful for checking if modals are open, inputs are focused, etc.
   */
  condition?: () => boolean
}

/**
 * Hook for managing keyboard shortcuts with fine-grained control
 *
 * @example
 * ```tsx
 * // Simple shortcut
 * useKeyboardShortcut({
 *   key: 'f',
 *   onTrigger: () => setFilterOpen(true)
 * })
 *
 * // Toggle behavior with condition
 * useKeyboardShortcut({
 *   key: 's',
 *   onTrigger: () => setSortOpen(prev => !prev),
 *   condition: () => !isInputFocused
 * })
 *
 * // Shift + key combination
 * useKeyboardShortcut({
 *   key: 'f',
 *   requireShift: true,
 *   onTrigger: () => clearAllFilters()
 * })
 * ```
 */
/**
 * True for an element the user types into. Checked on the event target and on
 * the focused element: React Aria's Autocomplete (shadcn's Command) replays
 * the keys typed in its search box on the list, so those events target the
 * list while focus stays in the input.
 */
function isTextEntry(element: EventTarget | null) {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  )
}

export function useKeyboardShortcut({
  key,
  onTrigger,
  enabled = true,
  requireShift = false,
  requireCtrl = false,
  requireAlt = false,
  preventDefault = true,
  stopPropagation = false,
  condition,
}: UseKeyboardShortcutOptions) {
  // Mirror params into a ref so callers can pass inline `onTrigger` /
  // `condition` without the listener detaching every render.
  const paramsRef = useRef({
    key,
    onTrigger,
    enabled,
    requireShift,
    requireCtrl,
    requireAlt,
    preventDefault,
    stopPropagation,
    condition,
  })
  useLayoutEffect(() => {
    paramsRef.current = {
      key,
      onTrigger,
      enabled,
      requireShift,
      requireCtrl,
      requireAlt,
      preventDefault,
      stopPropagation,
      condition,
    }
  })

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    const p = paramsRef.current
    if (!p.enabled) return

    if (event.key.toLowerCase() !== p.key.toLowerCase()) return

    if (p.requireShift && !event.shiftKey) return
    if (p.requireCtrl && !(event.ctrlKey || event.metaKey)) return
    if (p.requireAlt && !event.altKey) return

    if (!p.requireShift && event.shiftKey) return
    if (!p.requireCtrl && (event.ctrlKey || event.metaKey)) return
    if (!p.requireAlt && event.altKey) return

    if (p.condition && !p.condition()) return

    if (isTextEntry(event.target) || isTextEntry(document.activeElement)) {
      return
    }

    if (p.preventDefault) event.preventDefault()
    if (p.stopPropagation) event.stopPropagation()
    p.onTrigger()
  }, [])

  useEffect(() => {
    // Attach unconditionally — handler short-circuits on `enabled === false`.
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])
}

/**
 * Hook for managing multiple keyboard shortcuts at once
 *
 * @example
 * ```tsx
 * useKeyboardShortcuts([
 *   { key: 'f', onTrigger: () => setFilterOpen(true) },
 *   { key: 's', onTrigger: () => setSortOpen(prev => !prev) },
 *   { key: 'f', requireShift: true, onTrigger: () => clearFilters() }
 * ])
 * ```
 */
export function useKeyboardShortcuts(shortcuts: UseKeyboardShortcutOptions[]) {
  // Mirror `shortcuts` into a ref so callers can pass inline array literals
  // without the window-level listener detaching on every render.
  const shortcutsRef = useRef(shortcuts)

  useLayoutEffect(() => {
    shortcutsRef.current = shortcuts
  })

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Check each shortcut
    for (const shortcut of shortcutsRef.current) {
      const {
        key,
        onTrigger,
        enabled = true,
        requireShift = false,
        requireCtrl = false,
        requireAlt = false,
        preventDefault = true,
        stopPropagation = false,
        condition,
      } = shortcut

      // Skip if disabled
      if (!enabled) continue

      // Skip if wrong key
      if (event.key.toLowerCase() !== key.toLowerCase()) continue

      // Skip if modifier requirements not met
      if (requireShift && !event.shiftKey) continue
      if (requireCtrl && !(event.ctrlKey || event.metaKey)) continue
      if (requireAlt && !event.altKey) continue

      // Skip if modifiers are present when not required
      if (!requireShift && event.shiftKey) continue
      if (!requireCtrl && (event.ctrlKey || event.metaKey)) continue
      if (!requireAlt && event.altKey) continue

      // Skip if custom condition fails
      if (condition && !condition()) continue

      // Skip if user is typing in an input field
      if (isTextEntry(event.target) || isTextEntry(document.activeElement)) {
        continue
      }

      // Prevent default behavior if requested
      if (preventDefault) {
        event.preventDefault()
      }

      // Stop propagation if requested
      if (stopPropagation) {
        event.stopPropagation()
      }

      // Trigger the callback and break (only one shortcut should trigger)
      onTrigger()
      break
    }
  }, [])

  useEffect(() => {
    // Attach unconditionally — the handler short-circuits per-shortcut on
    // `enabled === false`, so an idle listener is free.
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [handleKeyDown])
}
