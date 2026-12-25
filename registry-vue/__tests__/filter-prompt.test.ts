/**
 * The filter prompt against fake models: which model it picks, the download the
 * user agrees to, and that a change lands on the filters already on. The model
 * adapters are the React tree's code, tested there.
 */
import { computed, defineComponent, h, nextTick, ref } from "vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import type { ColumnFiltersState } from "@tanstack/vue-table"
import DataTableFilterPrompt from "@/components/niko-table/components/DataTableFilterPrompt.vue"
import TableFilterPromptInput from "@/components/niko-table/filters/TableFilterPromptInput.vue"
import TableFilterPromptSetup from "@/components/niko-table/filters/TableFilterPromptSetup.vue"
import TableFilterPromptStatus from "@/components/niko-table/filters/TableFilterPromptStatus.vue"
import {
  builtInModel,
  type FilterPromptModel,
} from "@/components/niko-table/lib/filter-prompt-models"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import {
  filtersFromTable,
  setTableFilters,
} from "@/components/niko-table/lib/use-filter-rules"
import type {
  DataTableColumns,
  DataTableInstance,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"
import { mountTemplate } from "./helpers"

afterEach(() => vi.restoreAllMocks())

type Row = { name: string; brand: string; price: number }
const data: Row[] = [
  { name: "Shoe", brand: "nike", price: 50 },
  { name: "Boot", brand: "adidas", price: 80 },
  { name: "Phone", brand: "apple", price: 900 },
]
const columns: DataTableColumns<Row> = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
  {
    accessorKey: "brand",
    header: "Brand",
    meta: { label: "Brand", variant: "select" },
  },
  {
    accessorKey: "price",
    header: "Price",
    meta: { label: "Price", variant: "number" },
  },
]

/** Answers with the given lines in turn; `seen` holds what it was asked. */
function fake(
  answers: string[],
  more: Partial<FilterPromptModel> = {},
): FilterPromptModel & { seen: string[] } {
  const seen: string[] = []
  return {
    name: "Fake",
    availability: async () => "ready",
    generate: async messages => {
      seen.push(messages.map(m => m.content).join("\n---\n"))
      return answers[seen.length - 1] ?? "none"
    },
    ...more,
    seen,
  }
}
/** A model that answers when told to. */
function slow() {
  let answer = (_: string) => {}
  const model = fake([], {
    generate: () => new Promise(resolve => (answer = resolve)),
  })
  return { model, answer: (text: string) => answer(text) }
}

let table: DataTableInstance<Row>
const Rows = defineComponent({
  setup() {
    table = useDataTable<Row>().table
    const names = computed(() =>
      table.getFilteredRowModel().rows.map(row => row.original.name),
    )
    return () => h("div", { "data-testid": "rows" }, names.value.join())
  },
})
const pieces = {
  DataTableFilterPrompt,
  TableFilterPromptInput,
  TableFilterPromptSetup,
  TableFilterPromptStatus,
  Rows,
}
const PROMPT = `
  <DataTableFilterPrompt :models="models">
    <TableFilterPromptInput />
    <TableFilterPromptSetup>own model hint</TableFilterPromptSetup>
    <TableFilterPromptStatus />
  </DataTableFilterPrompt>`

/** Long enough for a promise chain of ours, and for Vue to draw. */
const settle = () => new Promise(resolve => setTimeout(resolve))
const shown = () => screen.getByTestId("rows").textContent
const status = () => screen.getByRole("status").textContent
const box = () =>
  screen.getByRole<HTMLInputElement>("textbox", {
    name: "Describe the filters you want",
  })
const button = (name: string) => screen.getByRole("button", { name })
const undo = () => screen.queryByRole("button", { name: "Undo" })
async function ask(text: string) {
  await userEvent.clear(box())
  await userEvent.type(box(), `${text}{Enter}`)
  await settle()
}
async function show(models: FilterPromptModel[]) {
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">${PROMPT}<Rows /><button>elsewhere</button></DataTableRoot>`,
    () => ({ data, columns, models }),
    pieces,
  )
  await settle()
}

describe("asking", () => {
  it("filters the table, says what changed and clears the box", async () => {
    await show([fake(["price < 100"])])
    await ask("under 100")
    expect(shown()).toBe("Shoe,Boot")
    expect(status()).toBe("Added: Price is less than 100.")
    expect(box().value).toBe("")
  })

  it("works on top of the filters that are on, with every option", async () => {
    const model = fake(["brand in Nike", "brand in Nike | Adidas\nprice > 60"])
    await show([model])
    await ask("nike")
    expect(shown()).toBe("Shoe")
    await ask("also adidas, over 60")
    expect(model.seen[1]).toContain("Filters:\nbrand in Nike\nRequest: also")
    // Adidas is filtered out on screen, and the model still knows it.
    expect(model.seen[1]).toContain("one of Adidas | Apple | Nike")
    expect(shown()).toBe("Boot")
    expect(filtersFromTable(table)).toHaveLength(2)
  })

  it("keeps a text search next to an OR change and its undo", async () => {
    await show([fake(["brand in Nike or price > 500"])])
    table.setGlobalFilter("oo")
    await ask("nike or over 500")
    // Shoe and Phone match the filters, and neither has "oo".
    expect(shown()).toBe("")
    await userEvent.click(undo()!)
    expect(shown()).toBe("Boot")
    expect(document.activeElement).toBe(box())
    expect(undo()).toBeNull()
  })

  it("offers undo until something else changes, not when a menu only rewrites the filter", async () => {
    await show([fake(["brand in Nike"])])
    await ask("nike")
    // As the filter menu writes a list with one choice.
    const [rule] = filtersFromTable(table)
    setTableFilters(table, [
      { ...rule!, variant: "select", operator: "eq", value: "nike" },
    ])
    await nextTick()
    expect(undo()).not.toBeNull()
    table.setColumnFilters([])
    await nextTick()
    expect(undo()).toBeNull()
  })

  it("ends undo when a later text search would be lost", async () => {
    await show([fake(["price < 1000"])])
    await ask("under 1000")
    expect(undo()).not.toBeNull()
    table.setGlobalFilter("oo")
    await nextTick()
    expect(undo()).toBeNull()
  })

  it("keeps undo when the next request changes nothing", async () => {
    await show([fake(["price < 100", "none"])])
    await ask("under 100")
    await ask("hello")
    expect(undo()).not.toBeNull()
  })

  it("changes nothing on an answer that does not fit, and keeps the text", async () => {
    await show([fake(["color in Red"])])
    await ask("red ones")
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(status()).toContain("Could not turn that")
    expect(box().value).toBe("red ones")
  })

  it("reports a model that fails", async () => {
    await show([
      fake([], { generate: () => Promise.reject(new Error("offline")) }),
    ])
    await ask("x")
    expect(status()).toBe("Something went wrong: offline")
  })

  it("stops while the model is still starting, or never answers", async () => {
    const never = () => new Promise<never>(() => {})
    for (const more of [{ start: never }, { generate: never }]) {
      await show([fake([], more)])
      await ask("cheap")
      expect(status()).toBe("Working out the filters…")
      await userEvent.click(button("Stop"))
      await settle()
      expect(button("Apply filters")).toBeTruthy()
      expect(status()).toBe("")
      cleanup()
    }
  })

  it("does not overwrite a change made while the model was thinking", async () => {
    const { model, answer } = slow()
    await show([model])
    for (const change of [
      () => table.setColumnFilters([{ id: "price", value: [500, 1000] }]),
      () => table.setGlobalFilter("oo"),
    ]) {
      await ask("nike")
      change()
      await nextTick()
      const before = shown()
      answer("brand in Adidas or price > 1")
      await settle()
      expect(shown()).toBe(before)
      expect(status()).toContain("changed in the meantime")
    }
  })

  it("sees a slider moved while an OR is on, for undo and for a waiting answer", async () => {
    const { model, answer } = slow()
    await show([model])
    await ask("nike or over 500")
    answer("brand in Nike or price > 500")
    await settle()
    expect(undo()).not.toBeNull()
    await ask("only adidas")
    table.setColumnFilters([{ id: "price", value: [0, 60] }])
    answer("clear\nbrand in Adidas")
    await settle()
    expect(status()).toContain("changed in the meantime")
    expect(undo()).toBeNull()
    expect(shown()).toBe("Shoe")
  })

  it("works inside the page's own form without submitting it", async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const { container } = mountTemplate(
      `<form @submit="onSubmit">
         <DataTableRoot :data="data" :columns="columns">${PROMPT}<Rows /></DataTableRoot>
       </form>`,
      () => ({
        data,
        columns,
        onSubmit,
        models: [fake(["price < 100", "price < 60"])],
      }),
      pieces,
    )
    await settle()
    expect(container.querySelectorAll("form")).toHaveLength(1)
    await userEvent.type(box(), "{Enter}cheap{Enter}")
    await waitFor(() => expect(shown()).toBe("Shoe,Boot"))
    await userEvent.type(box(), "cheaper")
    await userEvent.click(button("Apply filters"))
    await waitFor(() => expect(shown()).toBe("Shoe"))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("leaves Enter alone while it picks a word in Japanese or Chinese", async () => {
    const model = fake([])
    await show([model])
    await userEvent.type(box(), "x")
    for (const composing of [{ isComposing: true }, { keyCode: 229 }])
      box().dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", ...composing }),
      )
    await settle()
    expect(model.seen).toEqual([])
  })
})

describe("filters you hold yourself", () => {
  it("hands them over, and leaves the table alone", async () => {
    const filters = ref<ExtendedColumnFilter<Row>[]>([])
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTableFilterPrompt v-model:filters="filters" :models="models">
           <TableFilterPromptInput /><TableFilterPromptStatus />
         </DataTableFilterPrompt><Rows />
       </DataTableRoot>`,
      () => ({ data, columns, filters, models: [fake(["price < 100"])] }),
      pieces,
    )
    await settle()
    await ask("cheap")
    expect(filters.value).toMatchObject([
      { id: "price", operator: "lt", value: "100" },
    ])
    expect(status()).toContain("Added: Price")
    expect(shown()).toBe("Shoe,Boot,Phone")
    await userEvent.click(undo()!)
    expect(filters.value).toEqual([])
    await nextTick()
    expect(undo()).toBeNull()
  })

  it("can write them to the table itself, as the docs show", async () => {
    const written = vi.fn()
    const Prompt = defineComponent({
      components: pieces,
      setup() {
        const { table } = useDataTable<Row>()
        const filters = computed({
          get: () => filtersFromTable(table),
          set: next => {
            written()
            setTableFilters(table, next)
          },
        })
        return { filters, models: [fake(["price < 100", "clear"])] }
      },
      template: `
        <DataTableFilterPrompt v-model:filters="filters" :models="models">
          <TableFilterPromptInput /><TableFilterPromptStatus />
        </DataTableFilterPrompt>`,
    })
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns"><Prompt /><Rows /></DataTableRoot>`,
      () => ({ data, columns }),
      { ...pieces, Prompt },
    )
    await settle()
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
    await userEvent.click(undo()!)
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(written).toHaveBeenCalledTimes(2)
  })
})

describe("picking a model", () => {
  const downloadable = async () => "downloadable" as const

  it("uses a ready model over one that must download first", async () => {
    await show([
      fake(["price < 1"], { availability: downloadable }),
      fake(["price < 100"]),
    ])
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
  })

  it("downloads only when asked, with progress and cancel", async () => {
    let finish = () => {}
    let report = (_: number) => {}
    const start = vi.fn<NonNullable<FilterPromptModel["start"]>>(
      ({ onProgress, signal }) =>
        new Promise((resolve, reject) => {
          report = onProgress
          finish = () => resolve(() => {})
          signal.addEventListener("abort", () => reject(signal.reason))
        }),
    )
    await show([
      fake([], { availability: downloadable, downloadSize: "~2 GB", start }),
    ])
    expect(start).not.toHaveBeenCalled()
    expect(box().disabled).toBe(true)
    expect(box().placeholder).toBe("Needs an AI model first")
    expect(screen.getByText("Fake • ~2 GB • one-time download")).toBeTruthy()
    expect(screen.getByText(/own model hint/)).toBeTruthy()

    await userEvent.click(button("Download the model"))
    report(0.42)
    await nextTick()
    expect(screen.getByText("42%")).toBeTruthy()
    expect(
      screen.getByRole("progressbar", { name: "Model download progress" }),
    ).toBeTruthy()
    await userEvent.click(button("Cancel"))
    expect(box().disabled).toBe(true)

    await userEvent.click(button("Download the model"))
    finish()
    await settle()
    expect(start).toHaveBeenCalledTimes(2)
    expect(box().disabled).toBe(false)
    expect(screen.queryByText(/own model hint/)).toBeNull()
  })

  it("keeps the keyboard focus through a download, and shows no error on cancel", async () => {
    let finish = () => {}
    await show([
      fake([], {
        availability: downloadable,
        start: ({ signal }) =>
          new Promise((resolve, reject) => {
            finish = () => resolve(() => {})
            signal.addEventListener("abort", () => reject(new Error("closed")))
          }),
      }),
    ])
    const focused = () => document.activeElement?.textContent?.trim()
    button("Download the model").focus()
    await userEvent.keyboard("{Enter}")
    expect(focused()).toBe("Cancel")
    await userEvent.keyboard("{Enter}")
    expect(focused()).toBe("Download the model")
    expect(screen.queryByRole("alert")).toBeNull()
    await userEvent.keyboard("{Enter}")
    finish()
    await settle()
    expect(document.activeElement).toBe(box())
  })

  it("leaves the focus alone when it is elsewhere as a download ends", async () => {
    let finish = () => {}
    await show([
      fake([], {
        availability: downloadable,
        start: () =>
          new Promise(resolve => {
            finish = () => resolve(() => {})
          }),
      }),
    ])
    await userEvent.click(button("Download the model"))
    await userEvent.click(button("elsewhere"))
    finish()
    await settle()
    expect(document.activeElement).toBe(button("elsewhere"))
  })

  it("offers the next model when a download fails", async () => {
    await show([
      fake([], {
        name: "First",
        availability: downloadable,
        start: () => Promise.reject(new Error("no space")),
      }),
      fake([], { name: "Second", availability: downloadable }),
    ])
    await userEvent.click(button("Download the model"))
    expect((await screen.findByRole("alert")).textContent).toBe(
      "First did not start: no space",
    )
    expect(screen.getByText(/Second •/)).toBeTruthy()
  })

  it("says so when no model works here", async () => {
    await show([builtInModel()])
    expect(screen.queryByRole("textbox")).toBeNull()
    expect(screen.getByText(/cannot run one/)).toBeTruthy()
    expect(screen.getByText(/own model hint/)).toBeTruthy()
  })

  it("drops a failed download's next choice once the models change", async () => {
    let answer = (_: "downloadable") => {}
    let hasFailed = false
    const models = ref([
      fake([], {
        name: "First",
        availability: downloadable,
        start: async () => {
          hasFailed = true
          throw new Error("no space")
        },
      }),
      fake([], {
        name: "Second",
        availability: async () =>
          hasFailed
            ? new Promise<"downloadable">(resolve => (answer = resolve))
            : "downloadable",
      }),
    ])
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">${PROMPT}<Rows /></DataTableRoot>`,
      () => ({ data, columns, models }),
      pieces,
    )
    await settle()
    await userEvent.click(button("Download the model"))
    models.value = [fake(["price < 100"], { name: "Third" })]
    await settle()
    answer("downloadable")
    await settle()
    expect(
      screen.queryByRole("button", { name: "Download the model" }),
    ).toBeNull()
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
  })

  it("lets go of the model when the table leaves", async () => {
    const release = vi.fn()
    await show([fake([], { start: async () => release })])
    await userEvent.click(box())
    await settle()
    expect(release).not.toHaveBeenCalled()
    cleanup()
    expect(release).toHaveBeenCalledTimes(1)
  })
})

describe("a table whose parent holds the filters", () => {
  /** `take` decides when the parent has the new value. Without it, never. */
  async function showHeld(
    answers: string[],
    take?: (set: () => void) => void,
    start: ColumnFiltersState = [],
  ) {
    const held = ref(start)
    const onUpdate = (value: ColumnFiltersState) =>
      take?.(() => (held.value = value))
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :column-filters="held" @update:column-filters="onUpdate">${PROMPT}<Rows /></DataTableRoot>`,
      () => ({ data, columns, held, onUpdate, models: [fake(answers)] }),
      pieces,
    )
    await settle()
  }
  const refused = () =>
    waitFor(
      () => expect(status()).toContain("does not let its filters change"),
      { timeout: 4000 },
    )

  it("does not claim a change the table refused", async () => {
    await showHeld(["price < 100"])
    await ask("cheap")
    // Typed while it waits: that one stays.
    table.setGlobalFilter("oo")
    await refused()
    expect(shown()).toBe("Boot")
    expect(box().value).toBe("cheap")
  })

  it("puts the filters back when the table took only half a change", async () => {
    // Only the column filters are held: OR rows go to the global filter.
    await showHeld(["brand in Nike or price > 500", "clear\nprice < 100"])
    await ask("x")
    await waitFor(() => expect(shown()).toBe("Shoe,Phone"))
    await ask("y")
    await refused()
    expect(shown()).toBe("Shoe,Phone")
  })

  it("sees that the old filter stayed when a new OR went in beside it", async () => {
    const value = {
      id: "price",
      operator: "lt",
      value: "60",
      variant: "number",
    }
    await showHeld(["clear\nbrand in Adidas or price > 500"], undefined, [
      { id: "price", value },
    ])
    await ask("x")
    await refused()
    expect(shown()).toBe("Shoe")
  })

  it("waits for a parent that passes the change back later", async () => {
    await showHeld(["price < 100"], set => void setTimeout(set, 150))
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot,Phone")
    await waitFor(() => expect(status()).toContain("Added: Price"))
    expect(shown()).toBe("Shoe,Boot")
  })

  it("takes the change back when stopped before the parent has it", async () => {
    await showHeld(["price < 100"], set => void setTimeout(set, 200))
    await ask("cheap")
    await userEvent.click(button("Stop"))
    await screen.findByRole("button", { name: "Apply filters" })
    await new Promise(resolve => setTimeout(resolve, 500))
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(status()).toBe("")
  })

  it("takes the change back when stopped just as the parent has it", async () => {
    let finish = () => {}
    await showHeld(["price < 100"], set => (finish = set))
    await ask("cheap")
    finish()
    button("Stop").click()
    await screen.findByRole("button", { name: "Apply filters" })
    finish()
    await nextTick()
    expect(shown()).toBe("Shoe,Boot,Phone")
  })
})

it("says so when a piece is outside the prompt", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  expect(() => render(TableFilterPromptInput)).toThrow(/TableFilterPrompt/)
})
