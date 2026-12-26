<script lang="ts">
  /** A line between actions. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuSeparator } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuSeparator } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuSeparator> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context"
      ? ContextMenuSeparator
      : DropdownMenuSeparator,
  )
</script>

<Piece {...props} />
