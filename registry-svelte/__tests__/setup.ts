/** jsdom has no layout or pointer capture; Bits UI's popups need both. */
import { cleanup } from "@testing-library/svelte"
import { afterEach } from "vitest"
import "../../vitest.setup"

afterEach(cleanup)

// jsdom has no canvas either, and says so each time a header is measured.
HTMLCanvasElement.prototype.getContext = () => null

// Without a box, Bits UI takes the button of a menu for hidden, and the menu too.
Element.prototype.getClientRects = function () {
  return [this.getBoundingClientRect()] as unknown as DOMRectList
}
