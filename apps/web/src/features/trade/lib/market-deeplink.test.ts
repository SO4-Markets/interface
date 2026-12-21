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
  it("waits for market metadata, then resolves the advertised symbol and testnet token address", () => {
    expect(resolveTradeMarketDeepLink("BTC", markets, tokens, true)).toEqual({ status: "loading" })
    expect(resolveTradeMarketDeepLink("BTC", markets, tokens, false)).toEqual({
      status: "resolved",
      market: markets[0],
    })
    expect(resolveTradeMarketDeepLink(btcAddress, markets, tokens, false)).toEqual({
      status: "resolved",
      market: markets[0],
    })
  })

  it("rejects unknown and disabled markets", () => {
    expect(resolveTradeMarketDeepLink("UNKNOWN", markets, tokens, false)).toEqual({ status: "invalid" })
    expect(resolveTradeMarketDeepLink("DISABLED", markets, tokens, false)).toEqual({ status: "invalid" })
    expect(resolveTradeMarketDeepLink("GTESTDISABLED", markets, tokens, false)).toEqual({ status: "invalid" })
  })
})
