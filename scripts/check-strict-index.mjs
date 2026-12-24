#!/usr/bin/env node
/**
 * Type-checks every base's `niko-table/` folder with `noUncheckedIndexedAccess`
 * on: users copy it into projects that have the flag (issue #529). Examples,
 * blocks and tests are not held to it.
 */
import { spawn } from "node:child_process"

const CONFIGS = [
  "tsconfig.json",
  "tsconfig.radix.json",
  "tsconfig.aria.json",
  "tsconfig.ui-sdk.json",
]

const check = config =>
  new Promise((resolve, reject) => {
    const args = ["--noEmit", "--pretty", "false", "-p", config]
    const tsc = spawn(
      "node_modules/.bin/tsc",
      [...args, "--noUncheckedIndexedAccess"],
      { stdio: ["ignore", "pipe", "inherit"] },
    )
    let output = ""
    tsc.stdout.on("data", data => (output += data))
    tsc.on("error", reject)
    tsc.on("close", code => {
      const errors = output.split("\n").filter(line => /error TS\d+/.test(line))
      // An error with no file is tsc itself failing: nothing was checked.
      const ours = errors.filter(
        line =>
          /^src\/registry\/bases\/[^/]+\/niko-table\//.test(line) ||
          line.startsWith("error"),
      )
      if (code !== 0 && errors.length === 0)
        ours.push(`${config}: tsc failed (${code})\n${output}`)
      resolve(ours)
    })
  })

const errors = (await Promise.all(CONFIGS.map(check))).flat()
if (errors.length > 0) {
  console.error(errors.join("\n"))
  console.error(`\n${errors.length} errors with noUncheckedIndexedAccess on`)
  process.exit(1)
}
console.log("No errors in niko-table/ with noUncheckedIndexedAccess on")
