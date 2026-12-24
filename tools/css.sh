#!/bin/sh
# Builds site/style.css from src/tailwind.css with the Tailwind CSS compiler. Usage: sh tools/css.sh
# The compiler is installed outside this folder, because the folder is a slow network drive.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
tw=${TAILWIND_DIR:-/tmp/tw}; work=$tw/work
[ -x "$tw/node_modules/.bin/tailwindcss" ] || { mkdir -p "$tw"; (cd "$tw" && npm init -y >/dev/null && npm install --silent tailwindcss@4.3.5 @tailwindcss/cli@4.3.5); }
rm -rf "$work"; mkdir -p "$work/src" "$work/site"
cp "$here/src/tailwind.css" "$work/src/"; cp "$here"/site/*.js "$here/site/index.html" "$work/site/"
(cd "$work" && "$tw/node_modules/.bin/tailwindcss" -i src/tailwind.css -o style.css 2>&1 | tail -1)
grep -q -- '--color-lime' "$work/src/tailwind.css" && [ "$(wc -c < "$work/style.css")" -gt 15000 ] || { echo "style.css looks wrong, not copied"; exit 1; }
cp "$work/style.css" "$here/site/style.css"
echo "Built site/style.css, $(wc -c < "$work/style.css") bytes"
