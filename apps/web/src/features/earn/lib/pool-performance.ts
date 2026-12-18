/**
 * Live GM/GLV performance math (issue 1114).
 *
 * GM APY is the trailing fee APR: the fees traders paid into the pool over the
 * last {@link FEE_APR_WINDOW_DAYS} days, annualised and divided by current pool
 * value. GLV APY is the TVL-weighted APY of its underlying GM pools. Every
 * function returns `null` instead of a number when an input is missing, so the
 * UI can show "unavailable" rather than a made-up figure.
 */

import type { MarketFeeActivityNode } from "@/lib/graphql/queries"
import { fromSorobanAmount } from "@/shared/lib/bignum"

export const FEE_APR_WINDOW_DAYS = 7
const USD_DECIMALS = 30
const DEFAULT_TOKEN_DECIMALS = 7
const DAYS_PER_YEAR = 365

export type FeePriceLookup = (symbol: string) => number | undefined

function rawToNumber(raw: string | null, decimals: number): number | null {
  if (raw === null || raw === "") return 0
  if (!/^-?\d+$/.test(raw)) return null
  return fromSorobanAmount(BigInt(raw), decimals)
}

/**
 * Total USD fees in `changes`: borrowing fees are already USD (1e30); position
 * fees are collateral-token base units priced at the live collateral price.
 * Returns `null` when any fee cannot be valued, because a partial sum would
 * understate the APY without saying so.
 */
export function sumFeesUsd(
  changes: Array<MarketFeeActivityNode>,
  getPrice: FeePriceLookup,
): number | null {
  let total = 0
  for (const change of changes) {
    const borrowing = rawToNumber(change.borrowingFeeUsd, USD_DECIMALS)
    if (borrowing === null) return null
    total += borrowing

    const token = change.position?.collateralToken ?? null
    const positionFee = rawToNumber(change.positionFeeAmount, token?.decimals ?? DEFAULT_TOKEN_DECIMALS)
    if (positionFee === null) return null
    if (positionFee === 0) continue

    const price = token?.symbol ? getPrice(token.symbol) : undefined
    if (price === undefined || !Number.isFinite(price) || price <= 0) return null
    total += positionFee * price
  }
  return total
}

/** Annualised APR (%) for `feesUsd` earned over `windowDays` on `tvlUsd`. */
export function annualizeFeeApr(
  feesUsd: number | null,
  tvlUsd: number | null,
  windowDays: number = FEE_APR_WINDOW_DAYS,
): number | null {
  if (feesUsd === null || tvlUsd === null || !(tvlUsd > 0) || !(windowDays > 0)) return null
  return (feesUsd / tvlUsd) * (DAYS_PER_YEAR / windowDays) * 100
}

/** TVL-weighted APY across pools; `null` unless every pool has both values. */
export function weightedApy(
  pools: Array<{ apy: number | null; tvlUsd: number | null }>,
): number | null {
  if (pools.length === 0) return null
  let weighted = 0
  let totalTvl = 0
  for (const { apy, tvlUsd } of pools) {
    if (apy === null || tvlUsd === null) return null
    weighted += apy * tvlUsd
    totalTvl += tvlUsd
  }
  return totalTvl > 0 ? weighted / totalTvl : null
}

/** Sort comparator that puts known values first, largest first. */
export function compareNullableDesc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  return b - a
}
