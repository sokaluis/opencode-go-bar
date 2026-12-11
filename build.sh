#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$root/dist"
cp -R "$root/src" "$root/vite.config.ts" "$tmp/"
cat > "$tmp/package.json" <<'JSON'
{
  "name": "usage-bar-build",
  "private": true,
  "type": "module",
  "devDependencies": {
    "@opencode/plugin": "2.4.5",
    "solid-js": "^1.9.0",
    "vite": "^7.0.0",
    "vite-plugin-solid": "^2.11.0"
  }
}
JSON
cd "$tmp"
npm install --no-audit --no-fund --silent
./node_modules/.bin/vite build
cp "$tmp/dist/gui-experimental.cjs" "$root/dist/gui-experimental.cjs"
echo "built $root/dist/gui-experimental.cjs"
