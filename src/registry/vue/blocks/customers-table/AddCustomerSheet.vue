<script lang="ts">
export type NewCustomer = Pick<
  Customer,
  "name" | "email" | "plan" | "seatsTotal" | "region"
>
</script>

<script setup lang="ts">
/** Form in a side panel. New customers start on a trial. */
import { ref, watch } from "vue"
import { UserPlus } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { planOptions, regions, type Customer } from "./customers-data"

const emit = defineEmits<{ add: [customer: NewCustomer] }>()
const open = defineModel<boolean>("open", { required: true })

const emptyForm = (): NewCustomer => ({
  name: "",
  email: "",
  plan: "starter",
  seatsTotal: 5,
  region: "North America",
})
const form = ref(emptyForm())
watch(open, isOpen => {
  if (isOpen) form.value = emptyForm()
})

function submit() {
  const { name, email, ...rest } = form.value
  emit("add", { ...rest, name: name.trim(), email: email.trim() })
  open.value = false
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="flex w-full flex-col gap-0 sm:max-w-md">
      <SheetHeader class="border-b">
        <SheetTitle>Add customer</SheetTitle>
        <SheetDescription>
          They start on a 14-day trial of the plan you pick.
        </SheetDescription>
      </SheetHeader>
      <form
        id="add-customer"
        class="flex-1 overflow-y-auto p-4"
        @submit.prevent="submit"
      >
        <FieldGroup>
          <Field>
            <FieldLabel for="customer-name">Name</FieldLabel>
            <Input
              id="customer-name"
              v-model="form.name"
              required
              pattern=".*\S.*"
              title="A name, not only spaces"
              autocomplete="off"
              placeholder="Jordan Park"
            />
          </Field>
          <Field>
            <FieldLabel for="customer-email">Work email</FieldLabel>
            <Input
              id="customer-email"
              v-model="form.email"
              type="email"
              required
              autocomplete="off"
              placeholder="jordan@example.com"
            />
            <FieldDescription>
              Invoices and trial reminders go here.
            </FieldDescription>
          </Field>
          <div class="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel for="customer-plan">Plan</FieldLabel>
              <Select v-model="form.plan">
                <SelectTrigger id="customer-plan" class="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="option in planOptions"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel for="customer-seats">Seats</FieldLabel>
              <Input
                id="customer-seats"
                v-model="form.seatsTotal"
                type="number"
                min="1"
                required
              />
            </Field>
          </div>
          <Field>
            <FieldLabel for="customer-region">Region</FieldLabel>
            <Select v-model="form.region">
              <SelectTrigger id="customer-region" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="region in regions"
                  :key="region"
                  :value="region"
                >
                  {{ region }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </form>
      <SheetFooter class="flex-row justify-end border-t">
        <SheetClose as-child>
          <Button type="button" variant="outline" size="sm">Cancel</Button>
        </SheetClose>
        <Button type="submit" form="add-customer" size="sm">
          <UserPlus class="size-4" aria-hidden="true" />
          Add customer
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
