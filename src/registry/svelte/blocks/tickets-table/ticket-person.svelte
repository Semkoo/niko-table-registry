<script lang="ts">
  /** Initials and a name. */
  import { Avatar, AvatarFallback } from "#lib/components/ui/avatar/index.js"
  import { initials } from "./tickets-format.js"

  let { name }: { name: string } = $props()
</script>

<span class="flex items-center gap-2">
  <Avatar class="size-6">
    <AvatarFallback class="text-[10px]">{initials(name)}</AvatarFallback>
  </Avatar>
  <span class="truncate">{name}</span>
</span>
