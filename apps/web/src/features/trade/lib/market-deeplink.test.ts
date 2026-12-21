import { describe, expect, it } from "vitest"
import type { Market } from "../data/markets"
import type { Token } from "../data/tokens"
import { resolveTradeMarketDeepLink } from "./market-deeplink"

const btcAddress = "GTESTBTC"
const ethAddress = "GTESTETH"
const markets: Array<Market> = [
  {
    address: "GTESTBTCMARKET",
    name: "BTC/USD",
    indexTokenAddress: btcAddress,
    longTokenAddress: btcAddress,
    shortTokenAddress: "GTESTUSDC",
  },
  {
    address: "GTESTETHMARKET",
    name: "ETH/USD",
    indexTokenAddress: ethAddress,
    longTokenAddress: ethAddress,
    shortTokenAddress: "GTESTUSDC",
  },
  {
    address: "GTESTDISABLEDMARKET",
    name: "DISABLED/USD",
    indexTokenAddress: "GTESTDISABLED",
    longTokenAddress: "GTESTDISABLED",
    shortTokenAddress: "GTESTUSDC",
    isDisabled: true,
  },
]
const tokens: Array<Token> = [
  { address: btcAddress, symbol: "TWBTC", name: "Test Bitcoin", decimals: 7, isStable: false, priceDecimals: 2 },
  { address: ethAddress, symbol: "TETH", name: "Test Ether", decimals: 7, isStable: false, priceDecimals: 2 },
]

describe("resolveTradeMarketDeepLink", () => {
  it("waits for market metadata before resolving supported symbols and testnet addresses", () => {
    for (const input of ["BTC", btcAddress, "UNKNOWN", "DISABLED", "GTESTDISABLED"]) {
      expect(resolveTradeMarketDeepLink(input, markets, tokens, true)).toEqual({ status: "loading" })
    }

    const symbolResolution = resolveTradeMarketDeepLink("BTC", markets, tokens, false)
    expect(symbolResolution).toEqual({ status: "resolved", market: markets[0] })
    if (symbolResolution.status === "resolved") {
      expect(symbolResolution.market.indexTokenAddress).toBe(btcAddress)
    }

    expect(resolveTradeMarketDeepLink(btcAddress, markets, tokens, false)).toEqual({
      status: "resolved",
      market: markets[0],
    })
    expect(resolveTradeMarketDeepLink("UNKNOWN", markets, tokens, false)).toEqual({ status: "invalid" })
    expect(resolveTradeMarketDeepLink("DISABLED", markets, tokens, false)).toEqual({ status: "invalid" })
    expect(resolveTradeMarketDeepLink("GTESTDISABLED", markets, tokens, false)).toEqual({ status: "invalid" })
  })
})
