# React Aria build of Niko Table

Installable from the registry through the `{style}` URL (see How it ships).

shadcn/ui ships four bases: Base UI, Radix, React Aria and UI SDK. Niko
Table's source (`src/components/niko-table`) is plain Base UI shadcn code that
imports `@/components/ui/<name>`. React Aria's version of some of those
components has a different shape, so this folder holds an adapter for each:
the same exports and the same props Niko Table uses, built on shadcn's React
Aria component. The React Aria source tree (`src/registry/bases/aria`, a hand-kept
copy of the Base UI source) imports
`@/components/niko-table/adapters/<name>` where a file here exists, and the
build ships each file an item imports. The adapters' own `@/components/ui` imports
stay as written. Everything else is the same source on every base.

## Adapters

| File                      | Built on (React Aria)                            | Notes                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `popover.tsx`             | shadcn aria `PopoverTrigger` + `Popover`         | `open` / `onOpenChange` map to the trigger's `isOpen` / `onOpenChange`; `align` / `side` / `sideOffset` to `placement` / `offset`. Always modal.                                                                                                                                                                                                           |
| `tooltip.tsx`             | shadcn aria `TooltipTrigger` + `Tooltip`         | `TooltipProvider`'s `delayDuration` (or `delay`), or a `Tooltip`'s own `delayDuration`, goes to shadcn's `delay` prop. React Aria has no provider; ours only carries the delay.                                                                                                                                                                            |
| `dropdown-menu.tsx`       | `MenuTrigger` + shadcn aria dropdown-menu        | Items take `onClick(pressEvent)` / `disabled`. Radio groups are single-select sections. `DropdownMenuPanel` renders free-form content inside the menu. Outside a menu (a standalone filter's popover), groups, labels, separators and panels render plain markup.                                                                                          |
| `context-menu.tsx`        | `MenuTrigger` + shadcn aria context-menu         | Opens on `contextmenu` at the pointer; the row is not made pressable.                                                                                                                                                                                                                                                                                      |
| `dialog.tsx`, `sheet.tsx` | shadcn aria `DialogTrigger` + `Dialog` / `Sheet` | `open` / `onOpenChange` map to `isOpen` / `onOpenChange`. A controlled dialog with no `DialogTrigger` written inside it, and every sheet (no trigger part), uses shadcn's `Dialog` / `Sheet` in its controlled form. `Close render` gives a component element `slot="close"`.                                                                              |
| `select.tsx`              | shadcn aria `Select`                             | `value` / `onValueChange`; the trigger's `aria-label` labels the select (direct-child `SelectTrigger` only).                                                                                                                                                                                                                                               |
| `checkbox.tsx`            | shadcn aria `Checkbox`                           | `checked` (incl. `"indeterminate"`) / `onCheckedChange`; `tabIndex={-1}` leaves the tab order.                                                                                                                                                                                                                                                             |
| `slider.tsx`              | shadcn aria `Slider`                             | Array `value` / `onValueChange`, `min` / `max`.                                                                                                                                                                                                                                                                                                            |
| `calendar.tsx`            | shadcn aria `Calendar` / `RangeCalendar`         | react-day-picker style `mode` / `selected` / `onSelect` with JS `Date`s. Needs `@internationalized/date`.                                                                                                                                                                                                                                                  |
| `command.tsx`             | shadcn aria `command` (Autocomplete + Menu)      | `CommandInput` `value` / `onValueChange` drive the Autocomplete input (direct child of `Command` or in a fragment); `shouldFilter={false}` keeps every item; `CommandEmpty` becomes the empty state; items filter on `value` or their text plus `keywords` and call `onSelect(value)`. Substring match, not fuzzy. `CommandPanel` holds free-form content. |
| `button.tsx`              | shadcn aria `Button`                             | `onClick` -> React Aria's press alias (a real MouseEvent on click, a synthesized one for keyboard), `disabled` -> `isDisabled`. Other attributes and key / mousedown handlers go on the `<button>` through `render`, so they behave as on a native button (mousedown bubbles; the grid needs it). `render` replaces the button element.                    |

## Rules for Niko Table source

- The Base UI source imports these components from `@/components/ui/<name>`,
  as for every shadcn component; its React Aria copy in
  `src/registry/bases/aria` imports them from
  `@/components/niko-table/adapters/<name>`. These adapters are being folded
  into those tree files by hand, and then deleted.
- Triggers take Base UI's `render`: `<PopoverTrigger render={<Button />}>label</PopoverTrigger>`,
  or `render={element}` with no children when the element brings its own
  label. Children given beside `render` go inside it. The trigger's own props
  (className, aria-_, data-_, handlers, ref) merge onto the element.
- `asChild` (the old spelling) still works on triggers, closes and `Button`,
  deprecated: the child element becomes the trigger, as before.
- A `render` overlay trigger or close (popover, dialog, sheet, dropdown
  menu) hands React Aria's press to that element. A plain HTML element gets it
  through `Pressable`; a component must call `usePress` itself (the Button
  adapter, shadcn's Button). A custom component that renders a plain
  `<button>` does not open the overlay.
- React 19 is required: refs reach the `render` element as a prop, as in
  shadcn's own React Aria components.
- Inside a menu, anything that is not an item, label, separator, group or
  submenu must sit in `DropdownMenuPanel`; inside a `CommandList`, anything
  that is not an item, group, separator or `CommandEmpty` must sit in
  `CommandPanel`. The Base UI source does not write these: it is plain shadcn
  code. The React Aria tree writes them; `PANELS` in
  `scripts/rewrite-for-base.mjs` lists them for inline docs snippets.
  Items inside a panel are plain rows: Tab, Enter, Space and click reach
  them, arrow keys do not.
- Menu content is rendered by React Aria outside the JSX tree it was written in.
  Context provided inside a menu reaches the items' own code but not the
  submenu popover; `RowMenuSub` passes the row scope on for that reason.

## Still different from shadcn's React Aria components

- `context-menu.tsx` opens a `MenuTrigger` at the pointer instead of
  `ContextMenuTrigger`, which needs a pressable child (a pressable row breaks
  text selection and adds a Tab stop per row).
- `DropdownMenuPanel` and `CommandPanel` have no shadcn counterpart: React
  Aria menus drop anything that is not a menu node.
- Prop adapters only (shadcn's components underneath): select, checkbox,
  slider, calendar, command, and the button / trigger / tooltip calls above.
- React Aria behaviour that differs from Radix: a Button press does not bubble
  `click` to its parent, and Enter / Space key events stop at the button.
  Command lists match by substring (cmdk scores fuzzy matches and reorders),
  the first Escape clears the search box, and keys typed in the search box
  stop at the list (Autocomplete replays them there; on window they would
  fire Niko Table's single-key shortcuts).

## Testing

`pnpm test:install:aria --app <react-aria app>` installs the locally built
registry into a shadcn `aria-*` app through the `{style}` URL (as a user would),
then type-checks, builds, runs the smoke test and the app's tests. This folder is excluded from this repo's `astro check` and ESLint,
which check the default (Base UI) source.

## How it ships

`pnpm run registry:build` runs `shadcn build` (the default build in `public/r`)
and then `scripts/build-registry-variants.mjs`, which writes `public/r-aria/` from
`src/registry/bases/aria`, each item shipping the adapters its files import,
niko-table dependencies pointed at `/r-aria/`, and the npm packages the files
import. `public/_redirects` serves
`/r/{style}/{name}.json`: `aria-*` styles get `/r-aria/`; `radix-*`, `new-york`,
`new-york-v4` and `default` get `/r-radix/`; every other style (`base-*`)
`/r/`. React Aria users register
`"@niko-table": "https://niko-table.com/r/{style}/{name}.json"`. A new `aria-*`
style from shadcn needs one more `_redirects` line.
