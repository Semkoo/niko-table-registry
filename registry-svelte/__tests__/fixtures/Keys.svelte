<script lang="ts">
  import { useKeyboardShortcuts } from "#lib/components/niko-table/hooks/use-keyboard-shortcuts.js"

  let {
    onF,
    onShiftF,
    isOpen = false,
  }: { onF: () => void; onShiftF: () => void; isOpen?: boolean } = $props()

  useKeyboardShortcuts(() => [
    { key: "f", onTrigger: onF, condition: () => !isOpen },
    { key: "f", requireShift: true, onTrigger: onShiftF },
  ])
</script>

<input />
<button type="button" onkeydown={event => event.preventDefault()}>Mine</button>
<ul role="menu"><li tabindex="-1" role="menuitem">Item</li></ul>
