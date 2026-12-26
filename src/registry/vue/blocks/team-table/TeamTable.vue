<script setup lang="ts">
import { computed, ref } from "vue"
import { createReusableTemplate, useMediaQuery } from "@vueuse/core"
import {
  MoreHorizontal,
  SearchX,
  ShieldCheck,
  ShieldOff,
  Users,
} from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import InviteMemberDialog, { type NewMember } from "./InviteMemberDialog.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import MemberRoleSub from "./row-actions/MemberRoleSub.vue"
import RemoveMemberItem from "./row-actions/RemoveMemberItem.vue"
import ResendInviteItem from "./row-actions/ResendInviteItem.vue"
import ToggleSuspendedItem from "./row-actions/ToggleSuspendedItem.vue"
import TeamHeader from "./TeamHeader.vue"
import TeamSelectionBar from "./TeamSelectionBar.vue"
import { columns } from "./team-columns"
import { members as sampleMembers, NOW, type Member } from "./team-data"
import {
  formatJoined,
  formatLastActive,
  initials,
  statusDot,
} from "./team-format"

const members = ref([...sampleMembers])
const lastAction = ref("")

/**
 * The member and the row menu stay in view while the rest scrolls. A phone
 * pins only the menu: with both there is no room for the other columns.
 */
const isWide = useMediaQuery("(min-width: 640px)", { ssrWidth: 1280 })
const pinning = computed(() => ({
  start: isWide.value ? ["member"] : [],
  end: ["actions"],
}))

function update(id: string, change: Partial<Member>) {
  members.value = members.value.map(member =>
    member.id === id ? { ...member, ...change } : member,
  )
}

function setRole({ id, name }: Member, role: Member["role"]) {
  update(id, { role })
  lastAction.value = `${name} is now ${role}`
}

function resendInvite({ id, name }: Member) {
  update(id, { joinedAt: NOW })
  lastAction.value = `Invite resent to ${name}`
}

function toggleSuspended({ id, name, status }: Member) {
  const isSuspended = status === "suspended"
  update(id, { status: isSuspended ? "active" : "suspended" })
  lastAction.value = `${name} ${isSuspended ? "reactivated" : "suspended"}`
}

function remove(removed: Member[]) {
  const ids = removed.map(({ id }) => id)
  members.value = members.value.filter(({ id }) => !ids.includes(id))
  lastAction.value = `Removed ${removed.length === 1 ? removed[0]?.name : `${removed.length} members`}`
}

let invites = 0
function invite(member: NewMember) {
  members.value.unshift({
    ...member,
    id: `mem-new-${++invites}`,
    status: "invited",
    teams: [],
    lastActive: null,
    twoFactor: false,
    joinedAt: NOW,
  })
  lastAction.value = `Invite sent to ${member.email}`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <MemberRoleSub @select="setRole" />
      <ResendInviteItem @select="resendInvite" />
      <ToggleSuspendedItem @select="toggleSuspended" />
      <RowMenuSeparator />
      <RemoveMemberItem @select="remove([$event])" />
    </DefineRowMenu>
    <DataTableRoot :data="members" :columns="columns" :column-pinning="pinning">
      <template #header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <template #select-header="{ table }">
        <Checkbox
          :model-value="
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          "
          aria-label="Select all members on this page"
          @update:model-value="table.toggleAllPageRowsSelected($event === true)"
        />
      </template>
      <template #select-cell="{ row }">
        <Checkbox
          :model-value="row.getIsSelected()"
          :aria-label="`Select ${row.original.name}`"
          @update:model-value="row.toggleSelected($event === true)"
        />
      </template>

      <template #member-cell="{ row }">
        <div class="flex min-w-0 items-center gap-3">
          <Avatar class="size-8">
            <AvatarFallback class="text-xs">{{
              initials(row.original.name)
            }}</AvatarFallback>
          </Avatar>
          <div class="flex min-w-0 flex-col">
            <span class="truncate font-medium">{{ row.original.name }}</span>
            <span class="truncate text-xs text-muted-foreground">{{
              row.original.email
            }}</span>
          </div>
        </div>
      </template>
      <template #role-cell="{ row }">
        <Badge
          :variant="row.original.role === 'owner' ? 'default' : 'secondary'"
          class="capitalize"
          >{{ row.original.role }}</Badge
        >
      </template>
      <template #status-cell="{ row }">
        <span class="flex items-center gap-2 capitalize">
          <span
            :class="['size-2 rounded-full', statusDot[row.original.status]]"
            aria-hidden="true"
          />
          {{ row.original.status }}
        </span>
      </template>
      <template #teams-cell="{ row }">
        <div class="flex gap-1">
          <Badge
            v-for="team in row.original.teams"
            :key="team"
            variant="outline"
            >{{ team }}</Badge
          >
        </div>
      </template>
      <template #twoFactor-cell="{ row }">
        <span
          v-if="row.original.twoFactor"
          class="flex items-center text-success"
        >
          <ShieldCheck class="size-4" aria-hidden="true" />
          <span class="sr-only">Two-factor on</span>
        </span>
        <span v-else class="flex items-center text-muted-foreground">
          <ShieldOff class="size-4" aria-hidden="true" />
          <span class="sr-only">Two-factor off</span>
        </span>
      </template>
      <template #lastActive-cell="{ row }">
        <span
          :class="[
            'whitespace-nowrap tabular-nums',
            !row.original.lastActive && 'text-muted-foreground italic',
          ]"
          >{{ formatLastActive(row.original.lastActive) }}</span
        >
      </template>
      <template #joinedAt-cell="{ row }">
        <span class="whitespace-nowrap text-muted-foreground tabular-nums">{{
          formatJoined(row.original.joinedAt)
        }}</span>
      </template>
      <template #actions-header><span class="sr-only">Actions</span></template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                :aria-label="`Open actions for ${row.original.name}`"
              >
                <MoreHorizontal class="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DataTableRowMenuScope :row="row.original" surface="dropdown">
                <RowMenu />
              </DataTableRowMenuScope>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </template>

      <div class="flex flex-col gap-4">
        <TeamHeader :members="members">
          <InviteMemberDialog @invite="invite" />
        </TeamHeader>
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search members..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="role" multiple />
          <DataTableFacetedFilter accessor-key="status" multiple />
          <DataTableClearFilter />
          <div class="ml-auto"><DataTableViewMenu /></div>
        </DataTableToolbarSection>
        <TeamSelectionBar @remove="remove" />
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableRowContextMenuSlot>
              <RowMenu />
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <Users class="size-12" />
                </DataTableEmptyIcon>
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
        <p
          v-if="lastAction"
          class="text-xs text-muted-foreground"
          aria-live="polite"
        >
          {{ lastAction }}
        </p>
      </div>
    </DataTableRoot>
  </div>
</template>
