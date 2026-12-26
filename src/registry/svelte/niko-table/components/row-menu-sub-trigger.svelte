<script lang="ts">
  /** The item that opens a `RowMenuSub`. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuSubTrigger } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuSubTrigger } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuSubTrigger> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context"
      ? ContextMenuSubTrigger
      : DropdownMenuSubTrigger,
  )
</script>

<Piece {...props} />
