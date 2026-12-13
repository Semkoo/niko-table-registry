import { expect, it } from "vitest"
import { answerEvent } from "../answer-event"

it("sends what went wrong, never what the reader typed", () => {
  const event = answerEvent(
    "answered",
    {
      skill: "niko-table-setup",
      sources: [
        { title: "Core", heading: "", url: "/niko-table/overview/core" },
      ],
    },
    ["@niko-table/core", "DataTableAcmePayroll"],
    ["I have a DataTableAcmePayroll secret", "does niko-table support it"],
  )
  expect(event).toMatchObject({
    outcome: "answered",
    turn: 2,
    sources: ["/niko-table/overview/core"],
    suggestion: undefined,
    invented_count: 2,
    invented: ["@niko-table/core"],
  })
  expect(JSON.stringify(event)).not.toMatch(/acme|secret|support it/i)
})

it("names the suggestion the reader tapped: that text is ours", () => {
  expect(
    answerEvent("answered", {}, [], ["Add search to the table"]).suggestion,
  ).toBe("Add search to the table")
})
