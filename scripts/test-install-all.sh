#!/usr/bin/env bash
# Installs the locally built registry into a fresh Vite app for every shadcn
# style, 4 at a time (about 10 minutes), and prints "<style> PASS|FAIL".
# Run `pnpm run registry:build` first. Apps and logs stay in the printed folder.
# `default` is expected to FAIL: 34 type errors in shadcn's old ui components.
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
  if (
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
  ) >"$log" 2>&1 </dev/null; then
    echo "$style PASS"
  else
    echo "$style FAIL"
  fi
}
export -f one
export REPO WORK

echo "Apps and logs: $WORK"
{
  for base in base radix aria ui-sdk; do
    for preset in vega nova maia lyra mira luma rhea sera; do
      echo "$base-$preset"
    done
  done
  printf '%s\n' new-york new-york-v4 default
} | xargs -P 4 -I{} bash -c 'one {}' | tee "$WORK/results.txt"

! grep -q ' FAIL$' "$WORK/results.txt"
