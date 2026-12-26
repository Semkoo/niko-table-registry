<script lang="ts">
export type NewMember = Pick<Member, "name" | "email" | "role">
</script>

<script setup lang="ts">
/** The "Invite member" button and its form, in one dialog. */
import { ref, watch } from "vue"
import { UserPlus } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { assignableRoles, type Member } from "./team-data"

const emit = defineEmits<{ invite: [member: NewMember] }>()

const emptyForm = (): NewMember => ({ name: "", email: "", role: "member" })
const form = ref(emptyForm())
const open = ref(false)
watch(open, isOpen => {
  if (isOpen) form.value = emptyForm()
})

function submit() {
  const { name, email, role } = form.value
  emit("invite", { name: name.trim(), email: email.trim(), role })
  open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button type="button" size="sm">
        <UserPlus class="size-4" aria-hidden="true" />
        Invite member
      </Button>
    </DialogTrigger>
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Invite a member</DialogTitle>
        <DialogDescription>
          They get an email with a link to join.
        </DialogDescription>
      </DialogHeader>
      <form id="invite-member" @submit.prevent="submit">
        <FieldGroup>
          <Field>
            <FieldLabel for="invite-name">Name</FieldLabel>
            <Input
              id="invite-name"
              v-model="form.name"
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
              v-model="form.email"
              type="email"
              required
              autocomplete="off"
              placeholder="jordan@example.com"
            />
          </Field>
          <Field>
            <FieldLabel for="invite-role">Role</FieldLabel>
            <Select v-model="form.role">
              <SelectTrigger id="invite-role" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="{ label, value } in assignableRoles"
                  :key="value"
                  :value="value"
                >
                  {{ label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </form>
      <DialogFooter>
        <DialogClose as-child>
          <Button type="button" variant="outline" size="sm">Cancel</Button>
        </DialogClose>
        <Button type="submit" form="invite-member" size="sm">
          Send invite
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
