<script setup lang="ts">
/** The query of the address bar, to look at. Leave it out of your copy. */
import { computed } from "vue"
import { Info } from "@lucide/vue"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const props = defineProps<{ query: string }>()

const lines = computed(
  () =>
    [...new URLSearchParams(props.query)]
      .map(([name, value]) => `${name}=${value}`)
      .join("\n") || "Empty: the table is as it started.",
)
</script>

<template>
  <!-- Some browsers, chat apps and mail programs cut a link at about 2,000. -->
  <Alert
    v-if="query.length >= 1500"
    :variant="query.length >= 1900 ? 'destructive' : 'default'"
  >
    <Info />
    <AlertTitle>This link is getting long</AlertTitle>
    <AlertDescription>
      Its query has {{ query.length }} characters. Some apps cut a link at about
      2,000. Remove a filter, or clear the search, to make it shorter.
    </AlertDescription>
  </Alert>
  <Card>
    <CardHeader>
      <CardTitle>In the Address Bar</CardTitle>
      <CardDescription>
        Copy the address and open it in a new tab: it is the same view.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <pre class="overflow-auto rounded bg-muted p-2 text-xs">{{ lines }}</pre>
    </CardContent>
  </Card>
</template>
