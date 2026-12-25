/** The panel beside a table. */
import { nextTick, ref } from "vue"
import { expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableAside from "@/components/niko-table/components/DataTableAside.vue"
import DataTableAsideClose from "@/components/niko-table/components/DataTableAsideClose.vue"
import DataTableAsideContent from "@/components/niko-table/components/DataTableAsideContent.vue"
import DataTableAsideDescription from "@/components/niko-table/components/DataTableAsideDescription.vue"
import DataTableAsideHeader from "@/components/niko-table/components/DataTableAsideHeader.vue"
import DataTableAsideTitle from "@/components/niko-table/components/DataTableAsideTitle.vue"
import DataTableAsideTrigger from "@/components/niko-table/components/DataTableAsideTrigger.vue"
import { Button } from "@/components/ui/button"
import { mountTemplate } from "./helpers"

const pieces = {
  Button,
  DataTableAside,
  DataTableAsideClose,
  DataTableAsideContent,
  DataTableAsideDescription,
  DataTableAsideHeader,
  DataTableAsideTitle,
  DataTableAsideTrigger,
}
const PANEL = `
  <DataTableAsideContent width="w-80" class="p-4" sticky aria-label="Details">
    <DataTableAsideHeader>
      <DataTableAsideTitle>Details</DataTableAsideTitle>
      <DataTableAsideDescription>One row</DataTableAsideDescription>
      <DataTableAsideClose />
    </DataTableAsideHeader>
  </DataTableAsideContent>`
const panel = () => screen.queryByRole("complementary", { name: "Details" })
const button = (name: string) => screen.getByRole("button", { name })

it("opens and closes by itself, by keyboard too", async () => {
  mountTemplate(
    `<DataTableAside>
       <DataTableAsideTrigger>Show</DataTableAsideTrigger>${PANEL}
     </DataTableAside>`,
    undefined,
    pieces,
  )
  expect(panel()).toBeNull()
  expect(button("Show").getAttribute("aria-expanded")).toBe("false")

  await userEvent.tab()
  await userEvent.keyboard("{Enter}")
  expect(panel()!.className.split(" ")).toEqual(
    expect.arrayContaining([
      "w-80",
      "p-4",
      "sticky",
      "top-0",
      "slide-in-from-right",
    ]),
  )
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Details")
  expect(button("Show").getAttribute("aria-expanded")).toBe("true")

  await userEvent.click(button("Show"))
  expect(panel()).toBeNull()
  await userEvent.click(button("Show"))
  await userEvent.click(button("Close"))
  expect(panel()).toBeNull()
})

it("starts open, on the left", () => {
  mountTemplate(
    `<DataTableAside open side="left">${PANEL}</DataTableAside>`,
    undefined,
    pieces,
  )
  expect(panel()!.className).toContain("slide-in-from-left")
})

it("shares a v-model between a trigger and a panel that sit apart", async () => {
  const open = ref(false)
  const onPress = vi.fn()
  mountTemplate(
    `<DataTableAside v-model:open="open">
       <DataTableAsideTrigger as-child><Button @click="onPress">Show</Button></DataTableAsideTrigger>
     </DataTableAside>
     <DataTableAside v-model:open="open">${PANEL}</DataTableAside>`,
    () => ({ open, onPress }),
    pieces,
  )
  expect(screen.getAllByRole("button")).toHaveLength(1)
  await userEvent.click(button("Show"))
  expect(open.value).toBe(true)
  expect(onPress).toHaveBeenCalledTimes(1)
  expect(button("Show").getAttribute("aria-expanded")).toBe("true")
  await userEvent.click(button("Close"))
  expect(open.value).toBe(false)
  open.value = true
  await nextTick()
  expect(panel()).not.toBeNull()
})

it("follows a parent that says no", async () => {
  mountTemplate(
    `<DataTableAside :open="true" @update:open="() => {}">${PANEL}</DataTableAside>`,
    undefined,
    pieces,
  )
  await userEvent.click(button("Close"))
  expect(panel()).not.toBeNull()
})

it("says so when a piece is outside DataTableAside", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  expect(() => render(DataTableAsideClose)).toThrow(/within DataTableAside/)
  vi.restoreAllMocks()
})
