# Contributing

Thanks for your interest in contributing to Niko Table. We're happy to have you here.

Please take a moment to review this document before submitting your first pull request. We also strongly recommend that you check for open issues and pull requests to see if someone else is working on something similar.

## About this repository

This repository is an Astro Starlight project.

- We use `pnpm` for development (npm also works).
- We use `prettier` for code formatting (which is automatically run on commit).

## Structure

This repository is structured as follows:

```text
src
├── assets
├── components
│   └── niko-table           # Niko Table source (Base UI)
├── content/docs
│   ├── getting-started
│   ├── niko-table
│   ├── data-grid
│   ├── examples
│   └── contributing
└── registry
    ├── new-york             # Base UI blocks and examples
    │   ├── blocks
    │   └── examples
    └── bases/<base>         # Radix, React Aria and UI SDK copies of niko-table, blocks and examples
```

| Path                             | Description                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/assets`                     | Logos and images for the documentation site.                                                    |
| `src/components`                 | Components used to build the documentation site.                                                |
| `src/components/niko-table`      | The Niko Table source users install. `registry.json` packages it.                               |
| `src/content/docs`               | The documentation pages.                                                                        |
| `src/registry/new-york/examples` | Examples the documentation pages show.                                                          |
| `src/registry/new-york/blocks`   | Full-page blocks.                                                                               |
| `src/registry/bases/<base>`      | The Radix, React Aria and UI SDK copies of `niko-table`, `blocks` and `examples`, kept by hand. |

### One source tree per base

Like shadcn, each base has its own copy of the source: Base UI is `src/components/niko-table` plus `src/registry/new-york`, Radix, React Aria and UI SDK are `src/registry/bases/radix`, `aria` and `ui-sdk`.

- Apply every change to every tree, adjusting only what must differ for that base (for example `asChild` on Radix triggers instead of `render`).
- Add or remove a file in every tree. `ui-imports-guard.test.ts` checks the file lists match.
- UI SDK's copy still imports a few adapters from `registry-ui-sdk/`; they are being written into its files.

## Conventions

### No barrel imports inside `niko-table/`

Use **direct file imports** for everything under `src/components/niko-table/`. Do not add or import from `index.ts` re-export files in `core/`, `components/`, `filters/`, `hooks/`, `lib/`, or `config/`.

```ts
// ✅ Correct — direct file path
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"

// ❌ Wrong — barrel import
import { DataTableRoot } from "@/components/niko-table/core"
```

Shared types live in the single file `src/components/niko-table/types.ts` (type-only declarations, zero runtime cost).

**Why:** the registry is copy-paste. Barrels defeat tree-shaking, hide circular imports, and make installed code look unlike every other shadcn component. ESLint enforces this via `no-restricted-imports` (configured in `eslint.config.ts`) — violations fail `pnpm lint` and CI.

## Development

### Fork this repo

You can fork this repo by clicking the fork button in the top right corner of this page.

### Clone on your local machine

```bash
git clone git@github.com:Semkoo/niko-table-registry.git
```

### Navigate to project directory

```bash
cd niko-table-registry
```

### Create a new Branch

```bash
git checkout -b my-new-branch
```

### Install dependencies

```bash
pnpm install
# or
npm install
```

### Copy `.env.example` to `.env`

```bash
cp .env.example .env
```

### Run the development server

```bash
pnpm dev
# or
npm run dev
```

## Building the registry locally

To test that your registry builds correctly, you can run the following command:

```bash
pnpm registry:build
# or
npm run registry:build
```

Then try installing any component from the registry in a new project using the `shadcn add` command:

```bash
npx shadcn@latest add http://localhost:4321/r/<component-name>.json
```

## Changelog

The project uses [Conventional Commits](https://www.conventionalcommits.org/) for commit messages.

### Commit message format

Use this format for commits:

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

**Scope** (optional): e.g. `table`, `pagination`, `docs`

**Examples:**

- `feat(table): add row click delegation`
- `fix(pagination): correct page index on page size change`
- `docs: update installation guide`

For breaking changes, add `BREAKING CHANGE:` in the body or footer.

Commit messages are validated on commit via commitlint. If a message is rejected, fix it and try again.

### Updating the changelogs

There are two. Update both when a change is user-facing:

- `src/content/docs/changelog.mdx`: the public page ([niko-table.com/changelog](https://niko-table.com/changelog)). Plain English, short bullets, no file names.
- `CHANGELOG.md`: the full technical record, with file names and root causes.

## Requests for new components

If you have a request for a new component, please open a discussion on GitHub. We'll be happy to help you out.
