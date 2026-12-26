<script lang="ts" module>
  import type { PaginationState } from "@tanstack/svelte-table"

  /** What the pages below asked for, and how to let the server answer. */
  export const server = { asked: [] as PaginationState[], answer: () => {} }
</script>

<script lang="ts">
  /** 25 people on a server that answers when the test says so. */
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import { columns, people, type Person } from "../helpers"
  import Table from "./Table.svelte"

  let { start = 0 }: { start?: number } = $props()

  // svelte-ignore state_referenced_locally
  let pagination = $state.raw({ pageIndex: start, pageSize: 10 })
  let data = $state.raw<Person[]>([])
  let isFetching = $state(false)

  server.asked = []
  $effect(() => {
    const { pageIndex, pageSize } = pagination
    server.asked.push(pagination)
    isFetching = true
    server.answer = () => {
      data = people(25).slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
      isFetching = false
    }
  })
</script>

<Table
  root={{
    get data() {
      return data
    },
    columns,
    get pagination() {
      return pagination
    },
    onPaginationChange: next => (pagination = next),
    get config() {
      return {
        manualPagination: true,
        pageCount: Math.ceil(25 / pagination.pageSize),
      }
    },
  }}
>
  <DataTablePagination {isFetching} totalCount={25} />
</Table>
