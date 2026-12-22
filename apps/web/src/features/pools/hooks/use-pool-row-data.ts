import { useQueries, useQuery } from "@tanstack/react-query"
import {
  getEstimatedApy,
  getFundingRatePerHourPct,
  getOpenInterestUsd,
  getPoolTvlUsd,
} from "../lib/pool-math"
import type { PoolMarketConfig } from "../data/markets"
import type { FundingInfo, MarketProps, PoolValueInfo } from "@/lib/contracts"
import { getTokenClient, syntheticsReaderClient } from "@/lib/contracts"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import { queryKeys } from "@/shared/lib/query-keys"

export type PoolRowData = {
  market: MarketProps | null
  poolValue: PoolValueInfo | null
  openInterest: { long: bigint; short: bigint } | null
  fundingInfo: FundingInfo | null
  userGmBalance: bigint
  totalSupply: bigint
  failures: Array<string>
}

export type GmPoolRow = {
  id: string
  name: string
  label: string
  tvlUsd: number | null
  aprPct: number | null
  openInterestUsd: number | null
  fundingPerHourPct: number | null
  isLoading: boolean
  hasError: boolean
  failures: Array<string>
}

async function fetchPoolRowData(
  market: PoolMarketConfig,
  address: string | null,
): Promise<PoolRowData> {
  const tokenClient = getTokenClient(market.marketToken, address ?? undefined)
  const [
    marketResult,
    poolValueResult,
    openInterestResult,
    fundingResult,
    balanceResult,
    supplyResult,
  ] = await Promise.allSettled([
    syntheticsReaderClient.getMarket(market.marketToken),
    syntheticsReaderClient.getMarketPoolValueInfo(market.marketToken),
    syntheticsReaderClient.getOpenInterest(market.marketToken),
    syntheticsReaderClient.getFundingInfo(market.marketToken),
    address ? tokenClient.balance(address) : Promise.resolve(0n),
    tokenClient.totalSupply(),
  ])

  const failures: Array<string> = []
  const recordFailure = (label: string, result: PromiseSettledResult<unknown>) => {
    if (result.status === "rejected") failures.push(label)
  }

  recordFailure("market", marketResult)
  recordFailure("pool value", poolValueResult)
  recordFailure("open interest", openInterestResult)
  recordFailure("funding", fundingResult)
  recordFailure("GM balance", balanceResult)
  recordFailure("total supply", supplyResult)

  return {
    market: marketResult.status === "fulfilled" ? marketResult.value : null,
    poolValue: poolValueResult.status === "fulfilled" ? poolValueResult.value : null,
    openInterest: openInterestResult.status === "fulfilled" ? openInterestResult.value : null,
    fundingInfo: fundingResult.status === "fulfilled" ? fundingResult.value : null,
    userGmBalance: balanceResult.status === "fulfilled" ? balanceResult.value : 0n,
    totalSupply: supplyResult.status === "fulfilled" ? supplyResult.value : 0n,
    failures,
  }
}

export function usePoolRowData(market: PoolMarketConfig) {
  const address = useWalletStore((state) => state.address)

  return useQuery<PoolRowData>({
    queryKey: queryKeys.pools.row(market.marketToken, address ?? null),
    queryFn: () => fetchPoolRowData(market, address ?? null),
    staleTime: 30_000,
    refetchInterval: 45_000,
  })
}

/**
 * Shared read-only row loader for all configured GM markets (issues #1187, #1188).
 * Uses the same query keys as `usePoolRowData` so header TVL aggregation and
 * table rows share a single fetch per market with no duplicate requests.
 */
export function useGmPoolRows(markets: Array<PoolMarketConfig>): Array<GmPoolRow> {
  const address = useWalletStore((state) => state.address)

  const results = useQueries({
    queries: markets.map((market) => ({
      queryKey: queryKeys.pools.row(market.marketToken, address ?? null),
      queryFn: () => fetchPoolRowData(market, address ?? null),
      staleTime: 30_000,
      refetchInterval: 45_000,
    })),
  })

  return markets.map((market, index) => {
    const query = results[index]
    const data = query?.data
    const poolValue = data?.poolValue ?? null
    const openInterest = data?.openInterest ?? null
    const fundingInfo = data?.fundingInfo ?? null
    const failures = data?.failures ?? []

    return {
      id: market.marketToken,
      name: market.displayName,
      label: market.label,
      tvlUsd: poolValue !== null ? getPoolTvlUsd(poolValue) : null,
      aprPct: poolValue !== null ? getEstimatedApy(poolValue) : null,
      openInterestUsd: openInterest !== null ? getOpenInterestUsd(openInterest) : null,
      fundingPerHourPct:
        fundingInfo !== null
          ? getFundingRatePerHourPct(fundingInfo.fundingFactorPerSecond)
          : null,
      isLoading: query?.isLoading ?? false,
      hasError: query?.isError ?? false,
      failures,
    }
  })
}
