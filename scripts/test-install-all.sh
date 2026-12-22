#!/usr/bin/env bash
# Installs the locally built registry into a fresh Vite app for every shadcn
# style, 4 at a time (about 10 minutes), and prints "<style> PASS|FAIL".
# STYLES="base-nova aria-nova" tests only those styles.
# Run `pnpm run registry:build` first. Apps and logs stay in the printed folder.
# `default` is expected to FAIL: 17 type errors (the log prints each twice) in
# shadcn's old ui components. Exits 0 when nothing else fails.
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
mkdir "$WORK/apps" "$WORK/logs"

one() {
  local style=$1 base preset legacy=
  local app=$WORK/apps/$style log=$WORK/logs/$style.log
  case $style in
    # `init` cannot create the old styles: start from a Radix app, then rename.
    new-york | new-york-v4 | default) base=radix preset=nova legacy=1 ;;
    ui-sdk-*) base=ui-sdk preset=${style#ui-sdk-} ;;
    *) base=${style%%-*} preset=${style#*-} ;;
  esac
  # Not an `if` condition: bash ignores `set -e` inside one.
  (
    set -e
    cd "$WORK/apps"
    npx -y shadcn@latest init -t vite -b "$base" -p "$preset" -n "$style" --no-monorepo -y
    node -e '
      const fs = require("fs")
      const [file, style, legacy] = process.argv.slice(1)
      const config = JSON.parse(fs.readFileSync(file, "utf8"))
      if (legacy) config.style = style
      else if (config.style !== style) throw new Error(`init made ${config.style}, not ${style}`)
      fs.writeFileSync(file, JSON.stringify(config, null, 2) + "\n")
    ' "$app/components.json" "$style" "$legacy"
    node "$REPO/scripts/test-install-local.mjs" --base "$base" --app "$app"
  ) >"$log" 2>&1 </dev/null
  if [ $? -eq 0 ]; then
    echo "$style PASS"
  else
    echo "$style FAIL"
  fi
}
styles() {
  local base preset
  if [ -n "${STYLES:-}" ]; then
    printf '%s\n' $STYLES
    return
  fi
  for base in base radix aria ui-sdk; do
    for preset in vega nova maia lyra mira luma rhea sera; do
      echo "$base-$preset"
    done
  done
  printf '%s\n' new-york new-york-v4 default
}

# True when the run reached its end and failed only on the known type errors
# (and so the build). shortcut: counts errors, as line numbers move with edits.
known_failure() {
  awk '
    $0 == "  PASS  smoke test" { finished = 1 }
    /^  FAIL  typecheck \([0-9]+ errors\)$/ {
      errors = substr($3, 2) + 0
      if (errors >= 1 && errors <= 17) known = 1
      else bad = 1
      next
    }
    /^  FAIL  / && $0 != "  FAIL  build" { bad = 1 }
    END { exit !(known && finished && !bad) }
  ' "$1"
}

# A style with no result line counts as failed.
check() {
  local style status=0
  for style in $(styles); do
    grep -qx "$style PASS" "$WORK/results.txt" && continue
    [ "$style" = default ] && grep -qx "default FAIL" "$WORK/results.txt" &&
      known_failure "$WORK/logs/default.log" && continue
    echo "Unexpected result: $style (end of its log below)"
    tail -n 60 "$WORK/logs/$style.log"
    status=1
  done
  return $status
}

export -f one
export REPO WORK

echo "Apps and logs: $WORK"
styles | xargs -P 4 -I{} bash -c 'one {}' | tee "$WORK/results.txt"

check
