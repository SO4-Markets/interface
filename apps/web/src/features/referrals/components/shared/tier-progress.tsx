import { Card } from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"
import { getNextTier, getTierByLevel } from "../../data/tiers"
import { formatUsd } from "@/shared/lib/format"

type Props = {
  tier: 1 | 2 | 3
  /**
   * All-time referred volume qualifying the affiliate for the next tier, or
   * `null` when the qualifying figure has not loaded. `null` keeps the
   * confirmed tier visible without inventing progress (issue 1199).
   */
  volumeUsd: number | null
}

function TierPill({
  level,
}: {
  level: ReturnType<typeof getTierByLevel>
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-10 font-semibold ring-1",
        level.colorClass,
        level.ringClass,
      )}
    >
      {level.label}
    </span>
  )
}

export function TierProgress({ tier, volumeUsd }: Props) {
  const current = getTierByLevel(tier)
  const next = getNextTier(tier)

  if (!next) {
    return (
      <div
        role="status"
        aria-label="tier progress"
        className="flex items-center gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/[0.06] px-4 py-2.5"
      >
        <TierPill level={current} />
        <span className="text-xs font-medium text-yellow-400">Maximum tier reached!</span>
        {volumeUsd !== null && (
          <span className="text-11 text-muted-foreground">
            All-time referred volume: {formatUsd(volumeUsd, { compact: true })}
          </span>
        )}
      </div>
    )
  }

  if (volumeUsd === null) {
    return (
      <Card role="status" aria-label="tier progress" className="rounded-lg px-4 py-3">
        <div className="flex items-center gap-2">
          <TierPill level={current} />
          <span className="text-11 font-medium text-muted-foreground">
            Tier progress unavailable
          </span>
        </div>
        <p className="mt-1 text-10 text-muted-foreground">
          Your confirmed tier is shown. Referred volume is still loading.
        </p>
      </Card>
    )
  }

  const progress = Math.min((volumeUsd / next.minVolumeUsd) * 100, 100)
  const thresholdReached = volumeUsd >= next.minVolumeUsd
  const remaining = Math.max(next.minVolumeUsd - volumeUsd, 0)

  return (
    <Card
      role="status"
      aria-label="tier progress"
      className="rounded-lg px-4 py-3"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TierPill level={current} />
          <span className="text-11 text-muted-foreground">→</span>
          <TierPill level={next} />
        </div>
        <span className="text-11 text-muted-foreground" aria-label="remaining volume">
          {thresholdReached
            ? "Threshold reached — tier updates on-chain"
            : `${formatUsd(remaining, { compact: true })} more needed`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`progress to ${next.label}`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-base ease-out motion-reduce:transition-none"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-1.5 text-10 text-muted-foreground">
        Progress uses all-time referred volume and ignores the chart period filter.
      </p>
    </Card>
  )
}
