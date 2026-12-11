import { Command, Plugin, Slot, usePlugin } from "@opencode/plugin/gui"
import { Schema } from "effect"
import { Show, createSignal, onCleanup, onMount } from "solid-js"

type Meter = { percent: number; limited: boolean; resetsAt: number }
type GoLimits = { rolling: Meter; weekly: Meter; monthly: Meter }
type UsageLimits = { go?: GoLimits }
type View = "detailed" | "compact" | "reset"

const METERS = [
  ["rolling", "5h"],
  ["weekly", "weekly"],
  ["monthly", "monthly"],
] as const
const VIEWS: View[] = ["detailed", "compact", "reset"]
const REFRESH_MS = 60_000
const WARN_AT = 70
const LIMIT_AT = 90
const CELLS = 8

function color(meter: Meter) {
  if (meter.limited || meter.percent >= LIMIT_AT) return "var(--error-text)"
  if (meter.percent >= WARN_AT) return "var(--warning-text)"
  return "var(--text-weak)"
}

function filled(percent: number) {
  if (percent <= 0) return 0
  return Math.min(CELLS, Math.max(1, Math.round((percent / 100) * CELLS)))
}

function formatValue(meter: Meter) {
  return meter.limited ? "limit" : `${Math.round(meter.percent)}%`
}

function remaining(resetsAt: number, now: number) {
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

function UsageBar(props: { view: () => View; onCycle: () => void }) {
  const ctx = usePlugin()
  const [limits, setLimits] = createSignal<UsageLimits | null>(null)
  const [now, setNow] = createSignal(Date.now())

  let disposed = false

  const refresh = async () => {
    try {
      const response = await ctx.client.experimental.usage.limits()
      if (disposed) return
      setLimits(response.data)
    } catch {
      // Keep the last known values: a Console hiccup must not blank the bar.
    }
  }

  onMount(() => {
    void refresh()
    const timer = setInterval(() => {
      setNow(Date.now())
      void refresh()
    }, REFRESH_MS)
    onCleanup(() => {
      disposed = true
      clearInterval(timer)
    })
  })

  const go = () => limits()?.go

  return (
    <Show when={go()}>
      {(value) => (
        <div
          onClick={props.onCycle}
          title="Click to cycle detailed, compact and reset views"
          style={{
            display: "flex",
            "justify-content": "flex-end",
            "align-items": "center",
            gap: "12px",
            padding: "2px 12px",
            "font-size": "11px",
            "font-family": ctx.appearance.font("mono"),
            cursor: "pointer",
          }}
        >
          <span style={{ color: "var(--text-weak)" }}>GO</span>
          {METERS.map(([key, name]) => {
            const meter = value()[key]
            const view = props.view()
            if (view === "compact") {
              return (
                <span style={{ color: color(meter) }}>
                  {name} {formatValue(meter)}
                </span>
              )
            }
            if (view === "reset") {
              return (
                <span
                  title={`${name}: resets ${new Date(meter.resetsAt).toLocaleString()}`}
                  style={{ color: color(meter) }}
                >
                  {name} {remaining(meter.resetsAt, now())}
                </span>
              )
            }
            const cells = filled(meter.percent)
            return (
              <span
                title={`${name}: ${formatValue(meter)} · resets ${new Date(meter.resetsAt).toLocaleString()}`}
                style={{ display: "flex", "align-items": "center", gap: "6px", color: color(meter) }}
              >
                <span>{name}</span>
                <span style={{ display: "flex", gap: "2px" }}>
                  {Array.from({ length: CELLS }, (_, index) => (
                    <span
                      style={{
                        width: "6px",
                        height: "9px",
                        "border-radius": "1px",
                        background: index < cells ? "currentColor" : "var(--text-weak)",
                        opacity: index < cells ? 1 : 0.25,
                      }}
                    />
                  ))}
                </span>
                <span>{formatValue(meter)}</span>
              </span>
            )
          })}
        </div>
      )}
    </Show>
  )
}

export default Plugin.define({
  setup(ctx) {
    const view = ctx.storage.store("view", {
      schema: Schema.Struct({ index: Schema.Number }),
      initial: { index: 0 },
    })
    const current = () => VIEWS[view.value?.index ?? 0] ?? "detailed"
    const cycle = () => {
      view.set({ index: ((view.value?.index ?? 0) + 1) % VIEWS.length })
    }

    ctx.add(Command, {
      id: "toggle",
      title: "Cycle usage bar view",
      description: "Cycle the usage bar through detailed, compact and reset views",
      group: "Usage",
      section: "general",
      run: cycle,
    })

    ctx.add(Slot, {
      at: "window.bottom",
      render: () => <UsageBar view={current} onCycle={cycle} />,
    })
  },
})
