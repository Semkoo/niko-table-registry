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
├── components               # the docs site's own components
├── content/docs
│   ├── getting-started
│   ├── niko-table
│   ├── data-grid
│   ├── examples
│   └── contributing
└── registry
    └── bases/<base>         # one tree per base: base (Base UI), radix, aria, ui-sdk
        ├── niko-table       # the Niko Table source users install
        ├── blocks
        └── examples
```

| Path                                 | Description                                                                 |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `src/assets`                         | Logos and images for the documentation site.                                |
| `src/components`                     | Components used to build the documentation site.                            |
| `src/content/docs`                   | The documentation pages.                                                    |
| `src/registry/bases/base/niko-table` | The Niko Table source users install (Base UI). `registry.json` packages it. |
| `src/registry/bases/base/examples`   | Examples the documentation pages show.                                      |
| `src/registry/bases/base/blocks`     | Full-page blocks.                                                           |
| `src/registry/bases/<base>`          | The Radix, React Aria and UI SDK copies of the same files, kept by hand.    |
| `registry-<base>/__tests__`          | Tests per base (`registry-radix` holds only Radix's shadcn fixtures).       |

### One source tree per base

Like shadcn, each base has its own copy of the source in `src/registry/bases/<base>`: `base` (Base UI, the default), `radix`, `aria` and `ui-sdk`. Code imports `@/components/niko-table/*`, the path a user's project has; `tsconfig.json` maps it to Base UI's tree, `tsconfig.<base>.json` to that base's.

- Apply every change to every tree, adjusting only what must differ for that base (for example `asChild` on Radix triggers instead of `render`).
- Add or remove a file in every tree. `ui-imports-guard.test.ts` checks the file lists match.

## Conventions

### No barrel imports inside `niko-table/`

Use **direct file imports** for everything under `niko-table/`. Do not add or import from `index.ts` re-export files in `core/`, `components/`, `filters/`, `hooks/`, `lib/`, or `config/`.

```ts
// ✅ Correct — direct file path
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"

// ❌ Wrong — barrel import
import { DataTableRoot } from "@/components/niko-table/core"
```

Shared types live in the single file `niko-table/types.ts` (type-only declarations, zero runtime cost).

**Why:** the registry is copy-paste. Barrels defeat tree-shaking, hide circular imports, and make installed code look unlike every other shadcn component. ESLint enforces this via `no-restricted-imports` (configured in `eslint.config.ts`) — violations fail `pnpm lint` and CI.

## Development

Anyone can open a pull request. You don't need write access: you push to your own copy of the repo (a fork).

Small docs fix? Open the file on GitHub and click the pencil icon. GitHub makes the fork for you and walks you through the pull request.

### Fork and clone

With the [GitHub CLI](https://cli.github.com) (run `gh auth login` once first):

```bash
gh repo fork Semkoo/niko-table-registry --clone
```

Without it, [fork the repo](https://github.com/Semkoo/niko-table-registry/fork) on GitHub, then clone **your fork**. You can't push to a clone of this repo.

```bash
git clone https://github.com/YOUR-USERNAME/niko-table-registry.git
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

This project uses [pnpm](https://pnpm.io). The first line installs it; skip it if you have pnpm.

```bash
npm install -g pnpm
pnpm install
```

### Copy `.env.example` to `.env`

```bash
cp .env.example .env
```

### Run the development server

```bash
pnpm dev
```

### Open a pull request

Run `pnpm test`, `pnpm lint` and `pnpm build`. Then commit (see [Commit message format](#commit-message-format)) and push to your fork:

```bash
git add -A
git commit -m "fix: describe your change"
git push -u origin my-new-branch
```

Then run `gh pr create`, or open your fork on GitHub and click **Compare & pull request**. On your first pull request, some checks start only after a maintainer approves them.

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

### Updating the changelogs

There are two. Update both when a change is user-facing:

- `src/content/docs/changelog.mdx`: the public page ([niko-table.com/changelog](https://niko-table.com/changelog)). Plain English, short bullets, no file names.
- `CHANGELOG.md`: the full technical record, with file names and root causes.

## Requests for new components

If you have a request for a new component, please [open an issue](https://github.com/Semkoo/niko-table-registry/issues/new?template=feature_request.yaml) on GitHub. We'll be happy to help you out.
