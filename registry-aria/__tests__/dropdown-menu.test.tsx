/**
 * The React Aria build's menu parts outside a menu: a column's standalone
 * date and range filters render the menu's own options (group, label,
 * separator, panel) in a popover. React Aria's collection parts throw there,
 * so these must fall back to plain markup, and still be menu nodes inside a
 * menu.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPanel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/niko-table/primitives/dropdown-menu"

afterEach(cleanup)

const parts = (
  <>
    <DropdownMenuSeparator />
    <DropdownMenuGroup>
      <DropdownMenuLabel>Created</DropdownMenuLabel>
      <DropdownMenuPanel>
        <button type="button">Clear</button>
        {/* A popover's options inside a panel are plain markup again. */}
        <DropdownMenuSeparator />
      </DropdownMenuPanel>
    </DropdownMenuGroup>
  </>
)

describe("dropdown-menu parts", () => {
  it("render as plain markup outside a menu", () => {
    render(parts)
    expect(screen.getByRole("group").textContent).toContain("Created")
    expect(screen.getAllByRole("separator")).toHaveLength(2)
    expect(screen.getByText("Created").className).toContain(
      "text-muted-foreground",
    )
    screen.getByRole("button", { name: "Clear" })
  })

  it("stay menu nodes inside a menu", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Sort</DropdownMenuItem>
          {parts}
        </DropdownMenuContent>
      </DropdownMenu>,
    )
    const menu = screen.getByRole("menu")
    expect(menu.textContent).toContain("Sort")
    expect(menu.textContent).toContain("Created")
    // The label is the menu section's header, not plain markup.
    expect(menu.querySelector("header")?.textContent).toBe("Created")
    screen.getByRole("button", { name: "Clear" })
  })
})
