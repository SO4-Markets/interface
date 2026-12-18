import type { DistributionRow, DistributionStatus } from "../components/distributions/distributions-table"
import type { RewardDistribution } from "@/lib/graphql/types"
import { fromSorobanAmount } from "@/shared/lib/bignum"
import { formatDate } from "@/shared/lib/format"

export const DISTRIBUTIONS_PAGE_SIZE = 10

const USD_DECIMALS = 30

const STATUS_FROM_INDEXER: Record<string, DistributionStatus> = {
  PENDING: "pending",
  DISTRIBUTED: "distributed",
  CLAIMABLE: "claim",
  CLAIMED: "claimed",
}

function usdFromRaw(raw: string | null): number {
  if (!raw || !/^-?\d+$/.test(raw)) return 0
  return fromSorobanAmount(BigInt(raw), USD_DECIMALS)
}

/** Map an indexer distribution record to the row the history table renders. */
export function toDistributionRow(record: RewardDistribution): DistributionRow {
  return {
    epoch: String(record.epoch),
    date: formatDate(record.timestamp),
    amountUsd: usdFromRaw(record.amountUsd),
    token: record.token?.symbol ?? record.token?.address ?? "—",
    // An unknown status is shown as pending rather than claimable, so a new
    // indexer value can never surface a Claim button by accident.
    status: STATUS_FROM_INDEXER[record.status] ?? "pending",
    txHash: record.transactionHash,
  }
}

/** Parse the epoch filter input: a non-negative integer, or no filter. */
export function parseEpochFilter(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const epoch = Number(trimmed)
  return Number.isSafeInteger(epoch) ? epoch : null
}
