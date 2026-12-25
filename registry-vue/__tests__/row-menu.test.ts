import { afterEach, describe, expect, it, vi } from "vitest"
import { fireEvent, waitFor } from "@testing-library/vue"
import { defineComponent, h, nextTick, ref } from "vue"
import DataTableGroupedRows from "@/components/niko-table/components/DataTableGroupedRows.vue"
import DataTableRowContextMenu from "@/components/niko-table/components/DataTableRowContextMenu.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { columns, mountTemplate, people, type Person } from "./helpers"

const onEdit = vi.fn()
afterEach(() => void onEdit.mockClear())

/** One menu, for the "…" button and the right-click. */
const PersonMenu = defineComponent({
  components: {
    RowMenuItem,
    RowMenuSeparator,
    RowMenuSub,
    RowMenuSubContent,
    RowMenuSubTrigger,
  },
  setup() {
    const person = useDataTableRow<Person>()
    return { person, onEdit }
  },
  template: `
    <RowMenuItem @select="onEdit(person.id)">Edit {{ person.name }}</RowMenuItem>
    <RowMenuSeparator />
    <RowMenuSub>
      <RowMenuSubTrigger>More</RowMenuSubTrigger>
      <RowMenuSubContent><RowMenuItem>Archive</RowMenuItem></RowMenuSubContent>
    </RowMenuSub>
    <RowMenuItem variant="destructive" disabled>Delete</RowMenuItem>`,
})

const components = {
  DataTableGroupedRows,
  DataTableRowContextMenuSlot,
  PersonMenu,
}
const mountMenu = (setup: Record<string, unknown> = {}, extra = "") =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
      <DataTable><DataTableHeader /><DataTableBody>
        ${extra}
        <DataTableRowContextMenuSlot v-if="has" :enabled-for="enabledFor"><PersonMenu /></DataTableRowContextMenuSlot>
      </DataTableBody></DataTable>
    </DataTableRoot>`,
    () => ({
      data: people(3),
      columns,
      has: true,
      enabledFor: undefined,
      ...setup,
    }),
    components,
  )

const menu = () => document.querySelector("[role=menu]")
const rowAt = (container: Element, index: number) =>
  container.querySelectorAll<HTMLElement>("tbody tr")[index]!
/** Whether the row took the right-click from the browser. */
async function rightClick(element: Element) {
  const isLeft = element.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 5,
      clientY: 6,
    }),
  )
  await new Promise(resolve => setTimeout(resolve))
  return !isLeft
}

describe("the right-click menu", () => {
  it("opens for the row under the pointer, which it marks", async () => {
    const { container } = mountMenu()
    await nextTick()
    expect(await rightClick(rowAt(container, 1).querySelector("td")!)).toBe(
      true,
    )
    await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 01"))
    expect(rowAt(container, 1).hasAttribute("data-context-menu-open")).toBe(
      true,
    )
    const item = document.querySelector("[role=menuitem]")!
    expect(item.getAttribute("data-slot")).toBe("context-menu-item")
    const last = [...document.querySelectorAll("[role=menuitem]")].at(-1)!
    expect(last.hasAttribute("data-disabled")).toBe(true)
    expect(last.getAttribute("data-variant")).toBe("destructive")

    await fireEvent.click(item)
    expect(onEdit).toHaveBeenCalledWith("p1")
    await waitFor(() => expect(menu()).toBeNull())
    expect(container.querySelector("[data-context-menu-open]")).toBeNull()

    await rightClick(rowAt(container, 2))
    await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 02"))
  })

  it("leaves the header, and rows it is not for, to the browser", async () => {
    const { container } = mountMenu({
      enabledFor: (person: Person) => person.id !== "p0",
    })
    await nextTick()
    expect(await rightClick(container.querySelector("th")!)).toBe(false)
    expect(await rightClick(rowAt(container, 0))).toBe(false)
    expect(menu()).toBeNull()
    expect(await rightClick(rowAt(container, 1))).toBe(true)
  })

  it("follows its row while open, and closes when the row goes", async () => {
    const data = ref(people(3))
    const { container } = mountMenu({ data })
    await nextTick()
    await rightClick(rowAt(container, 1))
    await waitFor(() => expect(menu()?.textContent).toContain("Person 01"))
    data.value = data.value.map(person => ({ ...person, name: "Renamed" }))
    await nextTick()
    expect(menu()?.textContent).toContain("Edit Renamed")
    data.value = data.value.filter(({ id }) => id !== "p1")
    await waitFor(() => expect(menu()).toBeNull())
  })

  it("comes and goes with its component", async () => {
    const has = ref(false)
    const { container } = mountMenu({ has })
    await nextTick()
    expect(await rightClick(rowAt(container, 0))).toBe(false)
    has.value = true
    await nextTick()
    await nextTick()
    expect(await rightClick(rowAt(container, 0))).toBe(true)
  })

  it("opens on a long press, but not on a scroll", async () => {
    vi.useFakeTimers()
    const { container } = mountMenu()
    await nextTick()
    const target = rowAt(container, 0)
    const press = (type: string) =>
      target.dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true }), {
          pointerType: "touch",
        }),
      )
    press("pointerdown")
    press("pointercancel")
    await vi.advanceTimersByTimeAsync(1000)
    expect(menu()).toBeNull()
    press("pointerdown")
    await vi.advanceTimersByTimeAsync(1000)
    expect(menu()?.textContent).toContain("Edit Person 00")
    vi.useRealTimers()
  })
})

it("draws the same menu in a dropdown", async () => {
  const withMenu: DataTableColumns<Person> = [
    ...columns,
    {
      id: "actions",
      cell: ({ row }) =>
        h(DropdownMenu, () => [
          h(DropdownMenuTrigger, () => "Actions"),
          h(DropdownMenuContent, () =>
            h(
              DataTableRowMenuScope,
              { row: row.original, surface: "dropdown" },
              () => h(PersonMenu),
            ),
          ),
        ]),
    },
  ]
  const { getAllByText } = mountMenu({ columns: withMenu })
  await fireEvent.keyDown(getAllByText("Actions")[2]!, { key: "Enter" })
  await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 02"))
  expect(
    document.querySelector("[role=menuitem]")!.getAttribute("data-slot"),
  ).toBe("dropdown-menu-item")
})

it("gives a card the same menu", async () => {
  const { getByText } = mountTemplate(
    `<DataTableRowContextMenu :row="person">
      <ContextMenuTrigger as-child><div>Card</div></ContextMenuTrigger>
      <ContextMenuContent><PersonMenu /></ContextMenuContent>
    </DataTableRowContextMenu>`,
    () => ({ person: people(1)[0] }),
    {
      DataTableRowContextMenu,
      ContextMenuTrigger,
      ContextMenuContent,
      PersonMenu,
    },
  )
  await rightClick(getByText("Card"))
  await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 00"))
})

it("says what is wrong outside a row menu", () => {
  expect(() => mountTemplate("<PersonMenu />", undefined, components)).toThrow(
    /inside a DataTableRowMenuScope/,
  )
  expect(() =>
    mountTemplate("<RowMenuItem />", undefined, { RowMenuItem }),
  ).toThrow(/Row menu pieces .* inside a DataTableRowMenuScope/)
})
