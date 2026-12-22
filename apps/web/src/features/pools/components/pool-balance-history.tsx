import { useMemo, useState } from "react"
import { filterSnapshotsByTimeRange } from "../hooks/use-pools-data"
import { usePoolBalanceSnapshots } from "../hooks/usePoolBalanceSnapshots"
import { PoolsCard } from "./pools-card"
import type { PoolMarketConfig } from "../data/markets"
import type { PoolsTimeRange } from "../hooks/use-pools-time-range"

type PoolBalanceHistoryProps = {
  markets: Array<PoolMarketConfig>
  timeRange: PoolsTimeRange
}

const RANGE_LABELS: Record<PoolsTimeRange, string> = {
  total: "all available history",
  "7d": "the last 7 days",
  "30d": "the last 30 days",
  "90d": "the last 90 days",
}

function formatSnapshotTime(value: Date | string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Unknown"
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC"
}

export function PoolBalanceHistory({ markets, timeRange }: PoolBalanceHistoryProps) {
  const [selectedToken, setSelectedToken] = useState<string>(markets[0]?.marketToken ?? "")
  const activeMarket =
    markets.find((m) => m.marketToken === selectedToken) ?? markets[0] ?? null

  const { data, isLoading, error, isDisabled } = usePoolBalanceSnapshots(
    activeMarket?.marketToken ?? "",
  )

  const filteredSnapshots = useMemo(
    () => filterSnapshotsByTimeRange(data, timeRange),
    [data, timeRange],
  )

  if (!activeMarket) {
    return null
  }

  return (
    <div className="mt-5">
      <PoolsCard
        title="Balance History"
        description={`Read-only pool balance snapshots for ${activeMarket.displayName} over ${RANGE_LABELS[timeRange]}.`}
        contentHeader={
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select pool market">
            {markets.map((market) => {
              const selected = market.marketToken === activeMarket.marketToken
              return (
                <button
                  key={market.marketToken}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedToken(market.marketToken)}
                  className={
                    selected
                      ? "rounded-md border border-primary bg-primary/10 px-2.5 py-1 text-xs font-medium text-foreground"
                      : "rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-input/50"
                  }
                >
                  {market.displayName}
                </button>
              )
            })}
          </div>
        }
        bottomContent={
          <p className="text-xs text-muted-foreground">
            {isDisabled
              ? "Indexer is disabled for this environment; historical snapshots are not available."
              : filteredSnapshots.length === 0
                ? "No snapshots recorded for this period. Missing intervals are not interpolated."
                : `Showing ${filteredSnapshots.length} recorded snapshot${filteredSnapshots.length === 1 ? "" : "s"} (${RANGE_LABELS[timeRange]}). Gaps reflect periods without indexed snapshots.`}
          </p>
        }
      >
        <div className="p-4">
          {isDisabled ? (
            <p className="text-sm text-muted-foreground">
              Historical balance snapshots are unavailable because the indexer is disabled for this
              environment. Current GM pool TVL above still reflects live on-chain reads.
            </p>
          ) : isLoading ? (
            <p className="text-sm text-muted-foreground">Loading balance history…</p>
          ) : error ? (
            <p className="text-sm text-muted-foreground">
              Unable to load historical balance snapshots for this market.
            </p>
          ) : filteredSnapshots.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No historical snapshots found for {activeMarket.displayName} in{" "}
              {RANGE_LABELS[timeRange]}.
            </p>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Timestamp</th>
                    <th className="py-2 pr-4 font-medium">Ledger</th>
                    <th className="py-2 pr-4 font-medium">Side</th>
                    <th className="py-2 pr-4 font-medium text-right">Pool Amount</th>
                    <th className="py-2 pr-4 font-medium text-right">Reserved</th>
                    <th className="py-2 font-medium text-right">Open Interest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                  {filteredSnapshots.map((snapshot) => (
                    <tr key={snapshot.id}>
                      <td className="py-2 pr-4 whitespace-nowrap text-foreground">
                        {formatSnapshotTime(snapshot.timestamp)}
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">{snapshot.ledger}</td>
                      <td className="py-2 pr-4 text-foreground">{snapshot.side}</td>
                      <td className="py-2 pr-4 text-right text-foreground">
                        {snapshot.poolAmount}
                      </td>
                      <td className="py-2 pr-4 text-right text-muted-foreground">
                        {snapshot.reservedAmount ?? "Unavailable"}
                      </td>
                      <td className="py-2 text-right text-muted-foreground">
                        {snapshot.openInterest ?? "Unavailable"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </PoolsCard>
    </div>
  )
}
