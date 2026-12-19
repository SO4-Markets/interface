import type { LandingAggregateChange } from "@/lib/graphql/queries"
import { parseUsdValue } from "@/features/trade/lib/order-history"

/**
 * Pure derivation + schema validation for landing aggregate stats (#1125).
 *
 * Traders and total volume come from executed position changes (the same
 * fill records account history aggregates), open interest and liquidity
 * from per-market reader data. Anything malformed throws instead of
 * rendering a fabricated or silently-wrong number: the hook surfaces the
 * error and the landing keeps its "-" placeholder.
 */

export type MarketAggregateInput = {
  openInterestLong: number
  openInterestShort: number
  /** Pool value in USD (reader `poolValue`, already decoded). */
  poolAmount: number
}

export type LandingAggregate = {
  traders: number
  totalVolume: number
  openInterest: number
  liquidityTotal: number
}

function assertFiniteNonNegative(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Landing stats: invalid ${field} value ${String(value)}`)
  }
}

/** Validate one indexer page before it is allowed into the aggregate. */
export function validateAggregatePage(
  page: unknown,
): { totalCount: number; nodes: Array<LandingAggregateChange> } {
  if (typeof page !== "object" || page === null) {
    throw new Error("Landing stats: aggregate page is not an object")
  }
  const { totalCount, nodes } = page as {
    totalCount?: unknown
    nodes?: unknown
  }
  if (
    typeof totalCount !== "number" ||
    !Number.isInteger(totalCount) ||
    totalCount < 0
  ) {
    throw new Error("Landing stats: aggregate totalCount is invalid")
  }
  if (!Array.isArray(nodes)) {
    throw new Error("Landing stats: aggregate nodes is not an array")
  }
  for (const node of nodes as Array<unknown>) {
    if (typeof node !== "object" || node === null) {
      throw new Error("Landing stats: aggregate node is not an object")
    }
    const change = node as Record<string, unknown>
    if (typeof change.id !== "string" || change.id === "") {
      throw new Error("Landing stats: aggregate node is missing id")
    }
    if (typeof change.account !== "string" || change.account === "") {
      throw new Error("Landing stats: aggregate node is missing account")
    }
    if (typeof change.status !== "string" || change.status === "") {
      throw new Error("Landing stats: aggregate node is missing status")
    }
    if (
      change.sizeDeltaUsd !== null &&
      change.sizeDeltaUsd !== undefined &&
      typeof change.sizeDeltaUsd !== "string"
    ) {
      throw new Error("Landing stats: aggregate sizeDeltaUsd is not a string")
    }
  }
  return { totalCount, nodes: nodes as Array<LandingAggregateChange> }
}

export function aggregateLandingStats(
  changes: ReadonlyArray<LandingAggregateChange>,
  markets: ReadonlyArray<MarketAggregateInput>,
): LandingAggregate {
  const traders = new Set<string>()
  const seenIds = new Set<string>()
  let totalVolume = 0

  for (const change of changes) {
    // Overlapping pages (a fill landing mid-pagination) must not inflate
    // volume or trader counts: each fill id counts exactly once.
    if (seenIds.has(change.id)) continue
    seenIds.add(change.id)
    if (change.status.trim().toLowerCase() !== "executed") continue
    traders.add(change.account)
    totalVolume += Math.abs(parseUsdValue(change.sizeDeltaUsd))
  }

  let openInterest = 0
  let liquidityTotal = 0
  for (const market of markets) {
    assertFiniteNonNegative(market.openInterestLong, "openInterestLong")
    assertFiniteNonNegative(market.openInterestShort, "openInterestShort")
    assertFiniteNonNegative(market.poolAmount, "poolAmount")
    openInterest += market.openInterestLong + market.openInterestShort
    liquidityTotal += market.poolAmount
  }

  assertFiniteNonNegative(totalVolume, "totalVolume")
  return {
    traders: traders.size,
    totalVolume,
    openInterest,
    liquidityTotal,
  }
}
