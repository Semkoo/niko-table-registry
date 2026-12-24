/**
 * The filter prompt against fake models: which model it picks, the download the
 * user agrees to, and that a change lands on the filters already on.
 */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ColumnFiltersState } from "@tanstack/react-table"
import { useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableFilterPrompt } from "@/components/niko-table/components/data-table-filter-prompt"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  TableFilterPromptInput,
  TableFilterPromptSetup,
  TableFilterPromptStatus,
} from "@/components/niko-table/filters/table-filter-prompt"
import {
  builtInModel,
  chatApiModel,
  type FilterPromptModel,
} from "@/components/niko-table/lib/filter-prompt-models"
import type { DataTableColumnDef } from "@/components/niko-table/types"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Row = { name: string; brand: string; price: number }
const data: Row[] = [
  { name: "Shoe", brand: "nike", price: 50 },
  { name: "Boot", brand: "adidas", price: 80 },
  { name: "Phone", brand: "apple", price: 900 },
]
const columns: DataTableColumnDef<Row>[] = [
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
].map(
  column =>
    ({ ...column, enableColumnFilter: true }) as DataTableColumnDef<Row>,
)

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

function Rows() {
  const { table } = useDataTable<Row>()
  return (
    <>
      <button onClick={() => table.setGlobalFilter("oo")}>search oo</button>
      <button onClick={() => table.setColumnFilters([])}>drop filters</button>
      <button
        onClick={() =>
          table.setColumnFilters([
            {
              id: "price",
              value: {
                id: "price",
                operator: "gt",
                value: "500",
                variant: "number",
                filterId: "hand",
                joinOperator: "and",
              },
            },
          ])
        }
      >
        filter by hand
      </button>
      <button
        onClick={() =>
          table.setColumnFilters([{ id: "price", value: [0, 60] }])
        }
      >
        slide price
      </button>
      <div data-testid="rows">
        {table
          .getFilteredRowModel()
          .rows.map(r => r.original.name)
          .join(",")}
      </div>
    </>
  )
}

async function show(models: FilterPromptModel[], withMenu = false) {
  const user = userEvent.setup()
  render(
    <DataTableRoot data={data} columns={columns}>
      <DataTableFilterPrompt models={models}>
        <TableFilterPromptInput />
        <TableFilterPromptSetup>own model hint</TableFilterPromptSetup>
        <TableFilterPromptStatus />
      </DataTableFilterPrompt>
      {withMenu ? <DataTableFilterMenu /> : null}
      <Rows />
    </DataTableRoot>,
  )
  await act(async () => {})
  const box = () =>
    screen.getByRole<HTMLInputElement>("textbox", {
      name: /describe the filters/i,
    })
  return {
    user,
    box,
    ask: async (text: string) => {
      await user.clear(box())
      await user.type(box(), `${text}{Enter}`)
      await act(async () => {})
    },
  }
}
const shown = () => screen.getByTestId("rows").textContent

describe("asking", () => {
  it("filters the table, says what changed and clears the box", async () => {
    const { ask, box } = await show([fake(["price < 100"])])
    await ask("under 100")
    expect(shown()).toBe("Shoe,Boot")
    expect(screen.getByRole("status").textContent).toContain(
      "Added: Price is less than 100.",
    )
    expect(box().value).toBe("")
  })

  it("works on top of the filters that are on, with every option", async () => {
    const model = fake(["brand in Nike", "brand in Nike | Adidas\nprice > 60"])
    const { ask } = await show([model], true)
    await ask("nike")
    expect(shown()).toBe("Shoe")
    await ask("also adidas, over 60")
    expect(model.seen[1]).toContain("Filters:\nbrand in Nike\nRequest: also")
    // Adidas is filtered out on screen, and the model still knows it.
    expect(model.seen[1]).toContain("one of Adidas | Apple | Nike")
    expect(shown()).toBe("Boot")
  })

  it("shows its filters in the filter menu", async () => {
    const { ask, user } = await show(
      [fake(["brand in Nike\nprice < 100"])],
      true,
    )
    await ask("nike under 100")
    await user.click(screen.getByRole("button", { name: "Filter2" }))
    expect(await screen.findAllByRole("listitem")).toHaveLength(2)
  })

  it("keeps a text search next to an OR change and its undo", async () => {
    const { ask, user, box } = await show([
      fake(["brand in Nike or price > 500"]),
    ])
    await user.click(screen.getByText("search oo"))
    await ask("nike or over 500")
    // Shoe and Phone match the filters, and neither has "oo".
    expect(shown()).toBe("")
    await user.click(screen.getByRole("button", { name: "Undo" }))
    expect(shown()).toBe("Boot")
    expect(document.activeElement).toBe(box())
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
  })

  it("offers undo when the menu rewrites a list with one choice", async () => {
    const tags = {
      id: "tags",
      accessorFn: (row: Row) => (row.price < 100 ? ["Sale", "New"] : ["New"]),
      header: "Tags",
      enableColumnFilter: true,
      meta: {
        label: "Tags",
        variant: "multiSelect",
        options: [{ label: "Sale", value: "Sale" }],
      },
    } as DataTableColumnDef<Row>
    const models = [fake(["tags in Sale"])]
    render(
      <DataTableRoot data={data} columns={[...columns, tags]}>
        <DataTableFilterPrompt models={models}>
          <TableFilterPromptInput />
          <TableFilterPromptStatus />
        </DataTableFilterPrompt>
        <DataTableFilterMenu />
        <Rows />
      </DataTableRoot>,
    )
    await act(async () => {})
    await userEvent.type(screen.getByRole("textbox"), "on sale{Enter}")
    const undo = await screen.findByRole("button", { name: "Undo" })
    expect(shown()).toBe("Shoe,Boot")
    await userEvent.click(undo)
    expect(shown()).toBe("Shoe,Boot,Phone")
  })

  it("offers undo for merged choices, until something else changes", async () => {
    const { ask, user } = await show(
      [fake(["brand in Nike or brand in Apple"])],
      true,
    )
    await ask("nike or apple")
    expect(shown()).toBe("Shoe,Phone")
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy()
    await user.click(screen.getByText("drop filters"))
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
  })

  it("changes nothing on an answer that does not fit, and keeps the text", async () => {
    const { ask, box } = await show([fake(["color in Red"])])
    await ask("red ones")
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(screen.getByRole("status").textContent).toContain(
      "Could not turn that",
    )
    expect(box().value).toBe("red ones")
  })

  it("reports a model that fails, and can be stopped", async () => {
    let call = 0
    const { ask, user } = await show([
      fake([], {
        generate: (_, { signal }) =>
          call++ === 0
            ? Promise.reject(new Error("offline"))
            : new Promise((_, reject) =>
                signal.addEventListener("abort", () => reject(signal.reason)),
              ),
      }),
    ])
    await ask("x")
    expect(screen.getByRole("status").textContent).toContain("offline")
    await ask("y")
    await user.click(screen.getByRole("button", { name: "Stop" }))
    expect(screen.getByRole("button", { name: "Apply filters" })).toBeTruthy()
    expect(screen.queryByText(/went wrong/)).toBeNull()
  })

  it("does not overwrite a change made while the model was thinking", async () => {
    let answer = (_: string) => {}
    const { ask, user } = await show([
      fake([], { generate: () => new Promise(resolve => (answer = resolve)) }),
    ])
    await ask("nike")
    await user.click(screen.getByText("filter by hand"))
    expect(shown()).toBe("Phone")
    await act(async () => answer("brand in Nike"))
    expect(shown()).toBe("Phone")
    expect(screen.getByRole("status").textContent).toContain(
      "changed in the meantime",
    )
  })

  it("keeps Undo when the next request changes nothing", async () => {
    const { ask } = await show([fake(["price < 100", "none"])])
    await ask("under 100")
    await ask("hello")
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy()
  })

  it("ends Undo when a later text search would be lost", async () => {
    const { ask, user } = await show([fake(["price < 1000"])])
    await ask("under 1000")
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy()
    await user.click(screen.getByText("search oo"))
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
  })

  it("sees a slider moved while an OR is on, for Undo and for a waiting answer", async () => {
    let answer = (_: string) => {}
    const { ask, user } = await show([
      fake([], { generate: () => new Promise(resolve => (answer = resolve)) }),
    ])
    await ask("nike or over 500")
    await act(async () => answer("brand in Nike or price > 500"))
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy()
    await ask("only adidas")
    await user.click(screen.getByText("slide price"))
    await act(async () => answer("clear\nbrand in Adidas"))
    expect(screen.getByRole("status").textContent).toContain(
      "changed in the meantime",
    )
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
    expect(shown()).toBe("Shoe")
  })

  it("does not replace a text search typed while the model was thinking", async () => {
    let answer = (_: string) => {}
    const { ask, user } = await show([
      fake([], { generate: () => new Promise(resolve => (answer = resolve)) }),
    ])
    await ask("nike or over 500")
    await user.click(screen.getByText("search oo"))
    await act(async () => answer("brand in Nike or price > 500"))
    expect(shown()).toBe("Boot")
  })

  it("stops while the model is still starting, or never answers", async () => {
    const never = () => new Promise<never>(() => {})
    for (const more of [{ start: never }, { generate: never }]) {
      const { ask, user } = await show([fake([], more)])
      await ask("cheap")
      await user.click(screen.getByRole("button", { name: "Stop" }))
      expect(screen.getByRole("button", { name: "Apply filters" })).toBeTruthy()
      cleanup()
    }
  })

  it("works inside the page's own form without submitting it", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    const { container } = render(
      <form onSubmit={onSubmit}>
        <DataTableRoot data={data} columns={columns}>
          <DataTableFilterPrompt models={[fake(["price < 100", "price < 60"])]}>
            <TableFilterPromptInput />
          </DataTableFilterPrompt>
          <Rows />
        </DataTableRoot>
      </form>,
    )
    await act(async () => {})
    expect(container.querySelectorAll("form")).toHaveLength(1)
    await user.type(screen.getByRole("textbox"), "{Enter}cheap{Enter}")
    await waitFor(() => expect(shown()).toBe("Shoe,Boot"))
    await user.type(screen.getByRole("textbox"), "cheaper")
    await user.click(screen.getByRole("button", { name: "Apply filters" }))
    await waitFor(() => expect(shown()).toBe("Shoe"))
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

describe("picking a model", () => {
  it("uses a ready model over one that must download first", async () => {
    const later = fake(["price < 1"], {
      availability: async () => "downloadable",
    })
    const ready = fake(["price < 100"])
    const { ask } = await show([later, ready])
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
    const { user, box } = await show([
      fake([], {
        availability: async () => "downloadable",
        downloadSize: "~2 GB",
        start,
      }),
    ])
    expect(start).not.toHaveBeenCalled()
    expect(box().disabled).toBe(true)
    expect(screen.getByText(/Fake • ~2 GB/)).toBeTruthy()
    expect(screen.getByText("own model hint")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Download the model" }))
    act(() => report(0.42))
    expect(screen.getByText("42%")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(box().disabled).toBe(true)

    await user.click(screen.getByRole("button", { name: "Download the model" }))
    await act(async () => finish())
    expect(start).toHaveBeenCalledTimes(2)
    expect(box().disabled).toBe(false)
    expect(screen.queryByText("own model hint")).toBeNull()
  })

  it("keeps the keyboard focus through a download, and shows no error on cancel", async () => {
    let finish = () => {}
    const { user, box } = await show([
      fake([], {
        availability: async () => "downloadable",
        start: ({ signal }) =>
          new Promise((resolve, reject) => {
            finish = () => resolve(() => {})
            signal.addEventListener("abort", () => reject(new Error("closed")))
          }),
      }),
    ])
    const focused = () => document.activeElement?.textContent
    screen.getByRole("button", { name: "Download the model" }).focus()
    await user.keyboard("{Enter}")
    expect(focused()).toBe("Cancel")
    await user.keyboard("{Enter}")
    expect(focused()).toBe("Download the model")
    expect(screen.queryByRole("alert")).toBeNull()
    await user.keyboard("{Enter}")
    await act(async () => finish())
    expect(document.activeElement).toBe(box())
  })

  it("leaves the focus alone when it is elsewhere as a download ends", async () => {
    let finish = () => {}
    const { user } = await show([
      fake([], {
        availability: async () => "downloadable",
        start: () =>
          new Promise(resolve => {
            finish = () => resolve(() => {})
          }),
      }),
    ])
    await user.click(screen.getByRole("button", { name: "Download the model" }))
    await user.click(screen.getByText("search oo"))
    await act(async () => finish())
    expect(document.activeElement?.textContent).toBe("search oo")
  })

  it("offers the next model when a download fails", async () => {
    const { user } = await show([
      fake([], {
        name: "First",
        availability: async () => "downloadable",
        start: () => Promise.reject(new Error("no space")),
      }),
      fake([], { name: "Second", availability: async () => "downloadable" }),
    ])
    await user.click(screen.getByRole("button", { name: "Download the model" }))
    expect((await screen.findByRole("alert")).textContent).toContain(
      "First did not start: no space",
    )
    expect(screen.getByText(/Second •/)).toBeTruthy()
  })

  it("says so when no model works here", async () => {
    await show([builtInModel()])
    expect(screen.queryByRole("textbox")).toBeNull()
    expect(screen.getByText(/cannot run one/)).toBeTruthy()
    expect(screen.getByText("own model hint")).toBeTruthy()
  })
})

describe("a table whose parent holds the filters", () => {
  const model = () => fake(["price < 100"])
  function Held({
    models,
    onChange,
    start = [],
  }: {
    models: FilterPromptModel[]
    onChange?: (set: () => void) => void
    start?: ColumnFiltersState
  }) {
    const [columnFilters, setColumnFilters] = useState(start)
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        state={{ columnFilters }}
        onColumnFiltersChange={
          onChange && (updater => onChange(() => setColumnFilters(updater)))
        }
      >
        <DataTableFilterPrompt models={models}>
          <TableFilterPromptInput />
          <TableFilterPromptStatus />
        </DataTableFilterPrompt>
        <Rows />
      </DataTableRoot>
    )
  }
  const askHeld = async () => {
    await act(async () => {})
    await userEvent.type(screen.getByRole("textbox"), "cheap{Enter}")
  }
  const status = () => screen.getByRole("status").textContent

  it("does not claim a change the table refused", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    render(<Held models={[model()]} />)
    await askHeld()
    await waitFor(
      () => expect(status()).toContain("does not let its filters"),
      {
        timeout: 4000,
      },
    )
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("cheap")
  })

  it("puts the filters back when the table took only half a change", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    // Only the column filters are held: OR rows go to the global filter.
    render(
      <Held
        models={[fake(["brand in Nike or price > 500", "clear\nprice < 100"])]}
      />,
    )
    await askHeld()
    await waitFor(() => expect(shown()).toBe("Shoe,Phone"))
    await askHeld()
    await waitFor(
      () => expect(status()).toContain("does not let its filters"),
      {
        timeout: 4000,
      },
    )
    expect(shown()).toBe("Shoe,Phone")
  })

  it("sees that the old filter stayed when a new OR went in beside it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const value = { operator: "lt", value: "60", variant: "number" }
    render(
      <Held
        models={[fake(["clear\nbrand in Adidas or price > 500"])]}
        start={[{ id: "price", value: { id: "price", ...value } }]}
      />,
    )
    await askHeld()
    await waitFor(
      () => expect(status()).toContain("does not let its filters"),
      {
        timeout: 4000,
      },
    )
    expect(shown()).toBe("Shoe")
  })

  it("keeps a search typed while it waits for a table that refuses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    render(<Held models={[model()]} />)
    await askHeld()
    await userEvent.click(screen.getByText("search oo"))
    await waitFor(
      () => expect(status()).toContain("does not let its filters"),
      {
        timeout: 4000,
      },
    )
    expect(shown()).toBe("Boot")
  })

  it("takes the change back when stopped before the parent has it", async () => {
    render(
      <Held models={[model()]} onChange={set => void setTimeout(set, 300)} />,
    )
    await askHeld()
    await userEvent.click(screen.getByRole("button", { name: "Stop" }))
    await screen.findByRole("button", { name: "Apply filters" })
    await act(() => new Promise(resolve => setTimeout(resolve, 700)))
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(screen.queryByRole("status")?.textContent).toBe("")
  })

  it("takes the change back when stopped just as the parent has it", async () => {
    let finish = () => {}
    render(<Held models={[model()]} onChange={set => (finish = set)} />)
    await askHeld()
    act(() => finish())
    expect(shown()).toBe("Shoe,Boot")
    act(() => screen.getByRole("button", { name: "Stop" }).click())
    await screen.findByRole("button", { name: "Apply filters" })
    act(() => finish())
    expect(shown()).toBe("Shoe,Boot,Phone")
  })

  it("waits for a parent that passes the change back later", async () => {
    render(
      <Held models={[model()]} onChange={set => void setTimeout(set, 150)} />,
    )
    await askHeld()
    await waitFor(() => expect(status()).toContain("Added: Price"))
    expect(shown()).toBe("Shoe,Boot")
  })
})

it("drops a failed download's next choice once the models change", async () => {
  let answer = (_: "downloadable") => {}
  let hasFailed = false
  const old = [
    fake([], {
      name: "First",
      availability: async () => "downloadable",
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
  ]
  const next = [fake(["price < 100"], { name: "Third" })]
  const tree = (models: FilterPromptModel[]) => (
    <DataTableRoot data={data} columns={columns}>
      <DataTableFilterPrompt models={models}>
        <TableFilterPromptInput />
        <TableFilterPromptSetup />
      </DataTableFilterPrompt>
      <Rows />
    </DataTableRoot>
  )
  const { rerender } = render(tree(old))
  await userEvent.click(
    await screen.findByRole("button", { name: "Download the model" }),
  )
  rerender(tree(next))
  await act(async () => {})
  await act(async () => answer("downloadable"))
  expect(
    screen.queryByRole("button", { name: "Download the model" }),
  ).toBeNull()
  await userEvent.type(screen.getByRole("textbox"), "cheap{Enter}")
  await waitFor(() => expect(shown()).toBe("Shoe,Boot"))
})

describe("model adapters", () => {
  it("ends the sessions opened for a new day when the last table leaves", async () => {
    const destroy = vi.fn()
    const copy = { prompt: async () => "none", destroy: () => {} }
    const create = vi.fn(async () => ({ clone: async () => copy, destroy }))
    vi.stubGlobal("LanguageModel", { create })
    const model = builtInModel()
    const { signal } = new AbortController()
    const day = (content: string) => [{ role: "system" as const, content }]
    const start = () =>
      model.start!({ messages: day("Monday"), onProgress: () => {}, signal })
    const [first, second] = [await start(), await start()]
    await model.generate(
      [...day("Tuesday"), { role: "user", content: "cheap" }],
      { signal },
    )
    first()
    await act(async () => {})
    expect(destroy).not.toHaveBeenCalled()
    second()
    await waitFor(() => expect(destroy).toHaveBeenCalledTimes(2))
    expect(create).toHaveBeenCalledTimes(2)
  })

  it("keeps a shared start going when one of two tables leaves", async () => {
    let finish = (_: unknown) => {}
    const session = { clone: vi.fn(), destroy: vi.fn() }
    const signals: AbortSignal[] = []
    vi.stubGlobal("LanguageModel", {
      create: ({ signal }: { signal: AbortSignal }) => {
        signals.push(signal)
        return new Promise((resolve, reject) => {
          finish = resolve
          signal.addEventListener("abort", () => reject(signal.reason))
        })
      },
    })
    const model = builtInModel()
    const [a, b] = [new AbortController(), new AbortController()]
    const start = (signal: AbortSignal) =>
      model.start!({ messages: [], onProgress: () => {}, signal })
    const first = start(a.signal)
    const second = start(b.signal)
    a.abort()
    finish(session)
    ;(await first)()
    expect(signals).toHaveLength(1)
    expect(session.destroy).not.toHaveBeenCalled()
    ;(await second)()
    await waitFor(() => expect(session.destroy).toHaveBeenCalledTimes(1))

    // Alone, leaving does stop it.
    const c = new AbortController()
    const alone = start(c.signal)
    c.abort()
    await expect(alone).rejects.toThrow()
  })

  it("asks the browser's model on a copy of one session", async () => {
    const copy = { prompt: vi.fn(async () => "price < 100"), destroy: vi.fn() }
    const session = { clone: vi.fn(async () => copy), destroy: vi.fn() }
    const create = vi.fn(async () => session)
    vi.stubGlobal("LanguageModel", {
      availability: async () => "available",
      create,
    })
    const { ask } = await show([builtInModel()])
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
    await ask("cheaper")
    expect(create).toHaveBeenCalledTimes(1)
    expect(copy.destroy).toHaveBeenCalledTimes(2)
    cleanup()
    await waitFor(() => expect(session.destroy).toHaveBeenCalled())
  })

  it("talks to a chat API, and passes its errors on", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          choices: [{ message: { content: "<think>hm</think>\nprice < 100" } }],
        }),
      )
      .mockResolvedValueOnce(new Response("", { status: 503 }))
    vi.stubGlobal("fetch", fetch)
    const url = "http://localhost:11434/v1/chat/completions"
    const { ask } = await show([chatApiModel({ url, model: "qwen3:8b" })])
    await ask("cheap")
    expect(fetch.mock.calls[0]![0]).toBe(url)
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toMatchObject({
      model: "qwen3:8b",
      temperature: 0,
    })
    expect(shown()).toBe("Shoe,Boot")
    await ask("again")
    expect(screen.getByRole("status").textContent).toContain(
      "qwen3:8b answered 503.",
    )
  })
})
