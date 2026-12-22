import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import type { TimePeriod } from "../../hooks/use-referrals-data"

const PERIODS: Array<{ value: TimePeriod; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "total", label: "Total" },
]

/**
 * Windows the referral data sources can actually serve: the storage contract
 * exposes a trailing-24h figure and all-time totals, and the trader stats are
 * all-time aggregates. Mid ranges (7d/30d/90d) stay visible but disabled so
 * the filter cannot relabel lifetime numbers as a window nobody verifies
 * (issue 1198).
 */
export const SUPPORTED_REFERRAL_PERIODS: ReadonlySet<TimePeriod> = new Set([
  "24h",
  "total",
] as const)

const UNSUPPORTED_REASON =
  "Not available yet: referral metrics only support the 24h and lifetime windows."

type Props = {
  value: TimePeriod
  onChange: (p: TimePeriod) => void
}

export function TimePeriodFilter({ value, onChange }: Props) {
  return (
    <div
      role="group"
      aria-label="Time period"
      className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5"
    >
      {PERIODS.map((p) => {
        const supported = SUPPORTED_REFERRAL_PERIODS.has(p.value)
        return (
          <Button
            key={p.value}
            variant="ghost"
            size="sm"
            aria-pressed={value === p.value}
            aria-disabled={!supported || undefined}
            disabled={!supported}
            title={supported ? undefined : UNSUPPORTED_REASON}
            onClick={() => onChange(p.value)}
            className={cn(
              "rounded-md px-2.5 py-1 text-11 font-medium transition-colors",
              value === p.value && supported
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground",
              !supported && "opacity-50",
            )}
          >
            {p.label}
          </Button>
        )
      })}
    </div>
  )
}
