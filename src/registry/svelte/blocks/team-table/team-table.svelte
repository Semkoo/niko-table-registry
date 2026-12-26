<script lang="ts">
  import { onMount } from "svelte"
  import { MediaQuery } from "svelte/reactivity"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import SearchX from "@lucide/svelte/icons/search-x"
  import ShieldCheck from "@lucide/svelte/icons/shield-check"
  import ShieldOff from "@lucide/svelte/icons/shield-off"
  import Users from "@lucide/svelte/icons/users"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/row-menu-separator.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { Avatar, AvatarFallback } from "#lib/components/ui/avatar/index.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import InviteMemberDialog, {
    type NewMember,
  } from "./invite-member-dialog.svelte"
  import MemberRoleSub from "./row-actions/member-role-sub.svelte"
  import RemoveMemberItem from "./row-actions/remove-member-item.svelte"
  import ResendInviteItem from "./row-actions/resend-invite-item.svelte"
  import ToggleSuspendedItem from "./row-actions/toggle-suspended-item.svelte"
  import { columns } from "./team-columns.js"
  import { members as sampleMembers, NOW, type Member } from "./team-data.js"
  import {
    formatJoined,
    formatLastActive,
    initials,
    statusDot,
  } from "./team-format.js"
  import TeamHeader from "./team-header.svelte"
  import TeamSelectionBar from "./team-selection-bar.svelte"

  let members = $state.raw(sampleMembers)
  let lastAction = $state("")

  /**
   * The member and the row menu stay in view while the rest scrolls. A phone
   * pins only the menu: with both there is no room for the other columns.
   */
  const wide = new MediaQuery("min-width: 640px", true)
  // The first render is the server's: it does not know the screen.
  let isMounted = $state(false)
  onMount(() => {
    isMounted = true
  })
  const isWide = $derived(!isMounted || wide.current)
  const pinning = $derived({
    start: isWide ? ["member"] : [],
    end: ["actions"],
  })

  function update(id: string, change: Partial<Member>) {
    members = members.map(member =>
      member.id === id ? { ...member, ...change } : member,
    )
  }

  function setRole({ id, name }: Member, role: Member["role"]) {
    update(id, { role })
    lastAction = `${name} is now ${role}`
  }

  function resendInvite({ id, name }: Member) {
    update(id, { joinedAt: NOW })
    lastAction = `Invite resent to ${name}`
  }

  function toggleSuspended({ id, name, status }: Member) {
    const isSuspended = status === "suspended"
    update(id, { status: isSuspended ? "active" : "suspended" })
    lastAction = `${name} ${isSuspended ? "reactivated" : "suspended"}`
  }

  function remove(removed: Member[]) {
    const ids = removed.map(({ id }) => id)
    members = members.filter(({ id }) => !ids.includes(id))
    lastAction = `Removed ${removed.length === 1 ? removed[0]?.name : `${removed.length} members`}`
  }

  let invites = 0
  function invite(member: NewMember) {
    members = [
      {
        ...member,
        id: `mem-new-${++invites}`,
        status: "invited",
        teams: [],
        lastActive: null,
        twoFactor: false,
        joinedAt: NOW,
      },
      ...members,
    ]
    lastAction = `Invite sent to ${member.email}`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <MemberRoleSub onSelect={setRole} />
  <ResendInviteItem onSelect={resendInvite} />
  <ToggleSuspendedItem onSelect={toggleSuspended} />
  <RowMenuSeparator />
  <RemoveMemberItem onSelect={member => remove([member])} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot data={members} {columns} columnPinning={pinning}>
    {#snippet header()}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet selectHeader({ table })}
      <Checkbox
        bind:checked={
          () => table.getIsAllPageRowsSelected(),
          checked => table.toggleAllPageRowsSelected(checked)
        }
        bind:indeterminate={
          () =>
            table.getIsSomePageRowsSelected() &&
            !table.getIsAllPageRowsSelected(),
          () => {}
        }
        aria-label="Select all members on this page"
      />
    {/snippet}
    {#snippet selectCell({ row })}
      <Checkbox
        bind:checked={
          () => row.getIsSelected(), checked => row.toggleSelected(checked)
        }
        aria-label={`Select ${row.original.name}`}
      />
    {/snippet}
    {#snippet memberCell({ row })}
      <div class="flex min-w-0 items-center gap-3">
        <Avatar class="size-8">
          <AvatarFallback class="text-xs">
            {initials(row.original.name)}
          </AvatarFallback>
        </Avatar>
        <div class="flex min-w-0 flex-col">
          <span class="truncate font-medium">{row.original.name}</span>
          <span class="truncate text-xs text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      </div>
    {/snippet}
    {#snippet roleCell({ row })}
      <Badge
        variant={row.original.role === "owner" ? "default" : "secondary"}
        class="capitalize"
      >
        {row.original.role}
      </Badge>
    {/snippet}
    {#snippet statusCell({ row })}
      <span class="flex items-center gap-2 capitalize">
        <span
          class={["size-2 rounded-full", statusDot[row.original.status]]}
          aria-hidden="true"
        ></span>
        {row.original.status}
      </span>
    {/snippet}
    {#snippet teamsCell({ row })}
      <div class="flex gap-1">
        {#each row.original.teams as team (team)}
          <Badge variant="outline">{team}</Badge>
        {/each}
      </div>
    {/snippet}
    {#snippet twoFactorCell({ row })}
      {#if row.original.twoFactor}
        <span class="flex items-center text-success">
          <ShieldCheck class="size-4" aria-hidden="true" />
          <span class="sr-only">Two-factor on</span>
        </span>
      {:else}
        <span class="flex items-center text-muted-foreground">
          <ShieldOff class="size-4" aria-hidden="true" />
          <span class="sr-only">Two-factor off</span>
        </span>
      {/if}
    {/snippet}
    {#snippet lastActiveCell({ row })}
      <span
        class={[
          "whitespace-nowrap tabular-nums",
          !row.original.lastActive && "text-muted-foreground italic",
        ]}
      >
        {formatLastActive(row.original.lastActive)}
      </span>
    {/snippet}
    {#snippet joinedAtCell({ row })}
      <span class="whitespace-nowrap text-muted-foreground tabular-nums">
        {formatJoined(row.original.joinedAt)}
      </span>
    {/snippet}
    {#snippet actionsHeader()}
      <span class="sr-only">Actions</span>
    {/snippet}
    {#snippet actionsCell({ row })}
      <div class="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger>
            {#snippet child({ props })}
              <Button
                {...props}
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                aria-label={`Open actions for ${row.original.name}`}
              >
                <Ellipsis />
              </Button>
            {/snippet}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DataTableRowMenuScope row={row.original} surface="dropdown">
              {@render rowMenu()}
            </DataTableRowMenuScope>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    {/snippet}

    <div class="flex flex-col gap-4">
      <TeamHeader {members}>
        <InviteMemberDialog onInvite={invite} />
      </TeamHeader>
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search members..."
          class="min-w-48 flex-none sm:w-64"
        />
        <DataTableFacetedFilter accessorKey="role" multiple />
        <DataTableFacetedFilter accessorKey="status" multiple />
        <DataTableClearFilter />
        <div class="ml-auto"><DataTableViewMenu /></div>
      </DataTableToolbarSection>
      <TeamSelectionBar onRemove={remove} />
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon><Users class="size-12" /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No members</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Invite your team to get started.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matching members</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try a different search or clear the filters.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
      <DataTablePagination />
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
</div>
