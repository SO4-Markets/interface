import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import { getAffiliateCode, getTraderDiscountBps, getTraderReferralCode, referralStorageClient } from "@/lib/contracts"
import { queryKeys } from "@/shared/lib/query-keys"
import type { TraderReferral } from "@/lib/graphql/types"
import { useAffiliateTraders } from "./useAffiliateTraders"

export type TimePeriod = "24h" | "7d" | "30d" | "90d" | "total"

export type TraderStats = {
  referralCode: string | null
  tradingVolumeUsd: number
  discountUsd: number
  discountPct: number
  claimableRebateUsd: number
  lastUpdated: string | null
}

export type AffiliateStats = {
  code: string | null
  referralCount: number
  tradingVolumeUsd: number
  commissionUsd: number
  tier: 1 | 2 | 3
  lastUpdated: string | null
}

/**
 * One roster row on the affiliates tab. `volumeUsd` and `commissionUsd` are
 * `null` until a per-trader aggregate source exists: the indexer records the
 * trader↔affiliate relationship, not their fills, so the UI labels them as
 * unindexed instead of inventing numbers (issue 1200).
 */
export type AffiliateReferral = {
  account: string
  volumeUsd: number | null
  commissionUsd: number | null
  registeredAt: string | null
}

export type AffiliateReferralsResult = {
  data: Array<AffiliateReferral>
  isLoading: boolean
  /** True when the indexer is switched off — distinct from an empty roster. */
  isDisabled: boolean
  error: Error | null
}

function referralSortKey(row: TraderReferral): number {
  const timestamp = row.createdTimestamp ? new Date(row.createdTimestamp).getTime() : 0
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  const time = date.getTime()
  return Number.isNaN(time) ? null : date.toISOString()
}

/**
 * Map indexed trader↔affiliate relationships to stable roster entries for the
 * connected `owner`: keep one row per trader (the newest assignment wins a
 * duplicate), drop rows the indexer attributes to another referrer, order by
 * registration date (newest first), and carry null volume/commission fields
 * the indexer does not provide.
 */
export function mapAffiliateRoster(
  rows: Array<TraderReferral>,
  owner: string | null,
): Array<AffiliateReferral> {
  const byTrader = new Map<string, TraderReferral>()

  for (const row of rows) {
    if (owner && row.referrer && row.referrer !== owner) continue
    const existing = byTrader.get(row.trader)
    if (!existing || referralSortKey(row) >= referralSortKey(existing)) {
      byTrader.set(row.trader, row)
    }
  }

  return Array.from(byTrader.values())
    .sort((a, b) => referralSortKey(b) - referralSortKey(a))
    .map((row) => ({
      account: row.trader,
      volumeUsd: null,
      commissionUsd: null,
      registeredAt: isoOrNull(row.createdTimestamp),
    }))
}

export type DistributionEntry = {
  id: string
  epoch: string
  date: string
  token: string
  amount: number
  amountUsd: number
  txHash: string
}

export function useTraderStats(period: TimePeriod = "total") {
  const address = useWalletStore((state) => state.address)

  return useQuery<TraderStats>({
    queryKey: queryKeys.referrals.traderStats(address, period),
    queryFn: async (): Promise<TraderStats> => {
      if (!address) {
        return {
          referralCode: null,
          tradingVolumeUsd: 0,
          discountUsd: 0,
          discountPct: 0,
          claimableRebateUsd: 0,
          lastUpdated: null,
        }
      }

      const client = referralStorageClient
      const [referralCode, rebates, discountBps] = await Promise.all([
        getTraderReferralCode(address),
        client.getTraderRebates(address),
        getTraderDiscountBps(address),
      ])

      const discountPct = referralCode ? Math.max(1, Math.round(discountBps / 100)) : 5

      return {
        referralCode,
        tradingVolumeUsd: rebates.totalDiscountUsd,
        discountUsd: rebates.totalDiscountUsd,
        discountPct,
        claimableRebateUsd: rebates.claimableRebateUsd,
        lastUpdated: new Date().toISOString(),
      }
    },
    enabled: !!address,
    staleTime: 60_000,
  })
}

export function useAffiliateStats() {
  const address = useWalletStore((state) => state.address)

  return useQuery<AffiliateStats>({
    queryKey: queryKeys.referrals.affiliateStats(address),
    queryFn: async (): Promise<AffiliateStats> => {
      if (!address) {
        return { code: null, referralCount: 0, tradingVolumeUsd: 0, commissionUsd: 0, tier: 1, lastUpdated: null }
      }

      // Read what the contract knows: affiliate's registered code and tier.
      // Volume/commission/referralCount require an off-chain indexer — return 0 honestly.
      const [code, discountBps] = await Promise.all([
        getAffiliateCode(address),
        getTraderDiscountBps(address),
      ])

      const tier: 1 | 2 | 3 = discountBps >= 500 ? 3 : discountBps >= 300 ? 2 : 1

      return {
        code,
        referralCount: 0,
        tradingVolumeUsd: 0,
        commissionUsd: 0,
        tier,
        lastUpdated: code ? new Date().toISOString() : null,
      }
    },
    enabled: !!address,
    staleTime: 60_000,
  })
}

/**
 * Roster of traders indexed as referred by the connected wallet. Backed by the
 * SubQuery `traderReferrals` table via `useAffiliateTraders`, keyed by owner so
 * switching accounts can never surface the previous owner's roster (issue
 * 1200). Degrades to an empty roster only when there is genuinely nothing
 * indexed; a disabled indexer is reported through `isDisabled`.
 */
export function useAffiliateReferrals(): AffiliateReferralsResult {
  const address = useWalletStore((state) => state.address)
  const { data: traders, isLoading, isDisabled, error } = useAffiliateTraders(address)
  const data = useMemo(
    () => mapAffiliateRoster(traders, address),
    [traders, address],
  )

  return { data, isLoading, isDisabled, error }
}

export function useDistributions() {
  const address = useWalletStore((state) => state.address)

  return useQuery<Array<DistributionEntry>>({
    queryKey: queryKeys.referrals.distributions(address),
    // Distribution history requires querying Stellar event logs for DistributionClaimed
    // events — no on-chain bulk read exists. Return empty until an indexer is wired.
    queryFn: (): Array<DistributionEntry> => [],
    enabled: !!address,
    staleTime: 60_000,
  })
}
