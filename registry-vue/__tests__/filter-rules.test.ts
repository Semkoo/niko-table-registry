/** The rules behind the filter menu, against a real table. */
import { computed, defineComponent, h, nextTick, ref, type Ref } from "vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import {
  setTableFilters,
  useFilterRules,
} from "@/components/niko-table/lib/use-filter-rules"
import {
  useKeyboardShortcuts,
  type KeyboardShortcut,
} from "@/components/niko-table/lib/use-keyboard-shortcuts"
import type {
  DataTableColumns,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"
import { captured, mountTemplate, type Person } from "./helpers"

const data: Person[] = [
  { id: "1", name: "Alice", age: 30 },
  { id: "2", name: "Bob", age: 25 },
  { id: "3", name: "Cara", age: 0 },
  { id: "4", name: "Eve", age: 41 },
]
const columns: DataTableColumns<Person> = [
  { accessorKey: "name", header: "Name", meta: { variant: "text" } },
  { accessorKey: "age", header: "Age", meta: { variant: "number" } },
]
type Rule = ExtendedColumnFilter<Person>
const rule = (
  id: "name" | "age",
  value: string | string[],
  extra: Partial<Rule> = {},
) =>
  ({
    id,
    value,
    variant: id === "name" ? "text" : "number",
    operator: id === "name" ? "ilike" : "eq",
    filterId: `${id}-${String(value)}`,
    joinOperator: "and",
    ...extra,
  }) as Rule

let rules: Ref<Rule[]>
const Menu = defineComponent({
  props: { filters: { type: Array, default: undefined } },
  emits: ["update:filters"],
  setup(props, { emit }) {
    const { table } = useDataTable<Person>()
    rules = useFilterRules(
      () => table,
      () => props.filters as Rule[] | undefined,
      value => emit("update:filters", value),
    )
    return () => null
  },
})
const Names = defineComponent({
  setup() {
    const { table } = useDataTable<Person>()
    const names = computed(() =>
      table.getRowModel().rows.map(row => row.original.name),
    )
    return () => h("output", names.value.join())
  },
})
const mount = (attrs = "", setup: Record<string, unknown> = {}, root = "") =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" ${root}>
       <Filterable /><Capture /><Menu ${attrs} /><Names />
     </DataTableRoot>`,
    () => ({ data, columns, ...setup }),
    { Menu, Names },
  )
const names = async () => {
  await nextTick()
  await nextTick()
  return screen.getByRole("status").textContent
}

describe("filter rules", () => {
  it("filter the table, but not before they have a value", async () => {
    mount()
    rules.value = [rule("name", "")]
    expect(await names()).toBe("Alice,Bob,Cara,Eve")
    rules.value = [rule("name", "a")]
    expect(await names()).toBe("Alice,Cara")
  })

  it("mix AND and OR, with AND first, and keep the search", async () => {
    mount()
    captured.table.setGlobalFilter("e")
    rules.value = [
      rule("name", "bob"),
      rule("name", "a", { joinOperator: "or" }),
      rule("age", "30"),
    ]
    expect(await names()).toBe("Alice")
    rules.value = []
    expect(await names()).toBe("Alice,Eve")
    expect(captured.table.atoms.globalFilter.get()).toBe("e")
  })

  it("follow a filter set elsewhere, and keep the unfinished ones", async () => {
    mount()
    rules.value = [rule("name", "")]
    captured.table.getColumn("age")!.setFilterValue([20, 35])
    expect(await names()).toBe("Alice,Bob")
    expect(rules.value.map(r => [r.id, r.operator, r.value])).toEqual([
      ["age", "between", ["20", "35"]],
      ["name", "ilike", ""],
    ])
    captured.table.resetColumnFilters(true)
    await names()
    expect(rules.value.map(r => r.id)).toEqual(["name"])
  })

  it("put a header pick into every OR group, and take it out again", async () => {
    mount()
    rules.value = [rule("name", "a"), rule("name", "b", { joinOperator: "or" })]
    captured.table.getColumn("age")!.setFilterValue([20, 35])
    expect(await names()).toBe("Alice,Bob")
    captured.table.getColumn("age")!.setFilterValue([0, 28])
    expect(await names()).toBe("Bob,Cara")
  })

  it("keep a filter that is no rule", async () => {
    mount()
    captured.table.setColumnFilters([{ id: "name", value: ["x", "y", "z"] }])
    await nextTick()
    rules.value = [rule("age", "30")]
    expect(captured.table.atoms.columnFilters.get()).toContainEqual({
      id: "name",
      value: ["x", "y", "z"],
    })
  })

  it("are a v-model, from the start and both ways", async () => {
    const filters = ref([rule("name", "bob")])
    mount(`v-model:filters="filters"`, { filters })
    expect(await names()).toBe("Bob")
    filters.value = [rule("name", "eve")]
    expect(await names()).toBe("Eve")
    setTableFilters(captured.table, [rule("age", "25")])
    expect(await names()).toBe("Bob")
    expect(filters.value.map(r => r.id)).toEqual(["age"])
  })

  it("start from the table's own filters", async () => {
    mount(
      "",
      {},
      `:initial-state="{ columnFilters: [{ id: 'age', value: [40, 50] }] }"`,
    )
    expect(await names()).toBe("Eve")
    expect(rules.value).toMatchObject([{ id: "age", operator: "between" }])
  })
})

describe("keyboard shortcuts", () => {
  const onF = vi.fn()
  const onShiftF = vi.fn()
  const isOpen = ref(false)
  const Keys = defineComponent({
    setup() {
      const list = (): KeyboardShortcut[] => [
        { key: "f", onTrigger: onF, condition: () => !isOpen.value },
        { key: "f", requireShift: true, onTrigger: onShiftF },
      ]
      useKeyboardShortcuts(list)
      return () => [
        h("input"),
        h("ul", { role: "menu" }, h("li", { tabindex: 0, role: "menuitem" })),
      ]
    },
  })
  afterEach(() => void vi.clearAllMocks())

  it("run on their exact keys, not while typing or in a menu, and stop on unmount", async () => {
    const user = userEvent.setup()
    const { unmount } = mountTemplate("<Keys />", undefined, { Keys })
    await user.keyboard("f")
    await user.keyboard("{Control>}f{/Control}")
    expect([onF.mock.calls.length, onShiftF.mock.calls.length]).toEqual([1, 0])
    await user.keyboard("{Shift>}F{/Shift}")
    expect(onShiftF).toHaveBeenCalledTimes(1)
    isOpen.value = true
    await user.keyboard("f")
    isOpen.value = false
    await user.click(screen.getByRole("textbox"))
    await user.keyboard("f")
    // A menu goes to the choice with this letter.
    screen.getByRole("menuitem").focus()
    await user.keyboard("f")
    unmount()
    await user.keyboard("f")
    expect(onF).toHaveBeenCalledTimes(1)
  })
})
