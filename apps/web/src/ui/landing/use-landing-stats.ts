import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/shared/lib/query-keys"
import { INDEXER_CONFIG } from "@/app/config/indexer"
import { executeGraphQLQuery } from "@/lib/graphql/client"
import { GET_LANDING_AGGREGATE_STATS } from "@/lib/graphql/queries"
import type { LandingAggregateChange } from "@/lib/graphql/queries"
import { useMarketsInfo } from "@/features/trade/hooks/useMarketsInfo"
import {
  aggregateLandingStats,
  validateAggregatePage,
} from "./landing-stats-aggregate"

// Aggregate landing stats (#1125), from supported sources only:
//   - traders / total volume: executed `positionChanges` in the indexer,
//     paged until totalCount is covered (same fill records account
//     history aggregates, so the numbers reconcile).
//   - open interest / liquidity: per-market synthetics-reader data via
//     useMarketsInfo (USD pool value + long/short OI).
// When the indexer is disabled, traders/volume stay null ("-") rather
// than fabricating a number; OI/liquidity still render from the reader.

export type LandingStats = {
  traders: number | null
  openInterest: number | null
  totalVolume: number | null
  liquidityTotal: number | null
  loading: boolean
  isStale: boolean
  error: Error | null
}

export const LANDING_STATS_PAGE_SIZE = 500
/** Hard stop so a runaway totalCount cannot page forever on the landing. */
export const LANDING_STATS_MAX_PAGES = 200

async function fetchAllAggregateChanges(
  signal: AbortSignal,
): Promise<Array<LandingAggregateChange>> {
  const changes: Array<LandingAggregateChange> = []
  let offset = 0
  for (let page = 0; page < LANDING_STATS_MAX_PAGES; page++) {
    const result = await executeGraphQLQuery(
      GET_LANDING_AGGREGATE_STATS,
      { first: LANDING_STATS_PAGE_SIZE, offset },
      { signal },
    )
    const { totalCount, nodes } = validateAggregatePage(
      result.positionChanges,
    )
    changes.push(...nodes)
    offset += nodes.length
    if (nodes.length === 0 || offset >= totalCount) return changes
  }
  throw new Error(
    "Landing stats: aggregate history exceeds the supported page limit",
  )
}

export function useLandingStats(): LandingStats {
  const marketsInfo = useMarketsInfo()

  const aggregate = useQuery({
    queryKey: queryKeys.landing.stats(),
    queryFn: ({ signal }) => fetchAllAggregateChanges(signal),
    enabled: INDEXER_CONFIG.enabled,
    staleTime: 30 * 1000,
    retry: 1,
    gcTime: 5 * 60 * 1000,
  })

  const hasMarkets = marketsInfo.marketsInfo.length > 0
  const derived =
    aggregate.data && hasMarkets
      ? aggregateLandingStats(aggregate.data, marketsInfo.marketsInfo)
      : null
  const marketOnly =
    !aggregate.data && hasMarkets
      ? aggregateLandingStats([], marketsInfo.marketsInfo)
      : null

  const loading =
    (INDEXER_CONFIG.enabled && aggregate.isLoading) ||
    (marketsInfo.isLoading && !hasMarkets)
  // Stale = showing previous data while a background refetch runs, or the
  // cached aggregate has passed its freshness window.
  const isStale =
    (aggregate.isFetching && aggregate.data !== undefined) ||
    aggregate.isStale

  return {
    traders: derived ? derived.traders : null,
    totalVolume: derived ? derived.totalVolume : null,
    openInterest: derived
      ? derived.openInterest
      : marketOnly
        ? marketOnly.openInterest
        : null,
    liquidityTotal: derived
      ? derived.liquidityTotal
      : marketOnly
        ? marketOnly.liquidityTotal
        : null,
    loading,
    isStale: Boolean(isStale),
    error: aggregate.error ?? marketsInfo.error ?? null,
  }
}
