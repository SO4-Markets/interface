import { useQuery } from "@tanstack/react-query"
import type { TierLevel } from "@/lib/contracts"
import { referralStorageClient } from "@/lib/contracts"
import { queryKeys } from "@/shared/lib/query-keys"

export type ReferralStats = {
  /** Number of traders who registered under the code. */
  totalTraders: number
  /** Volume traded by referees in the last 24h, in USD. */
  volume24hUsd: number
  /** All-time volume traded by referees, in USD. */
  totalVolumeUsd: number
  /** Total rebates/commissions earned by the affiliate, in USD. */
  totalRebatesUsd: number
  /** Claimable rebate balance for traders (USD). */
  claimableRebateUsd: number
  /** Affiliate tier confirmed by the referral storage contract. */
  tier: TierLevel
}

/**
 * Aggregate stats for an affiliate `code` (#57): total traders, 24h and
 * all-time referred volume, total rebates earned, and the contract-confirmed
 * tier. The contract exposes exactly two verified windows — trailing 24h and
 * all-time — so this hook deliberately takes no period argument; consumers
 * pick the window they render and must label it honestly (issue 1198). The
 * tier is the contract's confirmed value, never re-derived from a volume
 * figure measured over a different window than tier qualification uses
 * (issue 1199). Drives `affiliates-tab.tsx` and the rebate view in
 * `traders-tab.tsx`.
 */
export function useReferralStats(code: string | null) {
  return useQuery<ReferralStats>({
    queryKey: queryKeys.referrals.stats(code),
    queryFn: async (): Promise<ReferralStats> => {
      const client = referralStorageClient
      const onChain = await client.getStatsForCode(code as string)

      // Clamp defensively: the contract returns 1–3, but a malformed row must
      // not smuggle an out-of-range tier into the UI.
      const tier = Math.min(3, Math.max(1, onChain.tier)) as TierLevel

      return {
        totalTraders: onChain.totalTraders,
        volume24hUsd: onChain.volume24hUsd,
        totalVolumeUsd: onChain.totalVolumeUsd,
        totalRebatesUsd: onChain.totalRebatesUsd,
        claimableRebateUsd: onChain.totalRebatesUsd,
        tier,
      }
    },
    enabled: !!code,
    staleTime: 60_000,
    retry: 2,
  })
}
