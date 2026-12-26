<script lang="ts">
  /** The title, and how all shipments are doing. */
  import { isToday, type Shipment } from "./shipments-data.js"

  let { shipments }: { shipments: Shipment[] } = $props()

  const count = (matches: (shipment: Shipment) => boolean) =>
    shipments.filter(matches).length
  const inTransit = $derived(
    count(
      ({ status }) => status === "in-transit" || status === "out-for-delivery",
    ),
  )
  const deliveredToday = $derived(
    count(({ deliveredAt }) => isToday(deliveredAt)),
  )
  const exceptions = $derived(count(({ status }) => status === "exception"))
</script>

<div class="flex flex-col gap-0.5">
  <h2 class="text-base font-semibold">Shipments</h2>
  <p class="text-sm text-muted-foreground">
    {inTransit} in transit · {deliveredToday} delivered today ·
    <span class={[exceptions > 0 && "text-destructive"]}>
      {exceptions}
      {exceptions === 1 ? "exception" : "exceptions"}
    </span>
  </p>
</div>
