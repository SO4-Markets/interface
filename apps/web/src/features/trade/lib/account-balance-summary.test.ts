import { describe, expect, it } from "vitest"
import { computeAccountBalanceSummary } from "./account-balance-summary"
import type { CollateralPriceLookup } from "./account-balance-summary"
import type { Token } from "@/lib/graphql/types"

const PRICES: Record<string, number> = {
  TUSDC: 1,
  TXLM: 0.25,
  TETH: 3_000,
  TWBTC: 60_000,
}

const livePrices: CollateralPriceLookup = (symbol) => PRICES[symbol]

function token(symbol: string, decimals: number | null = 7): Token {
  return { id: symbol, address: `C-${symbol}`, symbol, name: symbol, decimals, tokenType: "collateral" }
}

/** Base-unit string for a display amount at 7 decimals. */
function raw(amount: number, decimals = 7): string {
  return BigInt(Math.round(amount * 10 ** decimals)).toString()
}

describe("computeAccountBalanceSummary", () => {
  it("values every supported wallet collateral at its live price, not 1 USD", () => {
    const summary = computeAccountBalanceSummary({
      balances: { USDC: 100, XLM: 400, TETH: 0.5, TWBTC: 0.01 },
      orders: [],
      positions: [],
      getPrice: livePrices,
    })

    // 100·1 + 400·0.25 + 0.5·3000 + 0.01·60000
    expect(summary.walletBalance).toBeCloseTo(100 + 100 + 1_500 + 600)
    expect(summary.totalAccountValue).toBeCloseTo(2_300)
    expect(summary.availableToTrade).toBeCloseTo(2_300)
    expect(summary.unpricedSymbols).toEqual([])
  })

  it("counts the protocol symbol and its Horizon asset-code alias the same way", () => {
    const viaSymbol = computeAccountBalanceSummary({
      balances: { TUSDC: 50 },
      orders: [],
      positions: [],
      getPrice: livePrices,
    })
    const viaAlias = computeAccountBalanceSummary({
      balances: { USDC: 50 },
      orders: [],
      positions: [],
      getPrice: livePrices,
    })

    expect(viaSymbol.walletBalance).toBe(50)
    expect(viaAlias.walletBalance).toBe(50)
  })

  it("ignores assets that are not supported collateral", () => {
    const summary = computeAccountBalanceSummary({
      balances: { USDC: 10, AQUA: 1_000_000 },
      orders: [],
      positions: [],
      getPrice: () => 5,
    })

    expect(summary.walletBalance).toBe(50)
    expect(summary.unpricedSymbols).toEqual([])
  })

  it("leaves unpriced collateral out of the totals and reports it", () => {
    const summary = computeAccountBalanceSummary({
      balances: { USDC: 100, TETH: 2 },
      orders: [],
      positions: [{ collateralAmount: raw(1), collateralToken: token("TWBTC") }],
      getPrice: (symbol) => (symbol === "TUSDC" ? 1 : undefined),
    })

    expect(summary.walletBalance).toBe(100)
    expect(summary.depositedCollateral).toBe(0)
    expect(summary.totalAccountValue).toBe(100)
    expect(summary.unpricedSymbols).toEqual(["TETH", "TWBTC"])
  })

  it.each([0, Number.NaN, -1, Number.POSITIVE_INFINITY])(
    "treats a price of %s as unavailable rather than using it",
    (price) => {
      const summary = computeAccountBalanceSummary({
        balances: { TETH: 1 },
        orders: [],
        positions: [],
        getPrice: () => price,
      })

      expect(summary.walletBalance).toBe(0)
      expect(Number.isFinite(summary.totalAccountValue)).toBe(true)
      expect(summary.unpricedSymbols).toEqual(["TETH"])
    },
  )

  it("does not flag a zero balance as unpriced", () => {
    const summary = computeAccountBalanceSummary({
      balances: { TETH: 0 },
      orders: [],
      positions: [],
      getPrice: () => undefined,
    })

    expect(summary.unpricedSymbols).toEqual([])
  })

  it("converts indexer base units with the collateral's decimals before pricing", () => {
    const summary = computeAccountBalanceSummary({
      balances: {},
      orders: [],
      positions: [
        { collateralAmount: raw(0.5), collateralToken: token("TETH") },
        // 6-decimal collateral: 250 USDC
        { collateralAmount: "250000000", collateralToken: token("TUSDC", 6) },
        // No decimals on the indexer token: falls back to the known token list (7)
        { collateralAmount: raw(1_000), collateralToken: token("TXLM", null) },
      ],
      getPrice: livePrices,
    })

    expect(summary.depositedCollateral).toBeCloseTo(1_500 + 250 + 250)
  })

  it("computes available-to-trade and total value with mixed collateral prices", () => {
    const summary = computeAccountBalanceSummary({
      balances: { USDC: 1_000, XLM: 2_000, TETH: 1 },
      orders: [
        // Pending: reserves 0.2 TETH = 600 USD
        { status: "CREATED", collateralDeltaAmount: raw(0.2), collateralToken: token("TETH") },
        // Pending (frozen): reserves 400 TXLM = 100 USD
        { status: "FROZEN", collateralDeltaAmount: raw(400), collateralToken: token("TXLM") },
        // Terminal orders hold nothing
        { status: "EXECUTED", collateralDeltaAmount: raw(5_000), collateralToken: token("TUSDC") },
        { status: "CANCELLED", collateralDeltaAmount: raw(1), collateralToken: token("TWBTC") },
      ],
      positions: [
        { collateralAmount: raw(0.01), collateralToken: token("TWBTC") }, // 600 USD
        { collateralAmount: raw(250), collateralToken: token("TUSDC") }, // 250 USD
      ],
      getPrice: livePrices,
    })

    const wallet = 1_000 + 2_000 * 0.25 + 3_000 // 4500
    const pending = 600 + 100
    const deposited = 600 + 250

    expect(summary.walletBalance).toBeCloseTo(wallet)
    expect(summary.depositedCollateral).toBeCloseTo(deposited)
    expect(summary.reservedFunds).toBeCloseTo(pending + deposited)
    expect(summary.availableToTrade).toBeCloseTo(wallet - pending)
    expect(summary.totalAccountValue).toBeCloseTo(wallet + deposited)
    expect(summary.unpricedSymbols).toEqual([])
  })

  it("never reports negative available-to-trade", () => {
    const summary = computeAccountBalanceSummary({
      balances: { USDC: 10 },
      orders: [{ status: "CREATED", collateralDeltaAmount: raw(100), collateralToken: token("TUSDC") }],
      positions: [],
      getPrice: livePrices,
    })

    expect(summary.availableToTrade).toBe(0)
  })

  it("returns zeroes for an empty account", () => {
    expect(
      computeAccountBalanceSummary({ balances: undefined, orders: [], positions: [], getPrice: livePrices }),
    ).toEqual({
      walletBalance: 0,
      depositedCollateral: 0,
      reservedFunds: 0,
      availableToTrade: 0,
      totalAccountValue: 0,
      unpricedSymbols: [],
    })
  })
})
