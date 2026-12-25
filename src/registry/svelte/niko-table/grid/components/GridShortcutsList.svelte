<script lang="ts">
  /** The grid's keys, in groups. */
  import { Kbd, KbdGroup } from "#lib/components/ui/kbd/index.js"
  import {
    formatShortcutKey,
    GRID_SHORTCUTS,
    useIsMac,
    type GridShortcutGroup,
  } from "../config/grid-shortcuts.svelte.js"

  let {
    groups = GRID_SHORTCUTS,
  }: {
    /** Your own list, such as `GRID_SHORTCUTS` with yours added. */
    groups?: readonly GridShortcutGroup[]
  } = $props()

  const isMac = useIsMac()
</script>

<div class="space-y-4">
  {#each groups as group, index (index)}
    <div class="space-y-1.5">
      <div class="text-xs font-medium text-muted-foreground">
        {group.category}
      </div>
      {#each group.shortcuts as shortcut, index (index)}
        <div class="flex items-center justify-between gap-4 text-sm">
          <span>{shortcut.description}</span>
          <KbdGroup>
            {#each shortcut.keys as key, index (index)}
              <Kbd>{formatShortcutKey(key, isMac.current)}</Kbd>
            {/each}
          </KbdGroup>
        </div>
      {/each}
    </div>
  {/each}
</div>
