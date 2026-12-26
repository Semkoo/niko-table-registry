<script lang="ts">
  import { columns, people } from "../helpers"
  import Paged from "./Paged.svelte"

  const root = { data: people(25), columns }
</script>

<Paged {root} />
<Paged {root} />
