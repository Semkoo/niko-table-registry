/**
 * People drop the feature groups they never use from `data-table-features.ts`,
 * and TanStack then has none of their methods or state. The shared parts of the
 * table must work without them.
 */
import { afterEach, expect, it, vi } from "vitest"
import { tableFeatures } from "@tanstack/vue-table"
import { h, nextTick } from "vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import * as registered from "@/components/niko-table/lib/data-table-features"
import { firstCells, mountTemplate, people, type Person } from "./helpers"

const current = vi.hoisted(() => ({ features: undefined as unknown }))
vi.mock("@/components/niko-table/lib/data-table-features", async original => {
  const all = await original<typeof registered>()
  return {
    ...all,
    get features() {
      return current.features ?? all.features
    },
  }
})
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
  expect(Object.keys(groups).length).toBeGreaterThan(4)
})

it.each(SETS)("works with %s", async (_, used) => {
  current.features = tableFeatures(Object.assign({}, coreFeatures, ...used))
  const warn = vi.spyOn(console, "warn")
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" :initial-state="{ columnPinning: { start: ['name'], end: [] } }">
      <DataTableColumnResize />
      <DataTable><DataTableHeader /><DataTableBody @row-click="() => {}">
        <DataTableEmptyBody /><DataTableSkeleton /><DataTableRowContextMenuSlot />
      </DataTableBody></DataTable>
    </DataTableRoot>`,
    () => ({
      data: people(2),
      columns: [
        {
          accessorKey: "name",
          header: "Name",
          meta: { expandedContent: (person: Person) => h("p", person.name) },
        },
      ],
    }),
    {
      DataTableColumnResize,
      DataTableEmptyBody,
      DataTableRowContextMenuSlot,
      DataTableSkeleton,
    },
  )
  await nextTick()
  expect(firstCells(container)).toEqual(["Person 00", "Person 01"])
  expect(warn).not.toHaveBeenCalled()
})
