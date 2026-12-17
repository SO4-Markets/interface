import { useQueries } from "@tanstack/react-query"
import { GLV_VAULTS, GM_POOLS } from "../data/pools"
import { annualizeFeeApr, sumFeesUsd, weightedApy } from "../lib/pool-performance"
import { glvVaultDataQuery, isGlvVaultDeployed } from "../queries/useGLVVaultData"
import {
  gmFeeActivityQuery,
  gmPoolDataQuery,
  useConnectedAccount,
  useMidPriceLookup,
} from "../queries/useGMPoolData"
import type { LiveMetricState } from "../components/shared/live-metric"
import { INDEXER_CONFIG } from "@/app/config/indexer"
import { fromSorobanAmount } from "@/shared/lib/bignum"

const TOKEN_DECIMALS = 7

export type EarnPoolRow = {
  id: string
  kind: "gm" | "glv"
  name: string
  /** Token whose icon represents the row. */
  iconSymbol: string
  /** GM market token address; empty for GLV rows. */
  marketAddress: string
  apy: LiveMetricState
  tvl: LiveMetricState
  /** GM composition, `undefined` for GLV rows or before the pool loads. */
  composition: { longPct: number; shortPct: number } | undefined
  /** Connected wallet's GM/GLV token balance, `null` until known. */
  userBalance: number | null
}

/**
 * Live APY, TVL, composition and wallet balance for every GM pool and GLV
 * vault the earn page lists, in catalogue order. GM APY is the trailing fee
 * APR from the indexer; GLV APY is the TVL-weighted APY of its GM pools.
 */
export function useEarnPoolMetrics(): Array<EarnPoolRow> {
  const account = useConnectedAccount()
  const getPrice = useMidPriceLookup()

  const poolQueries = useQueries({
    queries: GM_POOLS.map((pool) => gmPoolDataQuery(pool.marketAddress, account)),
  })
  const feeQueries = useQueries({
    queries: GM_POOLS.map((pool) => gmFeeActivityQuery(pool.marketAddress)),
  })
  const glvQueries = useQueries({
    queries: GLV_VAULTS.map((vault) => glvVaultDataQuery(vault, account)),
  })

  const gmRows: Array<EarnPoolRow> = GM_POOLS.map((pool, index) => {
    const poolQuery = poolQueries[index]
    const feeQuery = feeQueries[index]
    const tvlUsd = poolQuery.data?.tvlUsd ?? null
    const feesUsd = feeQuery.data ? sumFeesUsd(feeQuery.data, getPrice) : null

    return {
      id: pool.id,
      kind: "gm",
      name: pool.name,
      iconSymbol: pool.longToken,
      marketAddress: pool.marketAddress,
      apy: {
        value: annualizeFeeApr(feesUsd, tvlUsd),
        isLoading: poolQuery.isLoading || (INDEXER_CONFIG.enabled && feeQuery.isLoading),
        isError: (poolQuery.isError && !poolQuery.data) || (feeQuery.isError && !feeQuery.data),
        isStale: poolQuery.isRefetchError || feeQuery.isRefetchError,
        unavailableLabel: INDEXER_CONFIG.enabled
          ? "No fee data for the last 7 days"
          : "Needs the indexer for fee history",
      },
      tvl: {
        value: tvlUsd,
        isLoading: poolQuery.isLoading,
        isError: poolQuery.isError && !poolQuery.data,
        isStale: poolQuery.isRefetchError,
      },
      composition: poolQuery.data
        ? { longPct: poolQuery.data.longPct, shortPct: poolQuery.data.shortPct }
        : undefined,
      userBalance: poolQuery.data
        ? fromSorobanAmount(poolQuery.data.userGmBalance, TOKEN_DECIMALS)
        : null,
    }
  })

  const glvRows: Array<EarnPoolRow> = GLV_VAULTS.map((vault, index) => {
    const glvQuery = glvQueries[index]
    const deployed = isGlvVaultDeployed(vault)
    const underlying = gmRows.filter((row) => vault.underlyingPools.includes(row.id))
    const underlyingLoading = underlying.some((row) => row.apy.isLoading || row.tvl.isLoading)

    return {
      id: vault.id,
      kind: "glv",
      name: `${vault.name} [${vault.displayPair}]`,
      iconSymbol: "GLV",
      marketAddress: "",
      apy: {
        value: deployed
          ? weightedApy(underlying.map((row) => ({ apy: row.apy.value, tvlUsd: row.tvl.value })))
          : null,
        isLoading: deployed && underlyingLoading,
        isError: false,
        isStale: deployed && underlying.some((row) => row.apy.isStale),
        unavailableLabel: deployed ? "Underlying pool APY unavailable" : "Vault not deployed yet",
      },
      tvl: {
        value: glvQuery.data?.tvlUsd ?? null,
        isLoading: deployed && glvQuery.isLoading,
        isError: deployed && glvQuery.isError && !glvQuery.data,
        isStale: glvQuery.isRefetchError,
        unavailableLabel: "Vault not deployed yet",
      },
      composition: undefined,
      userBalance: glvQuery.data
        ? fromSorobanAmount(glvQuery.data.userGlvBalance, TOKEN_DECIMALS)
        : null,
    }
  })

  return [...glvRows, ...gmRows]
}
