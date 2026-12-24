// Usage: node init-artifact.mjs <new-folder>
// Unpacks a Vite + React + shadcn/ui + Niko Table project and installs it.
// Needs the npm registry only.
import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { dirname, join, resolve } from "node:path"
import process from "node:process"

const [major, minor] = process.versions.node.split(".").map(Number)
if (major < 20 || (major === 20 && minor < 19)) {
  console.error(`Node 20.19 or newer is needed; this is ${process.version}.`)
  process.exit(1)
}

const name = process.argv[2]
if (!name) {
  console.error("Usage: node init-artifact.mjs <new-folder>")
  process.exit(1)
}
const target = resolve(name)
if (existsSync(target)) {
  console.error(`${target} already exists. Pick a new folder name.`)
  process.exit(1)
}

const assets = join(import.meta.dirname, "../assets")
cpSync(join(assets, "template"), target, { recursive: true })
const components = join(assets, "components")
for (const part of readdirSync(components)) {
  const files = JSON.parse(readFileSync(join(components, part), "utf8"))
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(target, path)), { recursive: true })
    writeFileSync(join(target, path), content)
  }
}

const install = spawnSync("npm install --no-audit --no-fund", {
  cwd: target,
  stdio: "inherit",
  shell: true,
})
if (install.status !== 0) {
  console.error(`npm install failed. Fix it, then run it again in ${target}.`)
  process.exit(1)
}
console.log(`
Ready: ${target}
1. Edit src/App.tsx (a working table) and the <title> in index.html.
2. npm run build
3. The finished page is dist/index.html, one self-contained file.`)
