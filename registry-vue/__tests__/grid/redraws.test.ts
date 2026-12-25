/** A move of the active cell must cost the same in a table of any size. */
import { cleanup, fireEvent } from "@testing-library/vue"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { defineComponent, h, nextTick, onUpdated } from "vue"
import { gridRows, mountGrid } from "./grid-helpers"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridCrossHighlight from "@/components/niko-table/grid/components/DataGridCrossHighlight.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGridMove from "@/components/niko-table/grid/components/DataGridMove.vue"
import { useGridCell } from "@/components/niko-table/grid/lib/use-grid-cell"

afterEach(cleanup)

let shells: string[] = []
let contents: string[] = []
beforeEach(() => {
  shells = []
  contents = []
})
const reset = () => {
  shells = []
  contents = []
}

/** The real cell, and which one it was that drew again. */
const CountedCell = defineComponent({
  props: {
    row: { type: Object, required: true },
    columnId: { type: String, required: true },
  },
  setup(props, { slots }) {
    return () =>
      h(
        DataGridCell,
        {
          ...(props as { row: { id: string }; columnId: string }),
          onVnodeUpdated: () => {
            shells.push(`${props.row.id}:${props.columnId}`)
          },
        },
        slots,
      )
  },
})
const CountedText = defineComponent({
  setup(_, { attrs }) {
    const { rowId, columnId, isFocused, isSelected, isEditing, cell } =
      useGridCell()
    onUpdated(() => contents.push(`${rowId.value}:${columnId.value}`))
    return () => {
      // Reads what a cell of one's own reads.
      void [isFocused.value, isSelected.value, isEditing.value, cell.value]
      return h(GridTextCell, attrs as { resolveCell: never })
    }
  },
})

const mountCounted = () =>
  mountGrid({
    rows: gridRows(40),
    cell: `<CountedText :resolve-cell="resolveCell" />`,
    pieces: `<DataGridClipboard :resolve-cell="resolveCell" /><DataGridFillHandle /><DataGridMove /><DataGridCrossHighlight />`,
    components: {
      DataGridCell: CountedCell,
      CountedText,
      DataGridClipboard,
      DataGridCrossHighlight,
      DataGridFillHandle,
      DataGridMove,
    },
  })

describe("what draws again", () => {
  it("is two cells when the active cell moves", async () => {
    const { click, press } = mountCounted()
    await click("r3:a")
    reset()
    await click("r10:b")
    expect(contents.toSorted()).toEqual(["r10:b", "r3:a"])
    reset()
    await press("ArrowDown")
    expect(contents.toSorted()).toEqual(["r10:b", "r11:b"])
    expect(shells.length).toBeLessThanOrEqual(2)
  })

  it("is one cell while one types, and one when it is saved", async () => {
    const { click, press, input, grid } = mountCounted()
    await click("r3:a")
    reset()
    await press("x")
    expect(contents).toEqual(["r3:a"])
    reset()
    await fireEvent.update(input("r3:a")!, "xy")
    await fireEvent.update(input("r3:a")!, "xyz")
    expect([contents, shells]).toEqual([[], []])
    await fireEvent.keyDown(input("r3:a")!, { key: "Escape" })
    reset()
    grid.setCell("r5", "a", { raw: "new", value: "new", status: "valid" })
    await nextTick()
    await nextTick()
    expect(contents).toEqual(["r5:a"])
  })

  it("is only what a growing selection takes in", async () => {
    const { click, press } = mountCounted()
    await click("r0:a")
    await click("r20:b", { shiftKey: true })
    reset()
    await press("ArrowDown", { shiftKey: true })
    // The new row, and the cell that was active.
    expect(contents.toSorted()).toEqual(["r20:b", "r21:a", "r21:b"])
  })
})
