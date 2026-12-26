<script lang="ts">
  /** The title, and how many people are in or invited. Buttons go inside. */
  import type { Snippet } from "svelte"
  import type { Member } from "./team-data.js"

  let { members, children }: { members: Member[]; children?: Snippet } =
    $props()

  const pending = $derived(
    members.filter(({ status }) => status === "invited").length,
  )
  const joined = $derived(members.length - pending)
</script>

<div class="flex flex-wrap items-start justify-between gap-3">
  <div class="flex flex-col gap-0.5">
    <h2 class="text-base font-semibold">Members</h2>
    <p class="text-sm text-muted-foreground">
      {joined}
      {joined === 1 ? "member" : "members"} ·
      <span class={[pending > 0 && "text-warning"]}>
        {pending} pending {pending === 1 ? "invite" : "invites"}
      </span>
    </p>
  </div>
  {@render children?.()}
</div>
