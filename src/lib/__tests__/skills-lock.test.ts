import { existsSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"

// `npx skills add` skips every skill named in the source repo's own lock file,
// so a lock here hides our skills from users.
it("has no skills-lock.json, so users can install every skill", () => {
  const lock = join(import.meta.dirname, "../../../skills-lock.json")
  expect(existsSync(lock)).toBe(false)
})
