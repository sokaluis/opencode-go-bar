import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"

type Meter = { percent: number; limited: boolean; resetsAt: number }
type GoLimits = { rolling: Meter; weekly: Meter; monthly: Meter }
type UsageLimits = { go?: GoLimits }

const METERS = [
  ["rolling", "5h"],
  ["weekly", "weekly"],
  ["monthly", "monthly"],
] as const
const REFRESH_MS = 60_000

export default Plugin.define({
  id: "usage.footer",
  setup(context) {
    const [limits, setLimits] = createSignal<UsageLimits | null>(null)
    const location = context.location ?? context.data.location.default()

    let disposed = false
    let reported = false

    const refresh = async () => {
      try {
        const response = await context.client.experimental.usage.limits(
          location ? { location: { directory: location.directory } } : undefined,
        )
        if (disposed) return
        setLimits(response.data)
      } catch (error) {
        // Keep the last known values and report the failure once, so an empty bar is never silent.
        if (disposed || reported) return
        reported = true
        context.ui.toast.show({
          title: "Usage bar",
          message: `Could not read usage limits: ${error instanceof Error ? error.message : String(error)}`,
          variant: "warning",
        })
      }
    }

    const Bar = () => {
      const go = limits()?.go
      if (!go) return null
      const meters = METERS.map(([key, label]) => ({ label, meter: go[key] }))
      const limited = meters.some(({ meter }) => meter.limited)
      const peak = Math.max(...meters.map(({ meter }) => meter.percent))
      const color = limited || peak >= 90
        ? context.theme.text.feedback.error.base
        : peak >= 70
          ? context.theme.text.feedback.warning.base
          : context.theme.text.muted
      const value = meters
        .map(({ label, meter }) => `${label} ${meter.limited ? "limit" : `${Math.round(meter.percent)}%`}`)
        .join(" · ")
      return <text fg={color}>GO {value}</text>
    }

    void refresh()
    const timer = setInterval(() => void refresh(), REFRESH_MS)
    const stopEvents = context.data.on("session.execution.succeeded", () => void refresh())
    const stopPrompt = context.ui.slot({ append: "prompt.footer.status", render: () => <Bar /> })
    const stopHome = context.ui.slot({ append: "home.footer.status", render: () => <Bar /> })

    return () => {
      disposed = true
      clearInterval(timer)
      stopEvents()
      stopPrompt()
      stopHome()
    }
  },
})
