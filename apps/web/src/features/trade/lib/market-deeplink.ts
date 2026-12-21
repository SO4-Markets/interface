import type { Market } from "../data/markets"
import type { Token } from "../data/tokens"

export type TradeMarketDeepLinkResolution =
  | { status: "loading" }
  | { status: "invalid" }
  | { status: "resolved"; market: Market }

function marketMatchesInput(market: Market, input: string, tokenAddress?: string) {
  const marketSymbol = market.name.split("/")[0].trim().toUpperCase()
  return (
    market.indexTokenAddress === input ||
    (tokenAddress !== undefined && market.indexTokenAddress === tokenAddress) ||
    market.name.trim().toUpperCase() === input.toUpperCase() ||
    marketSymbol === input.toUpperCase()
  )
}

export function resolveTradeMarketDeepLink(
  input: string,
  markets: ReadonlyArray<Market>,
  tokens: ReadonlyArray<Token>,
  isLoading: boolean,
): TradeMarketDeepLinkResolution {
  if (isLoading) return { status: "loading" }

  const normalizedInput = input.trim()
  const token = tokens.find((entry) => entry.address === normalizedInput)
    ?? tokens.find((entry) => entry.symbol.toUpperCase() === normalizedInput.toUpperCase())
  const market = markets.find(
    (entry) => entry.isDisabled !== true && marketMatchesInput(entry, normalizedInput, token?.address),
  )

  return market ? { status: "resolved", market } : { status: "invalid" }
}

export function getEnabledMarketsForIndexToken(
  input: string,
  markets: ReadonlyArray<Market>,
  tokens: ReadonlyArray<Token>,
  isLoading: boolean,
): Array<Market> {
  const resolution = resolveTradeMarketDeepLink(input, markets, tokens, isLoading)
  if (resolution.status !== "resolved") return []

  return markets.filter(
    (market) => market.isDisabled !== true && market.indexTokenAddress === resolution.market.indexTokenAddress,
  )
}
