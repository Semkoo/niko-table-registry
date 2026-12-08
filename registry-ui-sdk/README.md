# UI SDK build of Niko Table (experimental)

Experimental. Installable from the registry through the `{style}` URL (see How it ships).
UI SDK itself is a beta (`@ui-sdk/react` 0.1.0-beta), so its API can still change.

shadcn/ui ships four bases: Base UI, Radix, React Aria and UI SDK. Niko Table's
source (`src/components/niko-table`) is plain Base UI shadcn code that imports
`@/components/ui/<name>`. This folder holds an adapter for each component
whose UI SDK version has a different shape: the same exports and the same
props Niko Table uses. The UI SDK source tree (`src/registry/bases/ui-sdk`, a hand-kept
copy of the Base UI source) imports
`@/components/niko-table/adapters/<name>` where a file here exists, and the
build ships each file an item imports; the adapters' own `@/components/ui` imports
stay as written. Every other component is used as is: UI SDK's shadcn
components take the same props there (`render` triggers, `open` /
`onOpenChange`, `checked` / `onCheckedChange`).

## Adapters

| File                | Built on (UI SDK)           | Notes                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calendar.tsx`      | shadcn UI SDK `Calendar`    | react-day-picker style `mode` / `selected` / `onSelect` with JS `Date`s, converted to and from UI SDK's `"yyyy-MM-dd"` strings with `date-fns` (local midnight, no day shift). A range is reported only once both ends are picked. `autoFocus` is accepted and ignored.                                                                                                 |
| `checkbox.tsx`      | shadcn UI SDK `Checkbox`    | `indeterminate` (the Base UI spelling) becomes `checked="indeterminate"`.                                                                                                                                                                                                                                                                                               |
| `command.tsx`       | shadcn UI SDK `command`     | `CommandInput` `value` / `onValueChange` become `Command`'s `query` / `onQueryChange` (direct child of `Command` or in a fragment); `shouldFilter={false}` becomes `filter={false}`; `CommandItem` `onSelect` gets the item's value (or its text), and the value joins its `keywords`. `CommandEmpty` takes no room while items match. `CommandPanel` is a passthrough. |
| `select.tsx`        | shadcn UI SDK `Select`      | An `items` record becomes a `{ value, label }[]` list; a readonly list is copied. `onValueChange` gets `string \| null`.                                                                                                                                                                                                                                                |
| `tooltip.tsx`       | shadcn UI SDK `Tooltip`     | `TooltipProvider`'s `delay` (or `delayDuration`) reaches each `Tooltip` through context; a tooltip's own `delay` wins.                                                                                                                                                                                                                                                  |
| `popover.tsx`       | shadcn UI SDK `Popover`     | Content renders into `document.body` (a popover in a table header or cell would take the cell's styles), and keeps its closed style until it unmounts (`data-closed:fill-mode-forwards`), so it does not flash back on close.                                                                                                                                           |
| `context-menu.tsx`  | shadcn UI SDK context menu  | Content renders into `document.body`, so a row's menu is not a `<div>` inside `<tbody>`.                                                                                                                                                                                                                                                                                |
| `dropdown-menu.tsx` | shadcn UI SDK dropdown menu | `DropdownMenuGroup`, `DropdownMenuLabel` and `DropdownMenuSeparator` render plain markup outside a `DropdownMenu`, where UI SDK's menu parts throw (a column's standalone date and range filters show the menu's options in a popover). `DropdownMenuPanel` is a passthrough.                                                                                           |

## Rules for Niko Table source

- The Base UI source imports these components from `@/components/ui/<name>`,
  as for every shadcn component; its UI SDK copy in
  `src/registry/bases/ui-sdk` imports them from
  `@/components/niko-table/adapters/<name>`. These adapters are being folded
  into those tree files by hand, and then deleted.
- Triggers take Base UI's `render`, as on every base. UI SDK never had a Niko
  Table release with `asChild`, so the old spelling is not supported here.
- UI SDK popups use the browser's top layer and render in place. A parent's
  child selectors (`& > *`, `space-y-*`) and inherited styles reach open
  content; popovers and right-click menus therefore render into the body.
- Inside a menu or a `CommandList`, `DropdownMenuPanel` and `CommandPanel`
  are passthroughs: UI SDK renders any content there.

## Still different from the other builds

- A date range is reported only once both dates are picked.
- When a calendar opens, focus starts on the popover, not on a day.
- Search in filter lists uses UI SDK's fuzzy match on each option's label and
  value, so results and their order can differ from cmdk.
- Tests in jsdom must stub `Element.prototype.getAnimations`: UI SDK popups
  wait for Web Animations, which jsdom lacks.

## Testing

`pnpm test` runs `__tests__/adapters.test.tsx` in the `ui-sdk` Vitest
project (`TZ=America/New_York`), on recording stand-ins for UI SDK's shadcn
components (`__tests__/ui/`). They prove the conversions, not UI SDK's
behaviour. `pnpm test:install:ui-sdk --app <ui-sdk app>` installs the locally
built registry into a shadcn `ui-sdk-*` app through the `{style}` URL (as a
user would), then type-checks, builds and runs the smoke test. This folder is
excluded from this repo's `astro check` and ESLint, which check the default
(Base UI) source.

## How it ships

`pnpm run registry:build` runs `shadcn build` (the default build in `public/r`)
and then `scripts/build-registry-variants.mjs`, which writes `public/r-ui-sdk/`
from `src/registry/bases/ui-sdk`, each item shipping the adapters its files
import, and niko-table dependencies pointed at `/r-ui-sdk/`. `public/_redirects` serves `/r/{style}/{name}.json`: `ui-sdk-*`
styles get `/r-ui-sdk/`. UI SDK users register
`"@niko-table": "https://niko-table.com/r/{style}/{name}.json"`, or install by
URL with `https://niko-table.com/r/ui-sdk-nova/<name>.json`. A new `ui-sdk-*`
style from shadcn needs one more `_redirects` line.
