/** jsdom has no layout or pointer capture; Reka UI's popups need both. */
import { cleanup } from "@testing-library/vue"
import { afterEach } from "vitest"
import "../../vitest.setup"

afterEach(cleanup)
