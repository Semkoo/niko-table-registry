/**
 * People drop the feature groups they never use from `data-table-features.ts`,
 * and TanStack then has none of their methods or state. The shared parts of the
 * table must work without them.
 */
import { fireEvent, render, waitFor, within } from "@testing-library/svelte"
import { tableFeatures } from "@tanstack/svelte-table"
import { tick } from "svelte"
import { afterEach, expect, it, vi } from "vitest"
import * as registered from "#lib/components/niko-table/lib/data-table-features.js"
import Everything from "./fixtures/Everything.svelte"
import FilterMenus from "./fixtures/FilterMenus.svelte"
import SliderDate from "./fixtures/SliderDate.svelte"
import { captured, firstCells, people, rootApi, rowOf } from "./helpers"

const current = vi.hoisted(() => ({ features: undefined as unknown }))
vi.mock(
  "../../src/registry/svelte/niko-table/lib/data-table-features.ts",
  async load => {
    const all = await load<typeof registered>()
    return {
      ...all,
      get features() {
        return current.features ?? all.features
      },
    }
  },
)
afterEach(() => {
  current.features = undefined
})

const { coreFeatures, ...rest } = registered
const groups = Object.fromEntries(
  Object.entries(rest).filter(([name]) => /^[a-z]+Features$/.test(name)),
) as Record<string, object>
const SETS: [string, object[]][] = [
  ["core only", []],
  ...Object.keys(groups).map((name): [string, object[]] => [
    `no ${name}`,
    // Grouping brings expanding along.
    Object.entries(groups)
      .filter(
        ([other]) =>
          other !== name &&
          !(name === "expandingFeatures" && other === "groupingFeatures"),
      )
      .map(([, group]) => group),
  ]),
]

it("finds the groups", () => {
  expect(Object.keys(groups).sort()).toEqual([
    "expandingFeatures",
    "filteringFeatures",
    "groupingFeatures",
    "paginationFeatures",
    "selectionFeatures",
    "sortingFeatures",
  ])
})

it.each(
  SETS.flatMap(([name, used]): [string, object[], boolean][] => [
    [name, used, false],
    [`${name}, in a virtual body`, used, true],
  ]),
)("works with %s", async (_, used, isVirtual) => {
  current.features = tableFeatures(Object.assign({}, coreFeatures, ...used))
  const warn = vi.spyOn(console, "warn")
  const { container, rerender, getByText } = render(Everything, {
    data: people(2),
    isVirtual,
  })
  await tick()
  expect(firstCells(container)).toEqual(["Person 00", "Person 01"])
  expect(container.querySelectorAll("[role=separator]")).toHaveLength(2)

  rootApi.flashRows(["p1"])
  await tick()
  expect(rowOf(container, "p1").querySelector("[data-flash]")).toBeTruthy()

  await fireEvent.contextMenu(rowOf(container, "p1"))
  await waitFor(() => expect(getByText("Edit Person 01")).toBeTruthy())

  const { table } = captured
  if (table.atoms.expanded) {
    table.getRow("p1").toggleExpanded()
    await tick()
    expect(getByText("Details of p1")).toBeTruthy()
  }
  if (table.atoms.grouping) {
    table.setGrouping(["name"])
    await tick()
    const group = rowOf(container, "name:Person 00")
    expect(group.dataset.rowType).toBe("grouped")
    await fireEvent.click(within(group).getByRole("button"))
    expect(rowOf(container, "p0")).toBeTruthy()
  }

  await rerender({ isLoading: true, data: [] })
  await rerender({ isLoading: false })
  await waitFor(() => expect(getByText("Nothing yet")).toBeTruthy())
  expect(warn).not.toHaveBeenCalled()
})

it("takes the group away for real", () => {
  current.features = tableFeatures({ ...coreFeatures })
  render(Everything, { data: people(1) })
  expect(captured.table.atoms).not.toHaveProperty("rowSelection")
  expect(captured.table.atoms).not.toHaveProperty("sorting")
})

it('the slider and an "is between" rule work without faceting', async () => {
  const { columnFacetingFeature: _, ...filtering } =
    registered.filteringFeatures as Record<string, unknown>
  current.features = tableFeatures({ ...coreFeatures, ...filtering } as never)
  const slider = render(SliderDate, {
    data: [{ id: "a", price: 5 }],
    columns: [{ accessorKey: "price", meta: { label: "Price" } }],
    slider: {},
  })
  await fireEvent.click(slider.getByRole("button", { name: "Price" }))
  await waitFor(() =>
    expect(slider.getByLabelText("Price maximum value")).toHaveProperty(
      "value",
      "100",
    ),
  )
  slider.unmount()

  const rule = render(FilterMenus, {
    root: {
      data: [],
      columns: [
        { accessorKey: "age", meta: { label: "Age", variant: "number" } },
      ],
    },
    piece: "inline",
    filters: [
      {
        id: "age",
        value: ["5", ""],
        operator: "between",
        variant: "number",
        filterId: "x",
        joinOperator: "and",
      },
    ],
  })
  expect(rule.getByLabelText("Age maximum value")).toHaveProperty(
    "placeholder",
    "100",
  )
})
