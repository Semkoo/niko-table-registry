import { defineComponent, nextTick, ref } from "vue"
import { expect, it, vi } from "vitest"
import { fireEvent, render } from "@testing-library/vue"
import { useKeyboardShortcuts } from "@/components/niko-table/lib/use-keyboard-shortcuts"

it("rests while KeepAlive keeps its page out of view", async () => {
  const onTrigger = vi.fn()
  const Page = defineComponent({
    setup: () => useKeyboardShortcuts(() => [{ key: "f", onTrigger }]),
    template: "<p>Page</p>",
  })
  const isShown = ref(true)
  render({
    components: { Page },
    setup: () => ({ isShown }),
    template: `<KeepAlive><Page v-if="isShown" /></KeepAlive>`,
  })
  const press = () => fireEvent.keyDown(document.body, { key: "f" })
  await press()
  expect(onTrigger).toHaveBeenCalledTimes(1)
  isShown.value = false
  await nextTick()
  await press()
  expect(onTrigger).toHaveBeenCalledTimes(1)
  isShown.value = true
  await nextTick()
  await press()
  expect(onTrigger).toHaveBeenCalledTimes(2)
})

it("leaves a letter to the list or the select it is typed in", async () => {
  const onTrigger = vi.fn()
  const { getByRole } = render({
    setup: () => useKeyboardShortcuts(() => [{ key: "f", onTrigger }]),
    template: `<button data-slot="select-trigger">Month</button>
      <div role="listbox"><div role="option" tabindex="-1">February</div></div>`,
  })
  await fireEvent.keyDown(getByRole("button"), { key: "f" })
  await fireEvent.keyDown(getByRole("option"), { key: "f" })
  expect(onTrigger).not.toHaveBeenCalled()
})
