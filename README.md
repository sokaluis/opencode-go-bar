# opencode-go-bar

[![npm version](https://img.shields.io/npm/v/opencode-go-bar?label=npm)](https://www.npmjs.com/package/opencode-go-bar)
[![license](https://img.shields.io/npm/l/opencode-go-bar)](./LICENSE)
[![ci](https://github.com/sokaluis/opencode-go-bar/actions/workflows/ci.yml/badge.svg)](https://github.com/sokaluis/opencode-go-bar/actions/workflows/ci.yml)
[![OpenCode](https://img.shields.io/badge/OpenCode-%3E%3D2.4.5-000)](https://opencode.ai)

OpenCode Go allowance bar for **OpenCode Desktop** and the **terminal UI**.

```
GO   5h ▰▱▱▱▱▱▱▱ 4%   weekly ▰▱▱▱▱▱▱▱ 5%   monthly ▰▱▱▱▱▱▱▱ 10%
GO   5h ▰▱▱▱▱▱▱▱ 4% · 1h 41m   weekly ▰▱▱▱▱▱▱▱ 5% · 4d 12h   monthly ▰▱▱▱▱▱▱▱ 10% · 20d
```

## Features

- **Three meters, one glance** — the rolling five-hour limit, the weekly limit and your monthly allowance.
- **Honest numbers** — percentages and reset times come from the same OpenCode Console data the app's usage-limits view reads.
- **Per-metric color** — muted below 70%, amber at 70%, red at 90% or when a limit is reached.
- **Optional reset countdown** — show the time until each reset next to its meter. Click the bar or run the **Toggle usage bar reset countdown** command; the choice is persisted.
- **Reset times on hover** — exactly when each window resets.
- **Native themes** — uses the app's theme variables, so it respects light and dark mode.

## Requirements

- OpenCode **2.4.5 or newer** (Desktop or terminal UI).
- Signed in to OpenCode Console with a **Go plan**. The bar reads the Go allowance from `/api/experimental/usage/limits`; without a Go plan the endpoint reports no allowance and the bar stays hidden.

## Install

```sh
opencode plugin add opencode-go-bar
```

Or add `"opencode-go-bar"` to `plugins` in `~/.config/opencode/opencode.jsonc`.

- **Desktop** loads the GUI part from the global config. Restart the app after installing.
- **Terminal UI** loads the TUI part from the same entry, in `prompt.footer.status` and `home.footer.status`. If you only want the terminal bar, list the package in `~/.config/opencode/cli.json` under `plugins` instead.

## Usage

| Action | Result |
| --- | --- |
| Click the bar | Show or hide the reset countdown |
| Command palette → **Toggle usage bar reset countdown** | Same, and bindable in Settings → Shortcuts |
| Hover a meter | Exact reset time |

The countdown answers "how long until this window refills": minutes under an hour, hours under a day, and days beyond that.

## How it works

The plugin polls `GET /api/experimental/usage/limits` on mount and every 60 seconds. The response carries the OpenCode Go meters:

| Meter | Meaning |
| --- | --- |
| `rolling` | Five-hour window, starts on first use (20% of the monthly allowance) |
| `weekly` | Resets Monday 00:00 UTC (50% of the monthly allowance) |
| `monthly` | Billing-cycle allowance |

The endpoint is marked experimental by OpenCode; if it changes, the plugin will need an update.

## Configuration

The thresholds and cell count live in `src/gui.tsx`:

```ts
const WARN_AT = 70   // amber from here
const LIMIT_AT = 90  // red from here
const CELLS = 8      // mini-bar resolution
```

Change them, then rebuild.

## Development

```sh
npm run build   # builds dist/gui-experimental.cjs in a temporary workspace
npm pack        # inspect the tarball contents
```

The bundle is compiled against `@opencode/plugin@2.4.5` with the official Vite preset (`@opencode/plugin/gui/vite`). To target a newer SDK, bump the version in `build.sh` and rebuild. `npm pack` and `npm publish` run `npm run check`, which fails when `dist/` is older than `src/gui.tsx`.

### Releasing

1. Bump `version` in `package.json` and add a `CHANGELOG.md` entry.
2. Run `npm run build` and commit the rebuilt bundle.
3. Tag the release: `git tag vX.Y.Z && git push origin vX.Y.Z`.

The publish workflow runs on version tags and publishes with provenance. It expects an `NPM_TOKEN` repository secret, or npm trusted publishing configured for this repository. Publishing manually works too: `npm publish`.

## Troubleshooting

- **Nothing shows in Desktop** — restart the app after installing; the GUI bundle is read at startup.
- **Nothing shows anywhere** — check that you are signed in to the OpenCode Console and that your plan is Go. Without a Go plan there is no allowance to show.
- **Two bars in Desktop** — a local copy of the plugin is also registered. Remove the local `./plugins/...` entry from `opencode.jsonc` and keep only the package.

## Changelog

See [CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE)
