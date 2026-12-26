<script lang="ts">
  /** Side panel with one request's details. */
  import Check from "@lucide/svelte/icons/check"
  import Copy from "@lucide/svelte/icons/copy"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
  } from "#lib/components/ui/sheet/index.js"
  import LogDetail from "./log-detail.svelte"
  import type { RequestLog } from "./logs-data.js"
  import {
    formatDateTime,
    methodStyle,
    sampleResponse,
    statusStyle,
  } from "./logs-format.js"

  let { open = $bindable(), log }: { open: boolean; log?: RequestLog } =
    $props()

  let copied = $state(false)
  let copiedTimer: ReturnType<typeof setTimeout>
  async function copyId({ id }: RequestLog) {
    try {
      await navigator.clipboard.writeText(id)
    } catch {
      return // The browser refused.
    }
    copied = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => (copied = false), 1500)
  }
  // When the panel closes, or goes away with the page.
  $effect(() => {
    void open
    return () => {
      clearTimeout(copiedTimer)
      copied = false
    }
  })

  /** On close, to the row's "…" button: the menu that opened this is gone. */
  function focusRow(event: Event) {
    event.preventDefault()
    document
      .querySelector<HTMLElement>(
        `[data-row-id="${log?.id}"] [aria-haspopup=menu]`,
      )
      ?.focus({ preventScroll: true })
  }
</script>

<Sheet bind:open>
  <SheetContent
    class="flex w-full flex-col gap-0 sm:max-w-lg"
    onCloseAutoFocus={focusRow}
  >
    {#if log}
      <SheetHeader class="border-b">
        <SheetTitle class="flex items-center gap-2">
          <Badge
            variant="outline"
            class={["border-0 font-mono", methodStyle[log.method]]}
          >
            {log.method}
          </Badge>
          <span class="truncate font-mono text-sm">{log.path}</span>
        </SheetTitle>
        <SheetDescription>Request {log.id}</SheetDescription>
      </SheetHeader>
      <div class="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
        <dl class="divide-y">
          <LogDetail label="Request ID">
            <span class="flex items-center justify-end gap-1 font-mono text-xs">
              {log.id}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="size-6"
                aria-label="Copy request ID"
                onclick={() => copyId(log)}
              >
                {#if copied}
                  <Check class="size-3.5" />
                {:else}
                  <Copy class="size-3.5" />
                {/if}
              </Button>
            </span>
          </LogDetail>
          <LogDetail label="Status">
            <span class={["font-medium tabular-nums", statusStyle(log.status)]}>
              {log.status}
            </span>
          </LogDetail>
          <LogDetail label="Latency">
            <span class="tabular-nums">{log.latencyMs} ms</span>
          </LogDetail>
          <LogDetail label="Region">
            <span class="font-mono">{log.region}</span>
          </LogDetail>
          <LogDetail label="User agent">
            <span class="font-mono text-xs">{log.userAgent}</span>
          </LogDetail>
          <LogDetail label="Timestamp">
            <span class="font-mono text-xs tabular-nums">
              {formatDateTime(log.timestamp)}
            </span>
          </LogDetail>
        </dl>
        {#if log.error}
          <p
            role="alert"
            class="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {log.error}
          </p>
        {/if}
        <section class="flex flex-col gap-2">
          <h3
            class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            Response body
          </h3>
          <pre
            class="overflow-x-auto rounded-md border bg-muted/40 p-3 font-mono text-xs">{JSON.stringify(
              sampleResponse(log),
              null,
              2,
            )}</pre>
        </section>
      </div>
    {/if}
  </SheetContent>
</Sheet>
