import { Command, Plugin, Slot, usePlugin } from "@opencode/plugin/gui"
import { Schema } from "effect"
import { Show, createSignal, onCleanup, onMount } from "solid-js"

type Meter = { percent: number; limited: boolean; resetsAt: number }
type GoLimits = { rolling: Meter; weekly: Meter; monthly: Meter }
type UsageLimits = { go?: GoLimits }

const METERS = [
  ["rolling", "5h"],
  ["weekly", "weekly"],
  ["monthly", "monthly"],
] as const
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

function UsageBar(props: { reset: () => boolean; onToggle: () => void }) {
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
          onClick={props.onToggle}
          title="Click to show or hide the reset countdown"
          style={{
            display: "flex",
            "justify-content": "flex-end",
            "align-items": "center",
            gap: "16px",
            padding: "2px 12px",
            "font-size": "11px",
            "font-family": ctx.appearance.font("mono"),
            cursor: "pointer",
          }}
        >
          <span style={{ color: "var(--text-weak)" }}>GO</span>
          {METERS.map(([key, name]) => {
            const meter = value()[key]
            const cells = filled(meter.percent)
            return (
              <span
                title={`${name}: ${formatValue(meter)} · resets ${new Date(meter.resetsAt).toLocaleString()}`}
                style={{ display: "flex", "align-items": "center", gap: "6px" }}
              >
                <span style={{ color: "var(--text-weak)" }}>{name}</span>
                <span style={{ display: "flex", gap: "2px" }}>
                  {Array.from({ length: CELLS }, (_, index) => (
                    <span
                      style={{
                        width: "6px",
                        height: "9px",
                        "border-radius": "1px",
                        background: index < cells ? color(meter) : "var(--text-weak)",
                        opacity: index < cells ? 1 : 0.25,
                      }}
                    />
                  ))}
                </span>
                <span style={{ color: color(meter) }}>{formatValue(meter)}</span>
                {props.reset() && (
                  <>
                    <span style={{ color: "var(--text-weak)", opacity: 0.6 }}>·</span>
                    <span style={{ color: "var(--text-weak)" }}>{remaining(meter.resetsAt, now())}</span>
                  </>
                )}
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
    const reset = ctx.storage.store("reset", {
      schema: Schema.Struct({ on: Schema.Boolean }),
      initial: { on: false },
    })
    const showReset = () => reset.value?.on ?? false
    const toggle = () => reset.set({ on: !showReset() })

    ctx.add(Command, {
      id: "toggle",
      title: "Toggle usage bar reset countdown",
      description: "Show or hide the time until each usage window resets",
      group: "Usage",
      section: "general",
      run: toggle,
    })

    ctx.add(Slot, {
      at: "window.bottom",
      render: () => <UsageBar reset={showReset} onToggle={toggle} />,
    })
  },
})
