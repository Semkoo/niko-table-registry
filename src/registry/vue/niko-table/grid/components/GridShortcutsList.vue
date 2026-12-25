<script setup lang="ts">
/** The grid's keys, in groups. */
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import {
  formatShortcutKey,
  GRID_SHORTCUTS,
  useIsMac,
  type GridShortcutGroup,
} from "../config/grid-shortcuts"

withDefaults(
  defineProps<{
    /** Your own list, such as `GRID_SHORTCUTS` with yours added. */
    groups?: readonly GridShortcutGroup[]
  }>(),
  { groups: () => GRID_SHORTCUTS },
)

const isMac = useIsMac()
</script>

<template>
  <div class="space-y-4">
    <div v-for="group in groups" :key="group.category" class="space-y-1.5">
      <div class="text-xs font-medium text-muted-foreground">
        {{ group.category }}
      </div>
      <div
        v-for="shortcut in group.shortcuts"
        :key="shortcut.description"
        class="flex items-center justify-between gap-4 text-sm"
      >
        <span>{{ shortcut.description }}</span>
        <KbdGroup>
          <Kbd v-for="key in shortcut.keys" :key="key">
            {{ formatShortcutKey(key, isMac) }}
          </Kbd>
        </KbdGroup>
      </div>
    </div>
  </div>
</template>
