import { useMemo } from "react"
import { POOL_MARKETS } from "../data/markets"
import type { PoolsTimeRange } from "./use-pools-time-range"
import type { PoolBalanceSnapshot } from "@/lib/graphql/types"

const DAY_MS = 86_400_000

const RANGE_DURATION_MS: Record<Exclude<PoolsTimeRange, "total">, number> = {
  "7d": 7 * DAY_MS,
  "30d": 30 * DAY_MS,
  "90d": 90 * DAY_MS,
}

/**
 * Filters balance snapshots to the requested time range and sorts them
 * chronologically (ascending by timestamp, then ledger) without fabricating
 * missing entries (issue #1189).
 */
export function filterSnapshotsByTimeRange(
  snapshots: Array<PoolBalanceSnapshot>,
  timeRange: PoolsTimeRange,
  nowMs: number = Date.now(),
): Array<PoolBalanceSnapshot> {
  const cutoffMs =
    timeRange === "total" ? null : nowMs - RANGE_DURATION_MS[timeRange]

  return snapshots
    .filter((snapshot) => {
      if (cutoffMs === null) return true
      const ts = new Date(snapshot.timestamp).getTime()
      return Number.isFinite(ts) && ts >= cutoffMs && ts <= nowMs
    })
    .slice()
    .sort((a, b) => {
      const tsDiff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      if (tsDiff !== 0) return tsDiff
      return a.ledger - b.ledger
    })
}

export function usePoolsData(timeRange: PoolsTimeRange) {
  return useMemo(
    () => ({
      markets: POOL_MARKETS,
      glvEnabled: false,
      timeRange,
      rangeDurationMs: timeRange === "total" ? null : RANGE_DURATION_MS[timeRange],
    }),
    [timeRange],
  )
}
