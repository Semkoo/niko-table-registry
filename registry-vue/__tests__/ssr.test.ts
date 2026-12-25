import { createSSRApp, defineComponent } from "vue"
import { renderToString } from "@vue/server-renderer"
import { expect, it, vi } from "vitest"
import { columns, people, pieces } from "./helpers"

it("server output already has the first page, and hydrates without a mismatch", async () => {
  const App = defineComponent({
    components: pieces,
    setup: () => ({ data: people(25), columns }),
    template: `
      <DataTableRoot :data="data" :columns="columns">
        <DataTable><DataTableHeader /><DataTableBody /></DataTable><Paginated />
      </DataTableRoot>`,
  })
  const html = await renderToString(createSSRApp(App))
  expect(html.match(/data-row-id=/g)).toHaveLength(10)

  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const error = vi.spyOn(console, "error").mockImplementation(() => {})
  const host = document.createElement("div")
  host.innerHTML = html
  createSSRApp(App).mount(host)
  expect(warn).not.toHaveBeenCalled()
  expect(error).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})
