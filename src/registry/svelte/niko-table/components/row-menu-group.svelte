<script lang="ts">
  /** Actions that belong together. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuGroup } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuGroup } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuGroup> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context" ? ContextMenuGroup : DropdownMenuGroup,
  )
</script>

<Piece {...props} />
