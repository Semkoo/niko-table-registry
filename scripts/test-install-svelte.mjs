#!/usr/bin/env node
/**
 * Installs the locally built Svelte registry (public/r-svelte) into fresh apps
 * the way a user does, then type-checks and builds each and opens it in a
 * browser.
 *
 *   node scripts/test-install-svelte.mjs              both apps, side by side
 *   node scripts/test-install-svelte.mjs --app kit    one of kit, vite
 *   node scripts/test-install-svelte.mjs --keep       leave the apps on disk
 *
 * Every item in the registry is installed. SvelteKit has a `button` of its own
 * before that, which must stay as it is. Both show one table of 25 rows with
 * pages, in a component of the app's own, and one without pages. SvelteKit also
 * goes to a second page with a table, and builds again with Svelte's
 * experimental `await` on.
 *
 * And both have a page with every block, one under the other: each shows its
 * rows and its colours, and a right-click opens its menu.
 *
 * Run `pnpm registry:build` first. Needs the network (npm, shadcn-svelte.com),
 * `npx playwright install chromium` once, and `expect`: the shadcn-svelte CLI
 * asks its questions only in a terminal.
 */
import { spawn } from "node:child_process"
import {
  appendFileSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createServer } from "node:http"
import os from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { freePort } from "./free-port.mjs"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const built = join(repo, "public", "r-svelte")
const LIVE = "https://niko-table.com/r-svelte/"
const CLI = "shadcn-svelte@latest"

const people = (count, word) => `
  type Person = { id: string; name: string; age: number }

  const data: Person[] = Array.from({ length: ${count} }, (_, i) => ({
    id: String(i),
    name: \`${word} \${i}\`,
    age: 20 + i,
  }))
  const columns: DataTableColumns<Person> = [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "age", header: "Age" },
  ]
`
/** The app's own components, with its own alias for `lib`. */
const files = lib => ({
  "PeopleTable.svelte": `<script lang="ts">
  import DataTableColumnHeader from "${lib}/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "${lib}/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "${lib}/components/niko-table/components/data-table-column-title.svelte"
  import DataTable from "${lib}/components/niko-table/core/data-table.svelte"
  import DataTableBody from "${lib}/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "${lib}/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "${lib}/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "${lib}/components/niko-table/types.js"
  import type { Snippet } from "svelte"
  import TableBar from "./TableBar.svelte"

  let { id, paged = false, children }: { id: string; paged?: boolean; children?: Snippet } = $props()
${people(25, "Person")}</script>

<section {id}>
  <DataTableRoot {data} {columns}>
    {#snippet header()}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet ageCell({ row })}<b>{row.original.age.toFixed(0)} years</b>{/snippet}
    {@render children?.()}
    <DataTable>
      <DataTableHeader />
      <DataTableBody onRowClick={(person: Person) => person.name} />
    </DataTable>
    {#if paged}<TableBar />{/if}
  </DataTableRoot>
</section>
`,
  "TableBar.svelte": `<script lang="ts">
  import DataTablePagination from "${lib}/components/niko-table/components/data-table-pagination.svelte"
</script>

<footer><DataTablePagination /></footer>
`,
})

const homePage = (dir, extra = "") => `<script lang="ts">
  import PeopleTable from "${dir}/PeopleTable.svelte"
</script>

${extra}
<PeopleTable id="paged" paged />
<PeopleTable id="all" />
`

const { items } = JSON.parse(readFileSync(join(built, "registry.json"), "utf8"))
/** The blocks, whose first file is what an app shows. */
const blocks = items
  .filter(({ files: [file] }) => file && !file.target.startsWith("niko-table/"))
  .map(({ name, files: [file] }) => ({ name, target: file.target }))
/** Every block. A name like `T0` for each: only the file's name matters. */
const blocksPage = lib => `<script lang="ts">
${blocks.map(({ target }, i) => `  import T${i} from "${lib}/components/${target}"`).join("\n")}
</script>

${blocks.map(({ name }, i) => `<section id="${name}"><T${i} /></section>`).join("\n")}
`

const APPS = {
  kit: {
    lib: "#lib",
    css: "src/routes/layout.css",
    async create(dir) {
      await run(
        "pnpm dlx sv create app --template minimal --types ts --add tailwindcss=plugins:none --install pnpm",
        dir,
      )
    },
    write(cwd) {
      const routes = join(cwd, "src/routes")
      writeFileSync(
        join(routes, "+page.svelte"),
        homePage("#lib", '<a href="/other">Other</a>'),
      )
      mkdirSync(join(routes, "other"))
      writeFileSync(
        join(routes, "other/+page.svelte"),
        homePage("#lib").replace(/<PeopleTable id="all" \/>\n/, ""),
      )
      mkdirSync(join(routes, "blocks"))
      writeFileSync(join(routes, "blocks/+page.svelte"), blocksPage("#lib"))
    },
    client: ".svelte-kit/output/client",
    server: ".svelte-kit/output/server",
  },
  vite: {
    lib: "$lib",
    css: "src/app.css",
    async create(dir) {
      await run(
        "pnpm create vite app --template svelte-ts --no-interactive",
        dir,
      )
      const cwd = join(dir, "app")
      await run("pnpm add -D tailwindcss @tailwindcss/vite", cwd)
      // The steps of shadcn-svelte's own page for Vite.
      writeFileSync(join(cwd, "src/app.css"), '@import "tailwindcss";\n')
      const paths =
        '"paths": { "$lib": ["./src/lib"], "$lib/*": ["./src/lib/*"] }'
      writeFileSync(
        join(cwd, "tsconfig.json"),
        readFileSync(join(cwd, "tsconfig.json"), "utf8").replace(
          "{",
          `{ "compilerOptions": { ${paths} },`,
        ),
      )
      writeFileSync(
        join(cwd, "tsconfig.app.json"),
        readFileSync(join(cwd, "tsconfig.app.json"), "utf8").replace(
          '"compilerOptions": {',
          `"compilerOptions": { ${paths},`,
        ),
      )
      writeFileSync(
        join(cwd, "vite.config.ts"),
        `import { resolve } from "node:path"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  resolve: { alias: { $lib: resolve("./src/lib") } },
})
`,
      )
    },
    write(cwd) {
      writeFileSync(join(cwd, "src/lib/Home.svelte"), homePage("$lib"))
      writeFileSync(join(cwd, "src/lib/Blocks.svelte"), blocksPage("$lib"))
      writeFileSync(
        join(cwd, "src/App.svelte"),
        `<script lang="ts">
  import Blocks from "$lib/Blocks.svelte"
  import Home from "$lib/Home.svelte"
</script>

{#if location.pathname === "/blocks"}<Blocks />{:else}<Home />{/if}
`,
      )
    },
    client: "dist",
  },
}

/** Runs a command, given as one line or as a list, and answers its output. */
function run(command, cwd) {
  const [program, ...args] = Array.isArray(command)
    ? command
    : command.split(" ")
  return new Promise((done, fail) => {
    const child = spawn(program, args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
    })
    let output = ""
    child.stdout.on("data", data => (output += data))
    child.stderr.on("data", data => (output += data))
    child.on("error", fail)
    child.on("close", code =>
      code === 0
        ? done(output)
        : fail(new Error(`${program} ${args.join(" ")} failed\n${output}`)),
    )
  })
}

/**
 * Runs a command in a terminal. `answers` are a word of each question, in the
 * order they come, and the key to press. One word: colours split longer text.
 */
function runInTerminal(command, answers, cwd) {
  const steps = answers.map(
    ([word, key]) => `
    expect {
      ${word} { sleep 1; send "${key}" }
      timeout { exit 9 }
      eof { puts "no question with ${word}"; exit 8 }
    }`,
  )
  const script = `
    set timeout 120
    set stty_init "rows 50 columns 200"
    spawn ${command.map(part => `{${part}}`).join(" ")}
    ${steps.join("")}
    expect {
      timeout { exit 9 }
      eof
    }
    exit [lindex [wait] 3]`
  return run(["expect", "-c", script], cwd)
}

/** The built registry, with its own URLs pointed back at this server. */
function serveRegistry() {
  const server = createServer((request, response) => {
    const file = join(built, basename(request.url))
    if (!existsSync(file)) return response.writeHead(404).end()
    const { port } = server.address()
    response
      .writeHead(200, { "content-type": "application/json" })
      .end(
        readFileSync(file, "utf8").replaceAll(
          LIVE,
          `http://127.0.0.1:${port}/`,
        ),
      )
  })
  return new Promise(done => server.listen(0, "127.0.0.1", () => done(server)))
}

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    const page = await fetch(url).catch(() => undefined)
    if (page?.ok) return page.text()
    if (page) throw new Error(`${url} answered ${page.status}`)
    await new Promise(next => setTimeout(next, 200))
  }
  throw new Error(`${url} did not answer`)
}

function expect(what, got, wanted) {
  if (got !== wanted) throw new Error(`${what}: got ${got}, wanted ${wanted}`)
}

const rowsIn = html => html.match(/data-row-id=/g)?.length ?? 0

/** Starts the built app, and hands its address and log to `check`. */
async function served(cwd, check) {
  const port = await freePort()
  const server = spawn(
    "node",
    [
      "node_modules/vite/bin/vite.js",
      "preview",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd, stdio: ["ignore", "pipe", "pipe"] },
  )
  const log = []
  server.stdout.on("data", data => log.push(String(data)))
  server.stderr.on("data", data => log.push(String(data)))
  try {
    await check(`http://localhost:${port}/`, () => log.join(""))
  } finally {
    server.kill()
  }
}

/** Fails on anything of `svelte/server` in the files a browser loads. */
function expectNoServerCode(app, cwd) {
  const marks = /svelte\.dev\/e\/(html_deprecated|invalid_csp)/
  const hasMarks = dir =>
    globSync("**/*.js", { cwd: join(cwd, dir) }).some(file =>
      marks.test(readFileSync(join(cwd, dir, file), "utf8")),
    )
  if (app.server)
    expect("marks of svelte/server on the server", hasMarks(app.server), true)
  expect("svelte/server in the browser", hasMarks(app.client), false)
}

async function checkInBrowser(name, url) {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const logged = []
    page.on("console", message => {
      if (["error", "warning"].includes(message.type()))
        logged.push(message.text())
    })
    page.on("pageerror", error => logged.push(error.message))
    // The most rows a paged table ever had, from before the first paint.
    await page.addInitScript(() => {
      window.mostRows = 0
      new MutationObserver(() => {
        window.mostRows = Math.max(
          window.mostRows,
          document.querySelectorAll("#paged tr[data-row-id]").length,
        )
      }).observe(document, { childList: true, subtree: true })
    })
    const mostRows = () => page.evaluate(() => window.mostRows)
    const rows = page.locator("#paged tbody tr[data-row-id]")
    const firstCell = () => rows.first().locator("td").first().innerText()

    await page.goto(url, { waitUntil: "networkidle" })
    expect("rows", await rows.count(), 10)
    expect("most rows ever", await mostRows(), 10)
    expect(
      "rows without pages",
      await page.locator("#all tbody tr[data-row-id]").count(),
      25,
    )
    expect(
      "a cell of the app's own",
      await rows.first().locator("td b").innerText(),
      "20 years",
    )
    await page.getByRole("button", { name: /next page/ }).click()
    expect("first row on page 2", await firstCell(), "Person 10")
    await page
      .locator("#paged")
      .getByRole("button", { name: "Sort column" })
      .first()
      .click()
    await page.getByRole("menuitem", { name: "Desc" }).click()
    expect("first row, sorted", await firstCell(), "Person 14")

    await page.setViewportSize({ width: 390, height: 844 })
    expect(
      "page width on a phone",
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    )

    if (name === "kit") {
      await page.evaluate(() => (window.mostRows = 0))
      await page.getByRole("link", { name: "Other" }).click()
      await page.waitForURL("**/other")
      expect("rows after going to a page", await rows.count(), 10)
      expect("most rows ever after it", await mostRows(), 10)
    }
    expect("console", logged.join("\n"), "")
  } finally {
    await browser.close()
  }
}

/** Every block in the app: its rows, its colours and its row menu. */
async function checkBlocks(name, url) {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const logged = []
    page.on("console", message => {
      if (["error", "warning"].includes(message.type()))
        logged.push(message.text())
    })
    page.on("pageerror", error => logged.push(error.message))
    const response = await page.goto(`${url}blocks`, {
      waitUntil: "networkidle",
    })
    const sent = (await response.text()).split("<section").slice(1)
    for (const [i, block] of blocks.entries()) {
      if (name === "kit")
        expect(`${block.name} in the HTML`, rowsIn(sent[i]) > 0, true)
      const row = page.locator(`#${block.name} tbody tr[data-row-id]`).last()
      await row.evaluate(el => el.scrollIntoView({ block: "center" }))
      await row.click({ button: "right", position: { x: 60, y: 10 } })
      await page.getByRole("menuitem").first().waitFor()
      await page.keyboard.press("Escape")
      await page.getByRole("menu").waitFor({ state: "detached" })
    }
    expect(
      "a colour of the blocks",
      await page.evaluate(
        () =>
          !!getComputedStyle(document.documentElement).getPropertyValue(
            "--success",
          ),
      ),
      true,
    )
    await page.setViewportSize({ width: 390, height: 844 })
    expect(
      "width of the blocks on a phone",
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    )
    expect("console of the blocks", logged.join("\n"), "")
  } finally {
    await browser.close()
  }
}

/** Builds the app again with a component that uses `await` in its table. */
async function checkAwait(cwd, say) {
  const config = join(cwd, "vite.config.ts")
  const source = readFileSync(config, "utf8")
  writeFileSync(
    config,
    source.replace(
      "compilerOptions: {",
      "compilerOptions: { experimental: { async: true },",
    ),
  )
  writeFileSync(
    join(cwd, "src/lib/Waits.svelte"),
    '<script lang="ts">\n  const word = await Promise.resolve("waited")\n</script>\n\n<p>{word}</p>\n',
  )
  writeFileSync(
    join(cwd, "src/routes/other/+page.svelte"),
    `<script lang="ts">
  import PeopleTable from "#lib/PeopleTable.svelte"
  import Waits from "#lib/Waits.svelte"
</script>

<PeopleTable id="paged" paged><Waits /></PeopleTable>
`,
  )
  await run("pnpm run build", cwd)
  await served(cwd, async (url, log) => {
    const html = await waitFor(`${url}other`)
    expect("the awaited word is in the HTML", html.includes("waited"), true)
    if (!/DataTableRoot.*await.*`config`/s.test(log()))
      throw new Error(`No message that names config:\n${log()}`)
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      await page.goto(`${url}other`, { waitUntil: "networkidle" })
      expect(
        "rows next to an await",
        await page.locator("#paged tbody tr[data-row-id]").count(),
        10,
      )
    } finally {
      await browser.close()
    }
  })
  say("works next to an experimental await")
}

async function testApp(name, dir, registry) {
  const app = APPS[name]
  const say = text => console.log(`${name}: ${text}`)
  const parent = join(dir, name)
  const cwd = join(parent, "app")
  mkdirSync(parent)
  await app.create(parent)
  const { lib } = app
  await runInTerminal(
    [
      ...`pnpm dlx ${CLI} init --preset nova --base-color neutral`.split(" "),
      ...["--css", app.css, "--lib-alias", lib],
      ...["--components-alias", `${lib}/components`],
      ...["--ui-alias", `${lib}/components/ui`],
      ...["--utils-alias", `${lib}/utils`, "--hooks-alias", `${lib}/hooks`],
    ],
    [["Continue", "y"]],
    cwd,
  )
  say("app created")

  const urls = items.map(item => `${registry}/${item.name}.json`)
  const add = `pnpm dlx ${CLI} add -y`.split(" ")
  // The blocks' colours. Unanswered, the CLI ends before it adds the packages.
  const css = ["Updates", "y"]
  if (name === "kit") {
    await run([...add, "button"], cwd)
    const button = join(cwd, "src/lib/components/ui/button/button.svelte")
    appendFileSync(button, "<!-- mine -->\n")
    const mine = readFileSync(button, "utf8")
    await runInTerminal(
      [...add, ...urls],
      // Decide for each, then keep each.
      [["individually", "\\r"], ["button", "n"], css],
      cwd,
    )
    expect("the app's own button", readFileSync(button, "utf8"), mine)
  } else {
    await runInTerminal([...add, ...urls], [css], cwd)
  }
  const installed = join(cwd, "src/lib/components/niko-table")
  // The hooks too: with the table, and not in the app's own hooks folder.
  for (const file of [
    "core/data-table-root.svelte",
    "hooks/use-data-table.svelte.ts",
    "grid/hooks/use-data-grid.svelte.ts",
  ])
    expect(`${file} is there`, existsSync(join(installed, file)), true)
  for (const [file, source] of Object.entries(files(lib)))
    writeFileSync(join(cwd, "src/lib", file), source)
  app.write(cwd)
  say(`${urls.length} items installed`)

  // One after the other: both write SvelteKit's generated files.
  await run("pnpm run check", cwd)
  const output = await run("pnpm run build", cwd)
  const warnings = output.match(
    /^.*components\/(?!ui\/).*\n.*svelte\.dev\/e\/.*$/gm,
  )
  if (warnings) throw new Error(warnings.join("\n"))
  expectNoServerCode(app, cwd)
  say("type-checked and built")

  await served(cwd, async (url, log) => {
    const html = await waitFor(url)
    if (name === "kit") expect("rows in the HTML", rowsIn(html), 10 + 25)
    await checkInBrowser(name, url)
    await checkBlocks(name, url)
    if (/warn|error/i.test(log())) throw new Error(`The server says:\n${log()}`)
  })
  say("works in the browser")
  if (name === "kit") await checkAwait(cwd, say)
}

async function main() {
  const only = process.argv[process.argv.indexOf("--app") + 1]
  const names = process.argv.includes("--app") ? [only] : Object.keys(APPS)
  if (names.some(name => !(name in APPS)))
    throw new Error(`--app takes one of ${Object.keys(APPS).join(", ")}`)

  const dir = mkdtempSync(join(os.tmpdir(), "niko-svelte-"))
  const registry = await serveRegistry()
  const url = `http://127.0.0.1:${registry.address().port}`
  const results = await Promise.allSettled(
    names.map(name => testApp(name, dir, url)),
  )
  registry.close()
  if (process.argv.includes("--keep")) console.log(`Apps are in ${dir}`)
  else rmSync(dir, { recursive: true, force: true })
  for (const [i, result] of results.entries()) {
    if (result.status === "rejected") {
      console.error(`✖ ${names[i]}: ${result.reason.message}`)
      process.exitCode = 1
    } else console.log(`✔ ${names[i]}`)
  }
}

await main()
