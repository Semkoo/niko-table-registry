import { createSSRApp, defineComponent, type Component } from "vue"
import { renderToString } from "@vue/server-renderer"
import { expect, it, vi } from "vitest"
import DataTableColumnAutoFit from "@/components/niko-table/components/DataTableColumnAutoFit.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableGroupedRows from "@/components/niko-table/components/DataTableGroupedRows.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import { useColumnSizingPersistence } from "@/components/niko-table/lib/use-column-sizing-persistence"
import type { DataTableColumns } from "@/components/niko-table/types"
import { columns, people, pieces, type Person } from "./helpers"

/** The server's HTML, after checking that the browser agrees with it. */
async function serverHtml(App: Component) {
  const html = await renderToString(createSSRApp(App))
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const error = vi.spyOn(console, "error").mockImplementation(() => {})
  const host = document.createElement("div")
  host.innerHTML = html
  const app = createSSRApp(App)
  app.mount(host)
  expect(warn).not.toHaveBeenCalled()
  expect(error).not.toHaveBeenCalled()
  app.unmount()
  vi.restoreAllMocks()
  return html
}

it("server output already has the first page, and hydrates without a mismatch", async () => {
  const html = await serverHtml(
    defineComponent({
      components: pieces,
      setup: () => ({ data: people(25), columns }),
      template: `
      <DataTableRoot :data="data" :columns="columns">
        <DataTable><DataTableHeader /><DataTableBody /></DataTable><Paginated />
      </DataTableRoot>`,
    }),
  )
  expect(html.match(/data-row-id=/g)).toHaveLength(10)
})

it("server output has open rows, and pinned and saved columns", async () => {
  localStorage.setItem("ssr", JSON.stringify({ age: 200 }))
  const html = await serverHtml(
    defineComponent({
      components: {
        ...pieces,
        DataTableColumnAutoFit,
        DataTableColumnResize,
        DataTableRowContextMenuSlot,
      },
      setup: () => ({
        ...useColumnSizingPersistence("ssr"),
        data: people(3),
        columns: [
          { accessorKey: "name" },
          { accessorKey: "age", size: 80 },
        ] satisfies DataTableColumns<Person>,
      }),
      template: `
      <DataTableRoot v-model:column-sizing="columnSizing" :data="data" :columns="columns"
        :initial-state="{ expanded: { p1: true }, columnPinning: { start: [], end: ['age'] } }">
        <template #expanded="{ row }">About {{ row.original.name }}</template>
        <DataTableColumnResize /><DataTableColumnAutoFit />
        <DataTable><DataTableHeader /><DataTableBody>
          <DataTableRowContextMenuSlot>Row actions</DataTableRowContextMenuSlot>
        </DataTableBody></DataTable>
      </DataTableRoot>`,
    }),
  )
  localStorage.clear()
  expect(html.match(/About Person \d+/g)).toEqual(["About Person 01"])
  expect(html).toContain("position:sticky")
  expect(html).toContain("width:80px")
  expect(html).not.toContain("Row actions")
})

it("server output has the group rows", async () => {
  const html = await serverHtml(
    defineComponent({
      components: { ...pieces, DataTableGroupedRows },
      setup: () => ({
        data: people(4).map((person, i) => ({ ...person, name: `N${i % 2}` })),
        columns,
      }),
      template: `
      <DataTableRoot :data="data" :columns="columns" :initial-state="{ grouping: ['name'] }">
        <DataTable><DataTableHeader /><DataTableBody><DataTableGroupedRows /></DataTableBody></DataTable>
      </DataTableRoot>`,
    }),
  )
  expect(html.match(/data-row-type="grouped"/g)).toHaveLength(2)
})

const examples = import.meta.glob<Component>(
  "../../src/registry/vue/examples/niko-table/*.vue",
  { eager: true, import: "default" },
)
it.each(Object.keys(examples).map(path => [path.split("/").at(-1), path]))(
  "%s hydrates without a mismatch",
  async (_, path) => {
    expect(await serverHtml(examples[path!]!)).toContain("<table")
  },
)

// The server's build writes nothing for one, where the browser wants a comment.
// These tests compile for the browser only, so look at the files.
it("no component has an empty template", () => {
  const files = import.meta.glob<string>(
    "../../src/registry/vue/niko-table/**/*.vue",
    { eager: true, query: "?raw", import: "default" },
  )
  expect(
    Object.keys(files).filter(path =>
      /<template>\s*<\/template>/.test(files[path]!),
    ),
  ).toEqual([])
})

it("server output of a long table has its first rows", async () => {
  const html = await serverHtml(
    defineComponent({
      components: { ...pieces, DataTableVirtualizedBody },
      setup: () => ({ data: people(1000), columns }),
      template: `
      <DataTableRoot :data="data" :columns="columns">
        <DataTable :height="400"><DataTableHeader /><DataTableVirtualizedBody /></DataTable>
      </DataTableRoot>`,
    }),
  )
  expect(html.match(/data-row-id=/g)).toHaveLength(11)
})
