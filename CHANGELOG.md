# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.2] - 2026-12-14

### Fixed

- Mini-bar cells did not repaint when the usage percentages changed: the cell opacity was captured once at creation and the background effect compared stale values. Cells now derive from accessors, so both the fill and the color update on every refresh.
- Cell fill now rounds up per segment instead of to the nearest cell, so any partial segment lights up: 15% of an 8-cell bar shows 2 cells, not 1. The percentage next to it stays exact.

## [0.2.0] - 2026-12-11

### Added

- Optional reset countdown next to each meter (`5h ▰▱▱▱ 4% · 1h 41m`). Click the bar or run the command to show or hide it.
- MIT license.
- This changelog.
- npm metadata: `publishConfig`, `devDependencies`, a `check` script, and a tarball freshness check (`prepack`).
- GitHub repository, CI workflow, and a provenance publishing workflow for version tags.

### Changed

- The palette command is now **Toggle usage bar reset countdown** (id `usage.toggle` is unchanged for existing keybinds).
- README rewritten with install, usage, configuration, development, compatibility and troubleshooting sections.
- Build script uses the local Vite binary instead of `npx`, so publishing never depends on the npx cache.

## [0.1.0] - 2026-12-11

### Added

- OpenCode Go allowance bar for OpenCode Desktop (`window.bottom`) and the terminal UI (`prompt.footer.status` and `home.footer.status`).
- Rolling 5-hour, weekly and monthly meters with explicit labels.
- Detailed view with eight-cell meters and a compact text view. Click the bar or run the **Toggle usage bar detail** command to switch; the choice is persisted.
- Per-metric color thresholds: muted below 70%, amber at 70%, red at 90% or when the limit is reached.
- Exact reset time on hover.
- Refresh on mount, every 60 seconds, and (terminal UI) after a successful session execution.

### Notes

- The GUI bundle is built against `@opencode/plugin@2.4.5`.
- `0.0.0-stage` was the first staging publish.
