const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")

const METERS = [
  { key: "rolling", label: "5h" },
  { key: "weekly", label: "weekly" },
  { key: "monthly", label: "monthly" },
]
const CELLS = 8
const REFRESH_MS = 60_000
const LIMITS_PATH = "/api/experimental/usage/limits"

function tone(meter) {
  if (meter.limited || meter.percent >= 90) return "status-danger"
  if (meter.percent >= 70) return "status-warning"
  return "text-weak"
}

function filled(percent) {
  if (percent <= 0) return 0
  return Math.min(CELLS, Math.max(1, Math.ceil((percent / 100) * CELLS)))
}

function formatValue(meter) {
  return meter.limited ? "limit" : `${Math.round(meter.percent)}%`
}

function remaining(resetsAt, now) {
  const minutes = Math.ceil((resetsAt - now) / 60_000)
  if (minutes <= 0) return "now"
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    const rest = minutes % 60
    return rest ? `${hours}h ${rest}m` : `${hours}h`
  }
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  return rest ? `${days}d ${rest}h` : `${days}d`
}

module.exports = plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server")
  const Store = ctx.GetService("Store")
  const tick = ctx.CreateSignal()
  const showReset = Store.Value("show-reset", false)

  // Last known good reading: keeps the bar on screen while a refresh is in
  // flight, so the slot never collapses to zero height and blinks.
  let lastGo = null

  const toggle = () => {
    showReset.Set(!showReset.Get())
  }

  ctx.AddCommand({
    id: "toggle-reset",
    title: "Toggle usage bar reset countdown",
    description: "Show or hide the time until each usage window resets",
    group: "Usage",
    section: "general",
    run: toggle,
  })

  const timer = setInterval(() => tick.Fire(), REFRESH_MS)
  ctx.Disposing.Connect(() => clearInterval(timer))

  function meterGroup(name, meter) {
    const tint = tone(meter)
    const cells = filled(meter.percent)
    const children = [
      ui.text(name, { size: 11, color: "text-weak", mono: true }),
      ui.row(
        { gap: 2 },
        Array.from({ length: CELLS }, (_, index) =>
          index < cells
            ? ui.box({ w: 6, h: 9, radius: 1, fill: tint })
            : ui.box({ w: 6, h: 9, radius: 1, fill: "text-weak", opacity: 0.25 }),
        ),
      ),
      ui.text(formatValue(meter), { size: 11, color: tint, mono: true }),
    ]

    if (showReset.Get()) {
      children.push(ui.text("·", { size: 11, color: "text-weak", opacity: 0.6, mono: true }))
      children.push(ui.text(remaining(meter.resetsAt, Date.now()), { size: 11, color: "text-weak", mono: true }))
    }

    return ui.tooltip({}, [
      ui.row({ gap: 6, align: "center" }, children),
      ui.text(`${name}: ${formatValue(meter)} · resets ${new Date(meter.resetsAt).toLocaleString()}`, {
        size: 11,
      }),
    ])
  }

  ctx.AddSlot({
    id: "usage-bar",
    at: "window.bottom",
    order: 10,
    render: (view) => {
      // The cache version only moves on the refresh tick: toggling the mode
      // re-renders from the cached reading instead of refetching it.
      const res = Server.Resource(LIMITS_PATH, tick.Version())
      const version = `${res.generation}:${showReset.Version()}`

      return view.Memo("usage-bar", version, () => {
        const payload = res.json?.data ?? res.json
        const go = payload?.go
        if (go) lastGo = go

        if (!lastGo) {
          if (res.status === "error") {
            return ui.tooltip({}, [
              ui.text("GO", { size: 11, color: "status-warning", mono: true }),
              ui.text(`Could not read usage limits: ${res.error ?? "unknown error"}`, { size: 11 }),
            ])
          }
          return null
        }

        return ui.box(
          {
            w: "full",
            justify: "end",
            align: "center",
            gap: 16,
            py: 2,
            px: 12,
            cursor: "pointer",
            onPress: toggle,
          },
          [
            ui.text("GO", {
              size: 11,
              color: res.status === "error" ? "status-warning" : "text-weak",
              mono: true,
            }),
            ...METERS.map(({ key, label }) => meterGroup(label, lastGo[key])),
          ],
        )
      })
    },
  })
})
