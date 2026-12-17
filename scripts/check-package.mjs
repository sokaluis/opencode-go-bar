#!/usr/bin/env node
/**
 * Package check for opencode-go-bar.
 *
 * Dependency-free on purpose: CI runs it before installing anything, and a
 * publishing mistake should never depend on a working toolchain.
 *
 * It verifies that the package still matches the Psychoscript layout OpenCode
 * Desktop 2.6 expects:
 *   - `exports` points at files that exist,
 *   - `gui/plugin.toml` is a valid manifest,
 *   - `gui/init.js` parses as CommonJS,
 *   - the removed legacy Electron bundle is really gone.
 */
import { existsSync, readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { Script } from "node:vm"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const errors = []
const fail = (message) => errors.push(message)

// ---------------------------------------------------------------- package.json

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"))

for (const [name, target] of Object.entries(pkg.exports ?? {})) {
  if (!existsSync(resolve(root, target))) fail(`exports["${name}"] points to a missing file: ${target}`)
}
if (pkg.exports?.["./gui-experimental"] !== "./gui/plugin.toml") {
  fail('exports["./gui-experimental"] must be "./gui/plugin.toml" (Psychoscript manifest)')
}
if (pkg.exports?.["./tui"] !== "./tui.tsx") fail('exports["./tui"] must be "./tui.tsx"')
if (!existsSync(resolve(root, "tui.tsx"))) fail("tui.tsx is missing")

for (const legacy of ["dist", "src", "build.sh", "vite.config.ts"]) {
  if (existsSync(resolve(root, legacy))) fail(`legacy Electron bundle artifact is still present: ${legacy}`)
}

// ---------------------------------------------------------------- mini TOML

function parseToml(source) {
  const root = {}
  let current = root
  for (const raw of source.split("\n")) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const table = line.match(/^\[\[?([^\]]+)\]\]?$/)
    if (table) {
      const key = table[1].trim()
      if (line.startsWith("[[")) {
        const array = root[key] ?? (root[key] = [])
        current = {}
        array.push(current)
      } else {
        current = root[key] ?? (root[key] = {})
      }
      continue
    }
    const pair = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/)
    if (!pair) continue
    const [, key, rawValue] = pair
    let value = rawValue.trim()
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1)
    else if (value === "true" || value === "false") value = value === "true"
    else if (/^-?\d+$/.test(value)) value = Number(value)
    else if (value.startsWith("[")) {
      try {
        value = JSON.parse(value.replace(/'/g, '"'))
      } catch {
        value = rawValue
      }
    }
    current[key] = value
  }
  return root
}

// ---------------------------------------------------------------- manifest

const manifestPath = resolve(root, "gui/plugin.toml")
if (!existsSync(manifestPath)) {
  fail("gui/plugin.toml is missing")
} else {
  const manifest = parseToml(readFileSync(manifestPath, "utf8"))
  for (const key of ["id", "name", "version", "contract"]) {
    if (!manifest[key]) fail(`gui/plugin.toml is missing the required field "${key}"`)
  }
  if (manifest.id && !/^[a-z][a-z0-9-]{0,63}$/.test(manifest.id)) {
    fail(`gui/plugin.toml id "${manifest.id}" must be lowercase letters, digits and hyphens`)
  }
  if (manifest.version && manifest.version !== pkg.version) {
    fail(`gui/plugin.toml version "${manifest.version}" does not match package version "${pkg.version}"`)
  }
  if (manifest.contract && !/^\d+\.\d+$/.test(manifest.contract)) {
    fail(`gui/plugin.toml contract "${manifest.contract}" must be MAJOR.MINOR`)
  }
  const entry = manifest.entry ?? "init.js"
  if (!/^[A-Za-z0-9_./-]+\.js$/.test(entry)) fail(`gui/plugin.toml entry "${entry}" must be a .js file`)
  if (!existsSync(resolve(root, "gui", entry))) fail(`gui/plugin.toml entry "${entry}" does not exist`)
  if (manifest.capabilities !== undefined && !Array.isArray(manifest.capabilities)) {
    fail("gui/plugin.toml capabilities must be an array")
  }
}

// ---------------------------------------------------------------- entry module

const entryFile = resolve(root, "gui/init.js")
if (!existsSync(entryFile)) {
  fail("gui/init.js is missing")
} else {
  const source = readFileSync(entryFile, "utf8")
  try {
    new Script(source, { filename: entryFile })
  } catch (error) {
    fail(`gui/init.js does not parse: ${error.message}`)
  }
  if (/\bimport\s+[^;]*\bfrom\b/.test(source)) fail("gui/init.js must be CommonJS: ES imports do not load")
  if (!/module\.exports\s*=/.test(source)) fail("gui/init.js must export the window half with module.exports")
}

// ---------------------------------------------------------------- report

if (errors.length) {
  console.error("package check failed:")
  for (const message of errors) console.error(`  - ${message}`)
  process.exit(1)
}

console.log(`opencode-go-bar ${pkg.version} is ready to publish.`)
