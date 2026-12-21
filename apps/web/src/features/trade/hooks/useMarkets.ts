import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { MARKETS } from "../data/markets"
import { queryKeys } from "../lib/query-keys"
import { useTokenList } from "./useTokenList"
import type { Market } from "../data/markets"
import { queryPolicy } from "@/shared/lib/query-policies"
import { syntheticsReaderClient } from "@/lib/contracts"
import { getEnabledMarketsForIndexToken, resolveTradeMarketDeepLink } from "../lib/market-deeplink"

async function fetchMarkets(): Promise<Array<Market>> {
  const client = syntheticsReaderClient
  const results = await Promise.allSettled(
    MARKETS.map(async (market) => {
      const info = await client.getMarketInfo(market.address)
      return { ...market, isDisabled: info.isDisabled }
    }),
  )
  // Fall back to static entry for any market whose RPC call failed.
  return results.map((result, i) =>
    result.status === "fulfilled" ? result.value : MARKETS[i],
  )
}

export function useMarkets() {
  const { tokens, isLoading: tokensLoading } = useTokenList()

  const { data: markets = MARKETS, isLoading: marketsLoading, isError } = useQuery<Array<Market>>({
    queryKey: queryKeys.trade.markets(),
    queryFn: fetchMarkets,
    ...queryPolicy("metadata"),
  })
  const isLoading = marketsLoading || tokensLoading

  const getMarket = useMemo(
    () => (address: string) => markets.find((m) => m.address === address),
    [markets],
  )

  const resolveMarketDeepLink = useMemo(
    () => (input: string) => resolveTradeMarketDeepLink(input, markets, tokens, isLoading),
    [markets, tokens, isLoading],
  )

  const getMarketsForIndexToken = useMemo(
    () => (input: string) => getEnabledMarketsForIndexToken(input, markets, tokens, isLoading),
    [markets, tokens, isLoading],
  )

  return { markets, isLoading, isError, getMarket, getMarketsForIndexToken, resolveMarketDeepLink }
}

export type { Market }
