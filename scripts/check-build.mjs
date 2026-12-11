import { statSync } from "node:fs"

const bundle = "dist/gui-experimental.cjs"
const source = "src/gui.tsx"

const bundleTime = statSync(bundle).mtimeMs
const sourceTime = statSync(source).mtimeMs

if (bundleTime < sourceTime) {
  console.error(`error: ${bundle} is older than ${source}. Run "npm run build" first.`)
  process.exit(1)
}

console.log(`${bundle} is up to date.`)
