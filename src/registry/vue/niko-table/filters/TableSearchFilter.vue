<script setup lang="ts" generic="TData extends RowData">
/**
 * The search box. The table holds the search; `v-model` keeps a ref of yours
 * equal to it, both ways.
 */
import {
  computed,
  nextTick,
  onUnmounted,
  ref,
  watch,
  type HTMLAttributes,
} from "vue"
import { LoaderCircle, Search, X } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { getSearchText, withSearchText } from "../lib/data-table"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableInstance, TableSearchFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    TableSearchFilterProps & {
      class?: HTMLAttributes["class"]
      table: DataTableInstance<TData>
    }
  >(),
  {
    modelValue: undefined,
    placeholder: "Search...",
    showClearButton: true,
    debounceMs: 0,
    isSearching: undefined,
  },
)
const emit = defineEmits<{ "update:modelValue": [text: string] }>()

useTableFeature()

const tableText = computed(() =>
  getSearchText(props.table.atoms.globalFilter?.get()),
)
// What was typed, until the table has it: searching many rows takes a moment,
// and the letter should not wait for that.
const typed = ref<string>()
const text = computed(() => typed.value ?? tableText.value)

/** How long an owner of the table's search may take to pass it back. */
const OWNER_TIMEOUT = 2000

let timer: ReturnType<typeof setTimeout> | undefined
function stopWaiting() {
  clearTimeout(timer)
  timer = undefined
}

/** What was sent and the table does not keep yet, oldest first. */
let sent: string[] = []
/** What the table showed before that. */
let before = ""
let giveUp: ReturnType<typeof setTimeout> | undefined
function stopAsking() {
  clearTimeout(giveUp)
  sent = []
}
function showTable() {
  stopAsking()
  // Not over a letter that is still to be sent.
  if (timer === undefined) typed.value = undefined
}
/**
 * The table shows a new search at once, and a tick later the owner's again if
 * that has not taken it yet.
 */
async function checkKept(value: string) {
  await nextTick()
  await nextTick()
  if (sent.at(-1) === value && tableText.value === value) showTable()
}
onUnmounted(() => {
  stopWaiting()
  stopAsking()
})

function setSearch(value: string) {
  stopWaiting()
  // The filter now, not when the letter was typed: its rules may be new.
  const filter = props.table.atoms.globalFilter?.get()
  props.table.setGlobalFilter(withSearchText(filter, value))
}

function search(value: string) {
  if (!sent.length) before = tableText.value
  sent.push(value)
  clearTimeout(giveUp)
  giveUp = setTimeout(showTable, OWNER_TIMEOUT)
  setSearch(value)
  void checkKept(value)
}

function type(value: string | number) {
  const letters = String(value)
  typed.value = letters
  stopWaiting()
  timer = setTimeout(() => search(letters), props.debounceMs)
}

function clear() {
  typed.value = ""
  search("")
}

function follow(owner = "") {
  stopAsking()
  typed.value = undefined
  setSearch(owner)
}

// The owner's text, at the start and when it changes.
watch(
  () => props.modelValue,
  (value, last) => {
    // Never bound. Once bound, `undefined` is no search.
    if (value === undefined && last === undefined) return
    if ((value ?? "") !== tableText.value) follow(value)
  },
  { immediate: true },
)

// The table has a new search: show it, also when it was set elsewhere (the URL,
// a reset button). Not when it is one of ours and a letter came since.
watch(tableText, value => {
  if (value !== (props.modelValue ?? "")) {
    emit("update:modelValue", value)
    // An owner that keeps another text wins. Not over a letter typed since:
    // that one is sent, and compared, next.
    void nextTick(() => {
      const kept = props.modelValue
      if (kept === undefined || timer !== undefined) return
      if (value === tableText.value && kept !== value) follow(kept)
    })
  }
  // Ours, or the old one while its owner takes its time.
  if (sent.length && (value === before || sent.includes(value))) {
    if (value === sent.at(-1)) void checkKept(value)
    else before = value
    return
  }
  stopWaiting()
  showTable()
})
</script>

<template>
  <div
    :class="cn('relative flex flex-1 items-center', props.class)"
    role="search"
  >
    <LoaderCircle
      v-if="isSearching"
      class="absolute left-3 h-4 w-4 text-muted-foreground motion-safe:animate-spin"
      aria-hidden="true"
    />
    <Search
      v-else
      class="absolute left-3 h-4 w-4 text-muted-foreground"
      aria-hidden="true"
    />
    <span v-if="isSearching !== undefined" role="status" class="sr-only">
      {{ isSearching ? "Searching" : "" }}
    </span>
    <Input
      :placeholder="placeholder"
      :model-value="text"
      class="pr-9 pl-9"
      aria-label="Search table"
      @update:model-value="type"
    />
    <Button
      v-if="text && showClearButton"
      variant="ghost"
      size="sm"
      class="absolute right-1 h-7 w-7 p-0 hover:bg-muted"
      type="button"
      aria-label="Clear search"
      @click="clear"
    >
      <X class="h-3 w-3" aria-hidden="true" />
    </Button>
  </div>
</template>
