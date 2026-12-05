/**
 * The UI SDK build's four converting primitives, on recording stand-ins for
 * UI SDK's shadcn components (__tests__/ui). Runs in the `ui-sdk` Vitest
 * project (vitest.config.ts) with TZ=America/New_York, where `new
 * Date("2026-10-20")` would be the 19th, so a day shift fails here.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Calendar } from "@/components/niko-table/primitives/calendar"
import { Checkbox } from "@/components/niko-table/primitives/checkbox"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
} from "@/components/niko-table/primitives/command"
import { ContextMenuContent } from "@/components/niko-table/primitives/context-menu"
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/niko-table/primitives/dropdown-menu"
import { PopoverContent } from "@/components/niko-table/primitives/popover"
import { Select } from "@/components/niko-table/primitives/select"
import {
  Tooltip,
  TooltipProvider,
} from "@/components/niko-table/primitives/tooltip"
import { lastProps, received } from "./ui/recorder"

afterEach(() => {
  cleanup()
  for (const name of Object.keys(received)) delete received[name]
})

const parts = (date: Date) => [
  date.getFullYear(),
  date.getMonth() + 1,
  date.getDate(),
  date.getHours(),
]

describe("Calendar", () => {
  it("runs in a zone west of UTC", () => {
    expect(new Date(2026, 9, 20).getTimezoneOffset()).toBeGreaterThan(0)
  })

  it("single: Date in, ISO day out, and back without a shift", () => {
    const onSelect = vi.fn()
    render(
      <Calendar
        mode="single"
        selected={new Date(2026, 9, 20)}
        defaultMonth={new Date(2026, 9, 20)}
        onSelect={onSelect}
      />,
    )
    const props = lastProps("Calendar")
    expect(props).toMatchObject({
      mode: "single",
      value: "2026-10-20",
      defaultMonth: "2026-10",
      deselectable: true,
    })
    const onValueChange = props.onValueChange as (value: unknown) => void
    onValueChange("2026-10-21")
    expect(parts(onSelect.mock.calls[0][0])).toEqual([2026, 10, 21, 0])
    onValueChange(null)
    expect(onSelect).toHaveBeenLastCalledWith(undefined)
  })

  it("single: no selection is null", () => {
    render(<Calendar mode="single" />)
    expect(lastProps("Calendar").value).toBeNull()
  })

  it("range: { from, to } in, [start, end] out, and back", () => {
    const onSelect = vi.fn()
    render(
      <Calendar
        mode="range"
        selected={{ from: new Date(2026, 9, 12), to: new Date(2026, 9, 16) }}
        onSelect={onSelect}
      />,
    )
    const props = lastProps("Calendar")
    expect(props).toMatchObject({
      mode: "range",
      value: ["2026-10-12", "2026-10-16"],
    })
    const onValueChange = props.onValueChange as (value: unknown) => void
    onValueChange(["2026-11-01", "2026-11-03"])
    const range = onSelect.mock.calls[0][0]
    expect(parts(range.from)).toEqual([2026, 11, 1, 0])
    expect(parts(range.to)).toEqual([2026, 11, 3, 0])
    onValueChange(null)
    expect(onSelect).toHaveBeenLastCalledWith(undefined)
  })

  it("range: an open range is no selection", () => {
    render(<Calendar mode="range" selected={{ from: new Date(2026, 9, 12) }} />)
    expect(lastProps("Calendar").value).toBeNull()
  })
})

describe("Select", () => {
  it("turns an items record into a { value, label } list", () => {
    render(<Select items={{ asc: "Asc", desc: "Desc" }} />)
    expect(lastProps("Select").items).toEqual([
      { value: "asc", label: "Asc" },
      { value: "desc", label: "Desc" },
    ])
  })

  it("copies a readonly list into a mutable one", () => {
    const items = Object.freeze([{ value: "true", label: "True" }] as const)
    render(<Select items={items} />)
    const list = lastProps("Select").items
    expect(list).toEqual([{ value: "true", label: "True" }])
    expect(Object.isFrozen(list)).toBe(false)
  })

  it("passes string | null to onValueChange", () => {
    const onValueChange = vi.fn()
    render(<Select value="a" onValueChange={onValueChange} />)
    const props = lastProps("Select")
    expect(props.value).toBe("a")
    const change = props.onValueChange as (value: string | null) => void
    change("b")
    change(null)
    expect(onValueChange.mock.calls).toEqual([["b"], [null]])
  })
})

describe("Command", () => {
  it("moves CommandInput value / onValueChange to query / onQueryChange", () => {
    const onValueChange = vi.fn()
    render(
      <Command>
        <>
          <CommandInput
            placeholder="Search"
            value="ab"
            onValueChange={onValueChange}
          />
        </>
      </Command>,
    )
    const root = lastProps("Command")
    expect(root.query).toBe("ab")
    ;(root.onQueryChange as (query: string) => void)("abc")
    expect(onValueChange).toHaveBeenCalledWith("abc")
    const input = lastProps("CommandInput")
    expect(input.placeholder).toBe("Search")
    expect(input).not.toHaveProperty("value")
    expect(input).not.toHaveProperty("onValueChange")
  })

  it("leaves the query uncontrolled without a value", () => {
    render(
      <Command>
        <CommandInput />
      </Command>,
    )
    expect(lastProps("Command")).not.toHaveProperty("query")
  })

  it("maps shouldFilter={false} to filter={false}", () => {
    render(<Command shouldFilter={false} />)
    expect(lastProps("Command").filter).toBe(false)
    render(<Command />)
    expect(lastProps("Command")).not.toHaveProperty("filter")
  })

  it("calls onSelect with the item's value, not the event", () => {
    const onSelect = vi.fn()
    render(
      <CommandItem value="status" keywords={["state"]} onSelect={onSelect}>
        Status
      </CommandItem>,
    )
    const item = lastProps("CommandItem")
    expect(item.keywords).toEqual(["status", "state"])
    ;(item.onSelect as (event: Event) => void)(new Event("click"))
    expect(onSelect).toHaveBeenCalledWith("status")
  })

  it("falls back to the item's text, as cmdk does", () => {
    const onSelect = vi.fn()
    render(
      <CommandItem onSelect={onSelect}>
        <span> Due date </span>
      </CommandItem>,
    )
    ;(lastProps("CommandItem").onSelect as (event: Event) => void)(
      new Event("click"),
    )
    expect(onSelect).toHaveBeenCalledWith("Due date")
  })

  it("hides the built-in check through shadcn's command-shortcut slot", () => {
    const { container } = render(<CommandItem>Status</CommandItem>)
    expect(container.lastElementChild?.getAttribute("data-slot")).toBe(
      "command-shortcut",
    )
    expect(lastProps("CommandItem").className).toBeUndefined()
  })

  it("leaves no gap for the empty message while items match", () => {
    render(<CommandEmpty className="text-xs" />)
    expect(lastProps("CommandEmpty").className).toBe("empty:py-0 text-xs")
  })
})

describe("PopoverContent", () => {
  it("holds the closed style until it unmounts", () => {
    render(<PopoverContent className="w-60" />)
    expect(lastProps("PopoverContent").className).toBe(
      "data-closed:fill-mode-forwards w-60",
    )
  })

  it("renders into the body, out of a table cell", () => {
    render(<PopoverContent />)
    expect(lastProps("PopoverContent").container).toBe(document.body)
  })
})

describe("DropdownMenu parts", () => {
  const parts = (
    <DropdownMenuGroup className="g" aria-label="Filter">
      <DropdownMenuLabel className="l" id="date-label">
        Date
      </DropdownMenuLabel>
      <DropdownMenuSeparator data-testid="sep" />
    </DropdownMenuGroup>
  )

  it("use UI SDK's parts inside a menu", () => {
    render(<DropdownMenu>{parts}</DropdownMenu>)
    expect(received.DropdownMenuGroup).toHaveLength(1)
    expect(received.DropdownMenuLabel).toHaveLength(1)
    expect(received.DropdownMenuSeparator).toHaveLength(1)
  })

  it("render plain markup outside a menu, where UI SDK's would throw", () => {
    render(parts)
    expect(received.DropdownMenuGroup).toBeUndefined()
    expect(received.DropdownMenuLabel).toBeUndefined()
    expect(received.DropdownMenuSeparator).toBeUndefined()
    expect(screen.getByRole("group", { name: "Filter" }).className).toBe("g")
    expect(screen.getByText("Date").className).toContain("l")
    expect(screen.getByText("Date").id).toBe("date-label")
    expect(screen.getByRole("separator").dataset.testid).toBe("sep")
  })
})

describe("ContextMenuContent", () => {
  it("renders into the body, out of the table", () => {
    render(<ContextMenuContent />)
    expect(lastProps("ContextMenuContent").container).toBe(document.body)
  })

  it("keeps a container the caller gives", () => {
    const container = document.createElement("div")
    render(<ContextMenuContent container={container} />)
    expect(lastProps("ContextMenuContent").container).toBe(container)
  })
})

describe("Tooltip", () => {
  it("takes the provider's delay", () => {
    render(
      <TooltipProvider delay={700}>
        <Tooltip />
      </TooltipProvider>,
    )
    expect(lastProps("Tooltip").delay).toBe(700)
  })

  it("accepts Radix's delayDuration on the provider", () => {
    render(
      <TooltipProvider delayDuration={300}>
        <Tooltip />
      </TooltipProvider>,
    )
    expect(lastProps("Tooltip").delay).toBe(300)
  })

  it("prefers the tooltip's own delay", () => {
    render(
      <TooltipProvider delay={700}>
        <Tooltip delay={100} />
      </TooltipProvider>,
    )
    expect(lastProps("Tooltip").delay).toBe(100)
  })

  it("leaves delay to shadcn's default without a provider", () => {
    render(<Tooltip />)
    expect(lastProps("Tooltip")).not.toHaveProperty("delay")
  })
})

describe("Checkbox", () => {
  it('turns indeterminate into checked="indeterminate"', () => {
    render(<Checkbox checked={false} indeterminate aria-label="All" />)
    expect(lastProps("Checkbox").checked).toBe("indeterminate")
    expect(lastProps("Checkbox")).not.toHaveProperty("indeterminate")
  })

  it("passes checked through otherwise", () => {
    render(<Checkbox checked aria-label="All" />)
    expect(lastProps("Checkbox").checked).toBe(true)
  })
})
