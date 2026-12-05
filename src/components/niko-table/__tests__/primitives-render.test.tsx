/**
 * Triggers take a `render` element (the Base UI spelling) in every base: the
 * element becomes the trigger instead of being nested inside a second button.
 * Runs against the source primitives (Base UI) and, in the `radix` Vitest
 * project (vitest.config.ts), against the Radix build's primitives
 * (registry-radix, `render` -> `asChild`) on stock shadcn Radix components.
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"
import { Button } from "@/components/niko-table/primitives/button"
import { Checkbox } from "@/components/niko-table/primitives/checkbox"
import {
  Command,
  CommandInput,
  CommandList,
} from "@/components/niko-table/primitives/command"
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/niko-table/primitives/context-menu"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/niko-table/primitives/dialog"
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/niko-table/primitives/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/niko-table/primitives/popover"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/niko-table/primitives/sheet"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/niko-table/primitives/tooltip"

afterEach(cleanup)

describe("primitive triggers take render", () => {
  it("renders the given element as the trigger", async () => {
    render(
      <Popover>
        <PopoverTrigger render={<Button />}>Open</PopoverTrigger>
        <PopoverContent>Body</PopoverContent>
      </Popover>,
    )
    expect(document.querySelector("button button")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Open" }))
    expect(screen.getByText("Body")).toBeTruthy()
  })

  it("keeps the label of an element that brings its own", () => {
    render(
      <Popover>
        <PopoverTrigger render={<Button>Columns</Button>} />
        <PopoverContent>Body</PopoverContent>
      </Popover>,
    )
    expect(document.querySelector("button button")).toBeNull()
    expect(screen.getByRole("button", { name: "Columns" })).toBeTruthy()
  })

  it("opens a popover whose trigger also has a tooltip", async () => {
    render(
      <TooltipProvider>
        <Popover>
          <Tooltip>
            <TooltipTrigger render={<PopoverTrigger render={<Button />} />}>
              Open
            </TooltipTrigger>
            <TooltipContent>Hint</TooltipContent>
          </Tooltip>
          <PopoverContent>Body</PopoverContent>
        </Popover>
      </TooltipProvider>,
    )
    expect(document.querySelector("button button")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Open" }))
    expect(screen.getByText("Body")).toBeTruthy()
  })

  it("renders the element of every overlay trigger and close", () => {
    render(
      <>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button />}>Menu</DropdownMenuTrigger>
        </DropdownMenu>
        <ContextMenu>
          <ContextMenuTrigger render={<div data-testid="area" />}>
            Area
          </ContextMenuTrigger>
        </ContextMenu>
        <Dialog>
          <DialogTrigger render={<Button />}>Dialog</DialogTrigger>
        </Dialog>
        <Dialog open>
          <DialogContent showCloseButton={false}>
            <DialogTitle>Dialog title</DialogTitle>
            <DialogClose render={<Button />}>Done</DialogClose>
          </DialogContent>
        </Dialog>
        <Sheet open>
          <SheetContent showCloseButton={false}>
            <SheetTitle>Sheet title</SheetTitle>
            <SheetClose render={<Button />}>Close sheet</SheetClose>
          </SheetContent>
        </Sheet>
      </>,
    )
    expect(document.querySelector("button button")).toBeNull()
    for (const name of ["Menu", "Dialog", "Done", "Close sheet"])
      expect(screen.getByRole("button", { name, hidden: true })).toBeTruthy()
    // The element is the trigger itself, not wrapped in another one.
    const area = screen.getByTestId("area")
    expect(area.dataset.slot).toBe("context-menu-trigger")
    expect(area.textContent).toBe("Area")
  })
})

describe("checkbox takes indeterminate", () => {
  it("shows the partly checked state", () => {
    render(<Checkbox checked={false} indeterminate aria-label="Select all" />)
    expect(
      screen
        .getByRole("checkbox", { name: "Select all" })
        .getAttribute("aria-checked"),
    ).toBe("mixed")
  })

  it("follows checked when not indeterminate", () => {
    render(<Checkbox checked indeterminate={false} aria-label="Select all" />)
    expect(
      screen
        .getByRole("checkbox", { name: "Select all" })
        .getAttribute("aria-checked"),
    ).toBe("true")
  })
})

// cmdk points the input's aria-labelledby at its own, empty label; an
// empty labelledby falls through to aria-label (accname 1.2), which jsdom's
// name lookup doesn't do yet, so these read the attribute.
describe("command input", () => {
  it("is named by its placeholder", () => {
    render(
      <Command>
        <CommandInput placeholder="Category" />
        <CommandList />
      </Command>,
    )
    expect(screen.getByRole("combobox").getAttribute("aria-label")).toBe(
      "Category",
    )
  })

  it("keeps a name it is given", () => {
    render(
      <Command>
        <CommandInput placeholder="Search..." aria-label="Search columns" />
        <CommandList />
      </Command>,
    )
    expect(screen.getByRole("combobox").getAttribute("aria-label")).toBe(
      "Search columns",
    )
  })
})
