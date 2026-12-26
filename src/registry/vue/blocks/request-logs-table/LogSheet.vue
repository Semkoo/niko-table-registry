<script setup lang="ts">
/** Side panel with one request's details. */
import { useClipboard } from "@vueuse/core"
import { Check, Copy } from "@lucide/vue"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import LogDetail from "./LogDetail.vue"
import type { RequestLog } from "./logs-data"
import {
  formatDateTime,
  methodStyle,
  sampleResponse,
  statusStyle,
} from "./logs-format"

const props = defineProps<{ log?: RequestLog }>()
const open = defineModel<boolean>("open", { required: true })

const { copy, copied } = useClipboard()

/** On close, to the row's "…" button: the menu that opened this is gone. */
function focusRow(event: Event) {
  event.preventDefault()
  document
    .querySelector<HTMLElement>(
      `[data-row-id="${props.log?.id}"] [aria-haspopup=menu]`,
    )
    ?.focus({ preventScroll: true })
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      class="flex w-full flex-col gap-0 sm:max-w-lg"
      @close-auto-focus="focusRow"
    >
      <template v-if="log">
        <SheetHeader class="border-b">
          <SheetTitle class="flex items-center gap-2">
            <Badge
              variant="outline"
              :class="['border-0 font-mono', methodStyle[log.method]]"
              >{{ log.method }}</Badge
            >
            <span class="truncate font-mono text-sm">{{ log.path }}</span>
          </SheetTitle>
          <SheetDescription>Request {{ log.id }}</SheetDescription>
        </SheetHeader>

        <div class="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          <dl class="divide-y">
            <LogDetail label="Request ID">
              <span
                class="flex items-center justify-end gap-1 font-mono text-xs"
              >
                {{ log.id }}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="size-6"
                  aria-label="Copy request ID"
                  @click="copy(log.id)"
                >
                  <Check v-if="copied" class="size-3.5" />
                  <Copy v-else class="size-3.5" />
                </Button>
              </span>
            </LogDetail>
            <LogDetail label="Status">
              <span
                :class="['font-medium tabular-nums', statusStyle(log.status)]"
                >{{ log.status }}</span
              >
            </LogDetail>
            <LogDetail label="Latency">
              <span class="tabular-nums">{{ log.latencyMs }} ms</span>
            </LogDetail>
            <LogDetail label="Region">
              <span class="font-mono">{{ log.region }}</span>
            </LogDetail>
            <LogDetail label="User agent">
              <span class="font-mono text-xs">{{ log.userAgent }}</span>
            </LogDetail>
            <LogDetail label="Timestamp">
              <span class="font-mono text-xs tabular-nums">{{
                formatDateTime(log.timestamp)
              }}</span>
            </LogDetail>
          </dl>

          <p
            v-if="log.error"
            role="alert"
            class="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {{ log.error }}
          </p>

          <section class="flex flex-col gap-2">
            <h3
              class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              Response body
            </h3>
            <pre
              class="overflow-x-auto rounded-md border bg-muted/40 p-3 font-mono text-xs"
              >{{ JSON.stringify(sampleResponse(log), null, 2) }}</pre>
          </section>
        </div>
      </template>
    </SheetContent>
  </Sheet>
</template>
