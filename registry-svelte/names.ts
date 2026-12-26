/** `DataTableRoot` is in `data-table-root.svelte`. */
export const fileOf = (component: string) =>
  component.replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase()

/** And back. */
export const componentIn = (file: string) =>
  file
    .replace(/^.*\//, "")
    .replace(/\.(svelte|vue)$/, "")
    .replace(/(^|-)(\w)/g, (_, _dash, letter: string) => letter.toUpperCase())
