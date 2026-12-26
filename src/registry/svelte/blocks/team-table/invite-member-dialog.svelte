<script lang="ts" module>
  export type NewMember = Pick<Member, "name" | "email" | "role">
</script>

<script lang="ts">
  /** The "Invite member" button and its form, in one dialog. */
  import UserPlus from "@lucide/svelte/icons/user-plus"
  import { focusTrigger } from "#lib/components/niko-table/lib/focus-trigger.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from "#lib/components/ui/dialog/index.js"
  import {
    Field,
    FieldGroup,
    FieldLabel,
  } from "#lib/components/ui/field/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { assignableRoles, type Member, type MemberRole } from "./team-data.js"

  let { onInvite }: { onInvite?: (member: NewMember) => void } = $props()

  const emptyForm = (): NewMember => ({ name: "", email: "", role: "member" })
  let form = $state(emptyForm())
  let open = $state(false)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    onInvite?.({ ...form, name: form.name.trim(), email: form.email.trim() })
    open = false
  }
</script>

<Dialog
  bind:open
  onOpenChange={isOpen => {
    if (isOpen) form = emptyForm()
  }}
>
  <DialogTrigger>
    {#snippet child({ props })}
      <Button {...props} type="button" size="sm">
        <UserPlus class="size-4" aria-hidden="true" />
        Invite member
      </Button>
    {/snippet}
  </DialogTrigger>
  <DialogContent class="sm:max-w-md">
    <DialogHeader>
      <DialogTitle>Invite a member</DialogTitle>
      <DialogDescription>
        They get an email with a link to join.
      </DialogDescription>
    </DialogHeader>
    <form id="invite-member" onsubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel for="invite-name">Name</FieldLabel>
          <Input
            id="invite-name"
            bind:value={form.name}
            required
            pattern=".*\S.*"
            title="A name, not only spaces"
            autocomplete="off"
            placeholder="Jordan Park"
          />
        </Field>
        <Field>
          <FieldLabel for="invite-email">Work email</FieldLabel>
          <Input
            id="invite-email"
            bind:value={form.email}
            type="email"
            required
            autocomplete="off"
            placeholder="jordan@example.com"
          />
        </Field>
        <Field>
          <FieldLabel for="invite-role">Role</FieldLabel>
          <Select
            type="single"
            bind:value={
              () => form.role, role => (form.role = role as MemberRole)
            }
          >
            <SelectTrigger
              id="invite-role"
              class="w-full"
              onmousedown={focusTrigger}
            >
              {assignableRoles.find(({ value }) => value === form.role)?.label}
            </SelectTrigger>
            <SelectContent>
              {#each assignableRoles as { label, value } (value)}
                <SelectItem {value} {label} />
              {/each}
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
    </form>
    <DialogFooter>
      <DialogClose>
        {#snippet child({ props })}
          <Button {...props} type="button" variant="outline" size="sm">
            Cancel
          </Button>
        {/snippet}
      </DialogClose>
      <Button type="submit" form="invite-member" size="sm">Send invite</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
