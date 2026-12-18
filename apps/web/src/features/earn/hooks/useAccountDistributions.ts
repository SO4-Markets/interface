/**
 * Reward distribution history for the connected account, one page at a time,
 * optionally filtered to a single epoch. Backed by the indexer's
 * `rewardDistributions` query (issue 1113).
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { DISTRIBUTIONS_PAGE_SIZE, toDistributionRow } from "../lib/distributions"
import type { DistributionRow } from "../components/distributions/distributions-table"
import { executeGraphQLQuery } from "@/lib/graphql/client"
import { getAccountRewardDistributionsPagedDocument } from "@/lib/graphql/queries"
import { indexerQueryKeys } from "@/lib/graphql/query-keys"
import { INDEXER_CONFIG } from "@/app/config/indexer"
import { queryPolicy } from "@/shared/lib/query-policies"

export type UseAccountDistributionsOptions = {
  account: string | null
  /** Only this epoch; `null` lists every epoch. */
  epoch: number | null
  /** Zero-based page index. */
  page: number
  pageSize?: number
}

export type UseAccountDistributionsResult = {
  rows: Array<DistributionRow>
  hasNextPage: boolean
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  /** True when no indexer is configured, so there is no history source. */
  isDisabled: boolean
  refetch: () => void
}

export function useAccountDistributions({
  account,
  epoch,
  page,
  pageSize = DISTRIBUTIONS_PAGE_SIZE,
}: UseAccountDistributionsOptions): UseAccountDistributionsResult {
  const enabled = INDEXER_CONFIG.enabled && !!account

  const query = useQuery({
    queryKey: indexerQueryKeys.rewardDistributions.page(account ?? "", { epoch, page, pageSize }),
    queryFn: async ({ signal }) => {
      if (!account) return { rows: [], hasNextPage: false }

      // Ask for one row past the page so we know whether a next page exists
      // without a separate count query.
      const result = await executeGraphQLQuery(
        getAccountRewardDistributionsPagedDocument(epoch),
        {
          account,
          first: pageSize + 1,
          offset: page * pageSize,
          ...(epoch !== null ? { epoch } : {}),
        },
        { signal },
      )
      const nodes = result.rewardDistributions.nodes
      return {
        rows: nodes.slice(0, pageSize).map(toDistributionRow),
        hasNextPage: nodes.length > pageSize,
      }
    },
    enabled,
    placeholderData: keepPreviousData,
    ...queryPolicy("history"),
  })

  return {
    rows: query.data?.rows ?? [],
    hasNextPage: query.data?.hasNextPage ?? false,
    isLoading: enabled && query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    isDisabled: !INDEXER_CONFIG.enabled,
    refetch: () => void query.refetch(),
  }
}
