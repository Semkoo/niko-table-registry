<script lang="ts">
  import {
    useDataTable,
    useDataTableFlash,
    useDataTableScroll,
  } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { rootApi } from "../helpers"

  const { registerRowScroller, toggleRowSelection } = useDataTable()
  Object.assign(rootApi, {
    ...useDataTableFlash(),
    ...useDataTableScroll(),
    registerRowScroller,
    toggleRowSelection,
  })
</script>
