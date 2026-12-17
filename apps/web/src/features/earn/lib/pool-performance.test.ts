import { describe, expect, it } from "vitest"
import {
  FEE_APR_WINDOW_DAYS,
  annualizeFeeApr,
  compareNullableDesc,
  sumFeesUsd,
  weightedApy,
} from "./pool-performance"
import type { MarketFeeActivityNode } from "@/lib/graphql/queries"

const USD = (n: number) => (BigInt(Math.round(n * 1e6)) * 10n ** 24n).toString()
const UNITS = (n: number, decimals = 7) => BigInt(Math.round(n * 10 ** decimals)).toString()

function change(
  borrowingFeeUsd: string | null,
  positionFeeAmount: string | null,
  collateral: { symbol: string | null; decimals: number | null } | null = { symbol: "TETH", decimals: 7 },
): MarketFeeActivityNode {
  return {
    id: Math.random().toString(),
    borrowingFeeUsd,
    positionFeeAmount,
    timestamp: new Date("2026-12-10T00:00:00Z"),
    position: { collateralToken: collateral },
  }
}

const prices = (symbol: string) => ({ TETH: 3_000, TUSDC: 1 })[symbol]

describe("sumFeesUsd", () => {
  it("adds USD borrowing fees and prices position fees at the live collateral price", () => {
    const total = sumFeesUsd(
      [
        change(USD(10), UNITS(0.01)), // 10 + 0.01·3000
        change(USD(2.5), null),
        change(null, UNITS(5), { symbol: "TUSDC", decimals: 7 }),
      ],
      prices,
    )
    expect(total).toBeCloseTo(10 + 30 + 2.5 + 5)
  })

  it("uses the collateral token's own decimals", () => {
    expect(sumFeesUsd([change(null, "5000000", { symbol: "TUSDC", decimals: 6 })], prices)).toBeCloseTo(5)
  })

  it("is zero for a market with no activity", () => {
    expect(sumFeesUsd([], prices)).toBe(0)
  })

  it("returns null rather than undercounting when a position fee has no price", () => {
    expect(sumFeesUsd([change(USD(10), UNITS(1), { symbol: "TDOGE", decimals: 7 })], prices)).toBeNull()
    expect(sumFeesUsd([change(USD(10), UNITS(1), null)], prices)).toBeNull()
  })

  it("returns null for a malformed amount", () => {
    expect(sumFeesUsd([change("1.5e30", null)], prices)).toBeNull()
  })
})

describe("annualizeFeeApr", () => {
  it("annualises fees over the trailing window", () => {
    // 1,000 USD of fees in 7 days on a 1,000,000 USD pool
    expect(annualizeFeeApr(1_000, 1_000_000, 7)).toBeCloseTo((1_000 / 1_000_000) * (365 / 7) * 100)
    expect(FEE_APR_WINDOW_DAYS).toBe(7)
  })

  it("is 0% when the pool earned nothing", () => {
    expect(annualizeFeeApr(0, 500_000)).toBe(0)
  })

  it.each([
    [null, 1_000],
    [10, null],
    [10, 0],
    [10, -5],
  ])("is unavailable for fees=%s tvl=%s", (fees, tvl) => {
    expect(annualizeFeeApr(fees, tvl)).toBeNull()
  })
})

describe("weightedApy", () => {
  it("weights each pool's APY by its TVL", () => {
    expect(
      weightedApy([
        { apy: 10, tvlUsd: 300 },
        { apy: 20, tvlUsd: 100 },
      ]),
    ).toBeCloseTo(12.5)
  })

  it("is unavailable when any pool is unknown, or there is nothing to weight", () => {
    expect(weightedApy([{ apy: 10, tvlUsd: 100 }, { apy: null, tvlUsd: 100 }])).toBeNull()
    expect(weightedApy([{ apy: 10, tvlUsd: null }])).toBeNull()
    expect(weightedApy([{ apy: 10, tvlUsd: 0 }])).toBeNull()
    expect(weightedApy([])).toBeNull()
  })
})

describe("compareNullableDesc", () => {
  it("sorts known values descending and unknown values last", () => {
    expect([3, null, 10, 0, null].sort(compareNullableDesc)).toEqual([10, 3, 0, null, null])
  })
})
