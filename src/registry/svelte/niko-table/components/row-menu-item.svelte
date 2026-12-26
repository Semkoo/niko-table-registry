<script lang="ts">
  /** One action. Pass `onSelect`; takes `variant`, `inset` and `disabled`. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuItem } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuItem } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuItem> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context" ? ContextMenuItem : DropdownMenuItem,
  )
</script>

<Piece {...props} />
