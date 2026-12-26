<script lang="ts">
  /** A heading for the actions under it. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuLabel } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuLabel } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuLabel> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context" ? ContextMenuLabel : DropdownMenuLabel,
  )
</script>

<Piece {...props} />
