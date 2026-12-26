<script lang="ts" module>
  export type NewCustomer = Pick<
    Customer,
    "name" | "email" | "plan" | "seatsTotal" | "region"
  >
</script>

<script lang="ts">
  /** The "Add customer" button and its form, in a side panel. */
  import UserPlus from "@lucide/svelte/icons/user-plus"
  import { focusTrigger } from "#lib/components/niko-table/lib/focus-trigger.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Field,
    FieldDescription,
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
  import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
  } from "#lib/components/ui/sheet/index.js"
  import {
    planOptions,
    regions,
    type Customer,
    type CustomerPlan,
  } from "./customers-data.js"

  let { onAdd }: { onAdd?: (customer: NewCustomer) => void } = $props()

  const emptyForm = (): NewCustomer => ({
    name: "",
    email: "",
    plan: "starter",
    seatsTotal: 5,
    region: "North America",
  })
  let form = $state(emptyForm())
  let open = $state(false)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    onAdd?.({ ...form, name: form.name.trim(), email: form.email.trim() })
    open = false
  }
</script>

<Sheet
  bind:open
  onOpenChange={isOpen => {
    if (isOpen) form = emptyForm()
  }}
>
  <SheetTrigger>
    {#snippet child({ props })}
      <Button {...props} type="button" size="sm">
        <UserPlus class="size-4" aria-hidden="true" />
        Add customer
      </Button>
    {/snippet}
  </SheetTrigger>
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
      onsubmit={submit}
    >
      <FieldGroup>
        <Field>
          <FieldLabel for="customer-name">Name</FieldLabel>
          <Input
            id="customer-name"
            bind:value={form.name}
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
            bind:value={form.email}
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
            <Select
              type="single"
              bind:value={
                () => form.plan, plan => (form.plan = plan as CustomerPlan)
              }
            >
              <SelectTrigger
                id="customer-plan"
                class="w-full"
                onmousedown={focusTrigger}
              >
                {planOptions.find(({ value }) => value === form.plan)?.label}
              </SelectTrigger>
              <SelectContent>
                {#each planOptions as { label, value } (value)}
                  <SelectItem {value} {label} />
                {/each}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel for="customer-seats">Seats</FieldLabel>
            <Input
              id="customer-seats"
              bind:value={form.seatsTotal}
              type="number"
              min="1"
              required
            />
          </Field>
        </div>
        <Field>
          <FieldLabel for="customer-region">Region</FieldLabel>
          <Select type="single" bind:value={form.region}>
            <SelectTrigger
              id="customer-region"
              class="w-full"
              onmousedown={focusTrigger}
            >
              {form.region}
            </SelectTrigger>
            <SelectContent>
              {#each regions as region (region)}
                <SelectItem value={region} label={region} />
              {/each}
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
    </form>
    <SheetFooter class="flex-row justify-end border-t">
      <SheetClose>
        {#snippet child({ props })}
          <Button {...props} type="button" variant="outline" size="sm">
            Cancel
          </Button>
        {/snippet}
      </SheetClose>
      <Button type="submit" form="add-customer" size="sm">
        <UserPlus class="size-4" aria-hidden="true" />
        Add customer
      </Button>
    </SheetFooter>
  </SheetContent>
</Sheet>
