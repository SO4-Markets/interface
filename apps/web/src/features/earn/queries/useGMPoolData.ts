import { queryOptions, useQuery } from "@tanstack/react-query"
import { GM_POOLS } from "../data/pools"
import { FEE_APR_WINDOW_DAYS } from "../lib/pool-performance"
import type { FeePriceLookup } from "../lib/pool-performance"
import type { MarketFeeActivityNode } from "@/lib/graphql/queries"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import { useTokenPrices } from "@/features/trade/hooks/useTokenPrices"
import { getComposition, getPoolTvlUsd } from "@/features/pools/lib/pool-math"
import { getTokenClient, syntheticsReaderClient } from "@/lib/contracts"
import { executeGraphQLQuery } from "@/lib/graphql/client"
import { GET_MARKET_FEE_ACTIVITY } from "@/lib/graphql/queries"
import { indexerQueryKeys } from "@/lib/graphql/query-keys"
import { INDEXER_CONFIG } from "@/app/config/indexer"
import { queryKeys } from "@/shared/lib/query-keys"

export type GMPoolData = {
  /** Pool value in USD from the synthetics reader. */
  tvlUsd: number
  longPct: number
  shortPct: number
  /** The connected wallet's GM token balance (base units). */
  userGmBalance: bigint
}

const FEE_PAGE_SIZE = 500
// A week of activity past this many rows is not summed: the APR would be a
// silent undercount, so it is reported as unavailable instead.
const MAX_FEE_PAGES = 20
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Every fee-bearing position change in the trailing window, or `null` when the
 * window holds more rows than {@link MAX_FEE_PAGES} pages.
 */
async function fetchFeeActivity(
  marketKey: string,
  signal: AbortSignal,
): Promise<Array<MarketFeeActivityNode> | null> {
  const since = new Date(Date.now() - FEE_APR_WINDOW_DAYS * DAY_MS).toISOString()
  const rows: Array<MarketFeeActivityNode> = []
  for (let page = 0; page < MAX_FEE_PAGES; page++) {
    const result = await executeGraphQLQuery(
      GET_MARKET_FEE_ACTIVITY,
      { marketKey, since, first: FEE_PAGE_SIZE, offset: page * FEE_PAGE_SIZE },
      { signal },
    )
    const nodes = result.positionChanges.nodes
    rows.push(...nodes)
    if (nodes.length < FEE_PAGE_SIZE) return rows
  }
  return null
}

/** Query options for one GM pool's live TVL, composition and wallet balance. */
export function gmPoolDataQuery(poolAddress: string, account: string | null) {
  return queryOptions({
    queryKey: queryKeys.earn.gmPoolData(poolAddress, account),
    queryFn: async (): Promise<GMPoolData> => {
      const pool = GM_POOLS.find((entry) => entry.marketAddress === poolAddress)
      if (!pool) throw new Error(`Unknown GM pool ${poolAddress}`)

      const tokenClient = getTokenClient(pool.marketAddress, account ?? undefined)
      const [poolValue, balance] = await Promise.all([
        syntheticsReaderClient.getMarketPoolValueInfo(pool.marketAddress),
        // A failed balance read must not hide the pool's TVL.
        account ? tokenClient.balance(account).catch(() => 0n) : Promise.resolve(0n),
      ])
      const { longPct, shortPct } = getComposition(poolValue)

      return {
        tvlUsd: getPoolTvlUsd(poolValue),
        longPct,
        shortPct,
        userGmBalance: balance,
      }
    },
    enabled: !!poolAddress,
    staleTime: 30_000,
    refetchInterval: 30_000,
  })
}

/** Query options for a market's trailing-window fee activity from the indexer. */
export function gmFeeActivityQuery(poolAddress: string) {
  return queryOptions({
    queryKey: indexerQueryKeys.marketFeeActivity(poolAddress, FEE_APR_WINDOW_DAYS),
    queryFn: ({ signal }) => fetchFeeActivity(poolAddress, signal),
    enabled: INDEXER_CONFIG.enabled && !!poolAddress,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  })
}

/** The connected wallet, or `null` while none is connected. */
export function useConnectedAccount(): string | null {
  const { address, status } = useWalletStore()
  return status === "connected" ? address : null
}

/** Mid price lookup by symbol from the live oracle feed. */
export function useMidPriceLookup(): FeePriceLookup {
  const { getPrice } = useTokenPrices()
  return (symbol) => {
    const price = getPrice(symbol)
    return price ? (price.minPrice + price.maxPrice) / 2 : undefined
  }
}

/** Live TVL, composition and wallet balance for one GM pool. */
export function useGMPoolData(poolAddress: string) {
  return useQuery(gmPoolDataQuery(poolAddress, useConnectedAccount()))
}
