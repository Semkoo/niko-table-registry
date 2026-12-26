<script lang="ts" generics="TData extends RowData, TValue">
  /** The two number fields, the slider and the Clear button of a slider filter. */
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import { Slider } from "#lib/components/ui/slider/index.js"
  import { cn } from "#lib/utils.js"
  import { columnTitle } from "../lib/column-title.js"
  import { cleanNumber } from "../lib/slider-range.js"
  import { useSliderFilter } from "../hooks/use-slider-filter.svelte.js"
  import type { DataTableColumn, SliderFilterProps } from "../types.js"

  const ENDS = ["minimum", "maximum"] as const

  let props: SliderFilterProps & { column: DataTableColumn<TData, TValue> } =
    $props()

  const uid = $props.id()
  const descriptionId = `${uid}-description`
  const slider = useSliderFilter(() => props)
  const limits = $derived(slider.limits)
  const title = $derived(
    columnTitle(props.column, props.column.id, props.title),
  )
  const description = $derived(props.column.columnDef.meta?.description)

  // What the fields show: the range, or what is being typed until it is one.
  const typed = $state<(number | null)[]>([...slider.range])
  let last = [...slider.range, !slider.filter]
  $effect.pre(() => {
    const isOff = !slider.filter
    const next = [...slider.range, isOff]
    if (next.every((value, i) => Object.is(value, last[i]))) return
    // An end that changed shows its new value. The other keeps what is typed.
    slider.range.forEach((value, end) => {
      if (isOff || !Object.is(value, last[end])) typed[end] = value
    })
    last = next
  })

  /**
   * A number field gives a number, or `null` while its text is none. Give it
   * `null` back: any other value wipes a "-" that is only the start of one.
   */
  function type(end: number, value: number | null) {
    typed[end] = value
    if (value === null) return
    const next: [number, number] = [...slider.range]
    next[end] = value
    const isInRange =
      end === 0
        ? value >= limits.min && value <= next[1]
        : value <= limits.max && value >= next[0]
    if (isInRange) slider.filter = next
  }

  const thumbs = $derived(
    slider.range.map((value, end) =>
      Number.isNaN(value)
        ? [limits.min, limits.max][end]!
        : Math.min(limits.max, Math.max(limits.min, value)),
    ),
  )
  // The stops as a list, with the thumbs and the top end in it: Bits UI moves a
  // value that is not a stop, which would change the filter by itself.
  const stops = $derived([
    ...Array.from(
      { length: Math.floor((limits.max - limits.min) / limits.step) + 1 },
      (_, i) => cleanNumber(limits.min + i * limits.step),
    ),
    limits.max,
    ...thumbs,
  ])

  function slide([min, max]: number[]) {
    if (min !== undefined && max !== undefined) slider.filter = [min, max]
  }

  function clear() {
    typed.splice(0, 2, limits.min, limits.max)
    slider.filter = undefined
  }

  function nameThumbs(group: HTMLElement) {
    group.querySelectorAll('[role="slider"]').forEach((thumb, end) => {
      thumb.setAttribute("aria-label", `${title} ${ENDS[end]}`)
    })
  }
</script>

<div class="flex flex-col gap-3">
  {#if description}
    <p id={descriptionId} class="max-w-64 text-xs text-muted-foreground">
      {description}
    </p>
  {/if}
  <div class="flex items-center gap-2">
    {#each ENDS as name, end (name)}
      <div class="relative flex-1">
        <Input
          type="number"
          inputmode="decimal"
          aria-label={`${title} ${name} value`}
          aria-describedby={description ? descriptionId : undefined}
          min={limits.min}
          max={limits.max}
          step="any"
          placeholder={String(end === 0 ? limits.min : limits.max)}
          bind:value={() => typed[end], value => type(end, value ?? null)}
          class={cn("h-8 w-full", slider.unit && "pr-8")}
        />
        {#if slider.unit}
          <span
            class="absolute inset-y-0.5 right-0.5 flex items-center rounded-r-md bg-accent px-2 text-sm text-muted-foreground"
          >
            {slider.unit}
          </span>
        {/if}
      </div>
    {/each}
  </div>
  <div
    role="group"
    aria-label={`${title} slider`}
    class="my-1"
    {@attach nameThumbs}
  >
    <Slider
      type="multiple"
      min={limits.min}
      max={limits.max}
      step={stops}
      bind:value={() => thumbs, slide}
    />
  </div>
  <Button
    type="button"
    aria-label={`Clear ${title} filter`}
    variant="outline"
    size="sm"
    onclick={clear}
  >
    Clear
  </Button>
</div>
