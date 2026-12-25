<script lang="ts">
  import {
    useDataTable,
    useDataTableFlash,
    useDataTableScroll,
  } from "#lib/components/niko-table/lib/use-data-table.svelte.js"
  import { flashApi } from "../helpers"

  Object.assign(flashApi, {
    ...useDataTableFlash(),
    ...useDataTableScroll(),
    registerRowScroller: useDataTable().registerRowScroller,
  })
</script>
