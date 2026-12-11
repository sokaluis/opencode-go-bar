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

function UsageBar(props: { compact: () => boolean; onToggle: () => void }) {
  const ctx = usePlugin()
  const [limits, setLimits] = createSignal<UsageLimits | null>(null)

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
    const timer = setInterval(() => void refresh(), REFRESH_MS)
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
          title="Click to switch between compact and detailed"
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
            if (props.compact()) {
              return (
                <span style={{ color: color(meter) }}>
                  {name} {formatValue(meter)}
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
    const mode = ctx.storage.store("mode", {
      schema: Schema.Struct({ compact: Schema.Boolean }),
      initial: { compact: false },
    })
    const compact = () => mode.value?.compact ?? false
    const toggle = () => mode.set({ compact: !compact() })

    ctx.add(Command, {
      id: "toggle",
      title: "Toggle usage bar detail",
      description: "Switch the usage bar between compact text and detailed meters",
      group: "Usage",
      section: "general",
      run: toggle,
    })

    ctx.add(Slot, {
      at: "window.bottom",
      render: () => <UsageBar compact={compact} onToggle={toggle} />,
    })
  },
})
