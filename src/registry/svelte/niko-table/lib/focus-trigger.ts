/**
 * For `onmousedown` of a button that opens a list. Safari does not focus a
 * clicked button: the list then gets no keys, or hands the focus back to
 * whatever is around the button.
 */
export function focusTrigger(
  event: MouseEvent & { currentTarget: EventTarget | null },
) {
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).focus()
}
