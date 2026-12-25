#!/usr/bin/env node
/**
 * Installs the locally built Vue registry (public/r-vue) into fresh apps the
 * way a user does, then type-checks and builds each and opens it in a browser.
 *
 *   node scripts/test-install-vue.mjs              both apps, side by side
 *   node scripts/test-install-vue.mjs --app nuxt   one of vite, nuxt
 *   node scripts/test-install-vue.mjs --keep       leave the apps on disk
 *
 * Every item in the registry is installed. The page (PAGE below) has 25 rows
 * and a pagination bar: it must show 10 rows, in the server's HTML too for
 * Nuxt, move to the next page, and log nothing. Under it is a block, which
 * must show its 18 rows. Run `pnpm registry:build`
 * first. Needs the network (npm, shadcn-vue.com) and `npx playwright install
 * chromium` once.
 */
import { spawn } from "node:child_process"
import {
  existsSync,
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

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const built = join(repo, "public", "r-vue")
const LIVE = "https://niko-table.com/r-vue/"

const PAGE = `<script setup lang="ts">
import BacklogTable from "@/components/backlog-table/BacklogTable.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"

type Person = { id: string; name: string; age: number }

const data: Person[] = Array.from({ length: 25 }, (_, i) => ({
  id: String(i),
  name: \`Person \${i}\`,
  age: 20 + i,
}))
const columns: DataTableColumns<Person> = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "age", header: "Age" },
]
</script>

<template>
  <main>
    <DataTableRoot :data="data" :columns="columns">
      <DataTable>
        <DataTableHeader />
        <DataTableBody @row-click="(row: Person) => row.name" />
      </DataTable>
      <DataTablePagination />
    </DataTableRoot>
  </main>
  <BacklogTable />
</template>
`

const APPS = {
  vite: {
    page: "src/App.vue",
    checks: [["npm", "run", "build"]], // vue-tsc, then vite build
    serve: port => ["npx", "vite", "preview", "--port", port, "--strictPort"],
  },
  nuxt: {
    page: "app/pages/index.vue",
    extra: ["vue-tsc"],
    checks: [
      ["npx", "nuxt", "typecheck"],
      ["npm", "run", "build"],
    ],
    serve: () => ["node", ".output/server/index.mjs"],
    serverRendered: true,
  },
}

function run([command, ...args], cwd) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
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
        : fail(new Error(`${[command, ...args].join(" ")} failed\n${output}`)),
    )
  })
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

/** A port nothing uses, so the test never opens another project's server. */
function freePort() {
  const server = createServer()
  return new Promise(done =>
    server.listen(0, "localhost", () => {
      const { port } = server.address()
      server.close(() => done(port))
    }),
  )
}

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    const page = await fetch(url).catch(() => undefined)
    if (page?.ok) return page.text()
    await new Promise(next => setTimeout(next, 200))
  }
  throw new Error(`${url} did not answer`)
}

function expect(what, got, wanted) {
  if (got !== wanted) throw new Error(`${what}: got ${got}, wanted ${wanted}`)
}

async function testApp(name, dir, registry) {
  const app = APPS[name]
  const say = text => console.log(`${name}: ${text}`)
  mkdirSync(join(dir, name))
  await run(
    [
      "npx",
      "-y",
      "shadcn-vue@latest",
      "init",
      "-t",
      name,
      "-y",
      "-d",
      "-n",
      "app",
    ],
    join(dir, name),
  )
  const cwd = join(dir, name, "app")
  say("app created")

  const config = join(cwd, "components.json")
  writeFileSync(
    config,
    JSON.stringify({
      ...JSON.parse(readFileSync(config, "utf8")),
      registries: { "@niko-table": `${registry}/{name}.json` },
    }),
  )
  const items = JSON.parse(
    readFileSync(join(built, "registry.json"), "utf8"),
  ).items.map(item => `@niko-table/${item.name}`)
  await run(["npx", "shadcn-vue", "add", ...items, "-y", "-o"], cwd)
  if (app.extra) await run(["npm", "install", "-D", ...app.extra], cwd)
  mkdirSync(dirname(join(cwd, app.page)), { recursive: true })
  writeFileSync(join(cwd, app.page), PAGE)
  say(`${items.length} items installed`)

  for (const check of app.checks) {
    const output = await run(check, cwd)
    const warnings = output.match(/^.*\bWARN\b.*niko-table.*$/gm)
    if (warnings) throw new Error(warnings.join("\n"))
    say(`${check.join(" ")} passed`)
  }

  const port = await freePort()
  const [command, ...args] = app.serve(String(port))
  const server = spawn(command, args, {
    cwd,
    stdio: "ignore",
    env: { ...process.env, PORT: String(port), HOST: "localhost" },
  })
  const browser = await chromium.launch()
  try {
    const url = `http://localhost:${port}/`
    const html = await waitFor(url)
    if (app.serverRendered) {
      expect("rows in the HTML", html.match(/data-row-id=/g)?.length, 10 + 18)
    }
    const page = await browser.newPage()
    const logged = []
    page.on("console", message => {
      if (["error", "warning"].includes(message.type()))
        logged.push(message.text())
    })
    page.on("pageerror", error => logged.push(error.message))
    await page.goto(url, { waitUntil: "networkidle" })
    const rows = page.locator("main tbody tr[data-row-id]")
    expect("rows", await rows.count(), 10)
    await page.getByRole("button", { name: /next page/ }).click()
    expect(
      "first row on page 2",
      await rows.first().locator("td").first().innerText(),
      "Person 10",
    )
    expect(
      "rows of the block",
      await page.locator("tr[data-row-id^=ENG]").count(),
      18,
    )
    expect("console", logged.join("\n"), "")
    say("works in the browser")
  } finally {
    await browser.close()
    server.kill()
  }
}

async function main() {
  const only = process.argv[process.argv.indexOf("--app") + 1]
  const names = process.argv.includes("--app") ? [only] : Object.keys(APPS)
  if (names.some(name => !(name in APPS)))
    throw new Error(`--app takes one of ${Object.keys(APPS).join(", ")}`)

  const dir = mkdtempSync(join(os.tmpdir(), "niko-vue-"))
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
