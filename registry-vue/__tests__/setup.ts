/** jsdom has no layout or pointer capture; Reka UI's popups need both. */
import { cleanup } from "@testing-library/vue"
import { afterEach } from "vitest"
import "../../vitest.setup"

afterEach(cleanup)

// jsdom has no canvas either, and says so each time a header is measured.
HTMLCanvasElement.prototype.getContext = () => null
