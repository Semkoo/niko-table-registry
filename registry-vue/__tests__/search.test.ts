/**
 * The search box shows a letter before the table searches for it, and a letter
 * typed while an earlier search arrives is not lost.
 */
import { computed, defineComponent, h, nextTick, ref } from "vue"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, screen } from "@testing-library/vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
} from "@/components/niko-table/lib/constants"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { captured, columns, mountTemplate, type Person } from "./helpers"

const data: Person[] = ["Ada", "Abe", "Bob"].map((name, i) => ({
  id: name,
  name,
  age: 30 + i,
}))

const Rows = defineComponent({
  setup() {
    const { table } = useDataTable<Person>()
    const names = computed(() =>
      table.getRowModel().rows.map(row => row.original.name),
    )
    return () => h("output", { "data-testid": "rows" }, names.value.join())
  },
})

const mountBox = (attrs = "", setup: Record<string, unknown> = {}) =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableSearchFilter ${attrs} /><Capture /><Rows />
     </DataTableRoot>`,
    () => ({ data, columns, ...setup }),
    { DataTableSearchFilter, Rows },
  )

const box = () => screen.getByLabelText<HTMLInputElement>("Search table")
const rows = () => screen.getByTestId("rows").textContent
const type = (text: string) => fireEvent.update(box(), text)
const wait = async (ms: number) => {
  vi.advanceTimersByTime(ms)
  await nextTick()
  await nextTick()
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe("the search box", () => {
  it("shows the letter first, then searches", async () => {
    mountBox()
    await type("a")
    expect(box().value).toBe("a")
    expect(rows()).toBe("Ada,Abe,Bob")
    await wait(0)
    expect(rows()).toBe("Ada,Abe")
    expect(box().value).toBe("a")
  })

  it("searches once, debounceMs after the last letter", async () => {
    const onSearch = vi.fn()
    mountBox(`:debounce-ms="300" @update:model-value="onSearch"`, { onSearch })
    await type("a")
    await wait(200)
    await type("ab")
    await wait(299)
    expect(rows()).toBe("Ada,Abe,Bob")
    await wait(1)
    expect(rows()).toBe("Abe")
    expect(onSearch.mock.calls).toEqual([["ab"]])
  })

  it("keeps a letter typed while the last search arrives", async () => {
    mountBox(`:debounce-ms="300"`)
    await type("a")
    vi.advanceTimersByTime(300)
    fireEvent.update(box(), "ad")
    await wait(0)
    expect(box().value).toBe("ad")
    await wait(300)
    expect(rows()).toBe("Ada")
  })

  it("shows a search set elsewhere, and drops the one waiting", async () => {
    mountBox(`:debounce-ms="300"`)
    await type("a")
    captured.table.setGlobalFilter("bob")
    await wait(0)
    expect(box().value).toBe("bob")
    await wait(300)
    expect(rows()).toBe("Bob")
  })

  it("clears at once, whatever is waiting", async () => {
    mountBox(`:debounce-ms="300"`)
    await type("a")
    await wait(300)
    await type("ab")
    await fireEvent.click(screen.getByRole("button", { name: "Clear search" }))
    expect(rows()).toBe("Ada,Abe,Bob")
    expect(box().value).toBe("")
    await wait(300)
    expect(rows()).toBe("Ada,Abe,Bob")
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull()
  })

  it("does nothing after it is gone", async () => {
    const onSearch = vi.fn()
    const { unmount } = mountBox(`@update:model-value="onSearch"`, { onSearch })
    await type("a")
    unmount()
    await wait(0)
    expect(onSearch).not.toHaveBeenCalled()
  })

  it("keeps OR rules next to the search, and without it", async () => {
    mountBox()
    const rules = {
      joinOperator: "or",
      filters: ["Ada", "Bob"].map(value => ({
        id: "name",
        filterId: value,
        value,
        variant: FILTER_VARIANTS.TEXT,
        operator: FILTER_OPERATORS.ILIKE,
      })),
    }
    captured.table.setGlobalFilter(rules)
    await wait(0)
    expect(rows()).toBe("Ada,Bob")
    await type("bob")
    await wait(0)
    expect(rows()).toBe("Bob")
    await type("")
    await wait(0)
    expect(rows()).toBe("Ada,Bob")
  })

  it("says when results are loading", () => {
    mountBox("is-searching")
    expect(screen.getByText("Searching").getAttribute("role")).toBe("status")
  })
})

describe("a search that its owner holds", () => {
  const mountHeld = (late: number, take = (text: string) => text) => {
    const search = ref("")
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :global-filter="search" @update:global-filter="hold">
         <DataTableSearchFilter /><Rows />
       </DataTableRoot>`,
      () => ({
        data,
        columns,
        search,
        hold: (text: string) =>
          setTimeout(() => (search.value = take(text)), late),
      }),
      { DataTableSearchFilter, Rows },
    )
    return search
  }

  it("loses no letter when it comes back late", async () => {
    const search = mountHeld(80)
    let text = ""
    for (const letter of "ada") {
      // As people type: after what the box shows.
      expect(box().value).toBe(text)
      await type((text = box().value + letter))
      await wait(0)
      await wait(45)
    }
    await wait(200)
    expect(box().value).toBe("ada")
    expect(rows()).toBe("Ada")

    // Later its owner's word counts again.
    search.value = ""
    await wait(0)
    expect(box().value).toBe("")
  })

  it("shows the owner's text when that never takes the search", async () => {
    mountHeld(0, () => "")
    await type("ada")
    await wait(0)
    await wait(2000)
    expect(box().value).toBe("")
  })
})

describe("v-model", () => {
  it("starts from its owner, follows it, and tells it", async () => {
    const search = ref("bob")
    mountBox(`v-model="search"`, { search })
    await wait(0)
    expect(rows()).toBe("Bob")
    expect(box().value).toBe("bob")

    search.value = "abe"
    await wait(0)
    expect(rows()).toBe("Abe")
    expect(box().value).toBe("abe")

    await type("ada")
    await wait(0)
    expect(search.value).toBe("ada")

    // A reset button changes the table, not the box.
    captured.table.setGlobalFilter("")
    await wait(0)
    expect(search.value).toBe("")
    expect(box().value).toBe("")
  })

  it("drops a waiting search when its owner sets one", async () => {
    const search = ref("")
    mountBox(`v-model="search" :debounce-ms="300"`, { search })
    await type("a")
    search.value = "bob"
    await nextTick()
    await wait(300)
    expect(rows()).toBe("Bob")
    expect(search.value).toBe("bob")
  })
})
