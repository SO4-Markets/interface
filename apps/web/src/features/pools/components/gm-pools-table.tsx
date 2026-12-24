import { useMemo } from "react"
import { DataTable } from "@workspace/ui/components/data-table"
import { Numeric } from "@workspace/ui/components/numeric"
import { EmptyState, LoadingCardsState } from "@workspace/ui/components/states"
import type { Column, SortState } from "@workspace/ui/components/data-table"
import type { PoolMarketConfig } from "../data/markets"
import type { GmPoolRow } from "../hooks/use-pool-row-data"

export interface Pool {
  id: string
  name: string
  tvl: string
  apr: string
}

export interface GmPoolsTableProps {
  isLoading?: boolean
  /** Live read-only rows derived from shared `useGmPoolRows` queries (issue #1187). */
  rows?: Array<GmPoolRow>
  pools?: Array<Pool>
  markets?: Array<PoolMarketConfig>
  /** Controlled sort; pass `onSortChange` to make the headers sortable (issue 966). */
  sort?: SortState | null
  onSortChange?: (next: SortState | null) => void
}

type DisplayPoolRow = {
  id: string
  name: string
  label?: string
  tvlUsd: number | null
  tvlText: string
  aprPct: number | null
  aprText: string
  isLoading: boolean
  isPartial: boolean
  failures: Array<string>
}

/** Columns the GM pools table can be ordered by, used to validate `?sort=`. */
export const GM_POOL_SORT_COLUMNS = ["pool", "tvl", "apr"] as const

function parseNumericString(value: string): number | null {
  const cleaned = value.replace(/[^0-9.-]/g, "")
  if (cleaned === "" || cleaned === "." || cleaned === "-") return null
  const num = Number(cleaned)
  return Number.isNaN(num) ? null : num
}

function renderMetric(
  numericValue: number | null,
  fallbackText: string,
  format: "usd" | "pct",
  isLoading: boolean,
) {
  if (isLoading) {
    return <span className="text-muted-foreground">Loading…</span>
  }
  if (numericValue !== null) {
    return <Numeric value={numericValue} format={format} compact={format === "usd"} />
  }
  return <span className="text-muted-foreground">{fallbackText}</span>
}

export function GmPoolsTable({
  isLoading,
  rows,
  pools,
  markets,
  sort,
  onSortChange,
}: GmPoolsTableProps) {
  const data: Array<DisplayPoolRow> = useMemo(() => {
    if (isLoading) return []
    if (rows) {
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        label: row.label,
        tvlUsd: row.tvlUsd,
        tvlText: "Unavailable",
        aprPct: row.aprPct,
        aprText: "Unavailable",
        isLoading: row.isLoading,
        isPartial: !row.isLoading && row.failures.length > 0 && (row.tvlUsd !== null || row.aprPct !== null),
        failures: row.failures,
      }))
    }
    if (pools) {
      return pools.map((pool) => ({
        id: pool.id,
        name: pool.name,
        tvlUsd: pool.tvl === "..." ? null : parseNumericString(pool.tvl),
        tvlText: pool.tvl === "..." ? "Unavailable" : pool.tvl,
        aprPct: pool.apr === "..." ? null : parseNumericString(pool.apr),
        aprText: pool.apr === "..." ? "Unavailable" : pool.apr,
        isLoading: false,
        isPartial: false,
        failures: [],
      }))
    }
    if (markets) {
      return markets.map((market) => ({
        id: market.marketToken,
        name: market.displayName,
        label: market.label,
        tvlUsd: null,
        tvlText: "Unavailable",
        aprPct: null,
        aprText: "Unavailable",
        isLoading: false,
        isPartial: false,
        failures: [],
      }))
    }
    return []
  }, [isLoading, rows, pools, markets])

  const columns: Array<Column<DisplayPoolRow>> = useMemo(
    () => [
      {
        id: "pool",
        header: "Pool",
        accessor: (row) => (
          <div className="flex items-center gap-2">
            <span>{row.name}</span>
            {row.isPartial ? (
              <span
                className="rounded bg-yellow-500/15 px-1.5 py-0.5 text-[10px] font-medium text-yellow-700 dark:text-yellow-300"
                title={`Unavailable fields: ${row.failures.join(", ")}`}
              >
                Partial
              </span>
            ) : null}
          </div>
        ),
        sortValue: (row) => row.name,
      },
      {
        id: "tvl",
        header: "TVL",
        accessor: (row) => renderMetric(row.tvlUsd, row.tvlText, "usd", row.isLoading),
        sortValue: (row) => row.tvlUsd,
      },
      {
        id: "apr",
        header: "APR",
        accessor: (row) => renderMetric(row.aprPct, row.aprText, "pct", row.isLoading),
        sortValue: (row) => row.aprPct,
      },
    ],
    [],
  )

  if (!isLoading && data.length === 0) {
    return (
      <EmptyState title="No pools found" description="No liquidity pools matched your criteria." />
    )
  }

  return (
    <div className="w-full">
      {/* Mobile responsive card list: preserves labels, values, and screen-reader relationships */}
      <div className="space-y-2 p-3 md:hidden" role="list" aria-label="Liquidity pools">
        {isLoading ? (
          <LoadingCardsState count={3} label="Loading liquidity pools…" />
        ) : (
          data.map((row) => (
            <div
              key={row.id}
              role="listitem"
              className="rounded-lg border border-border bg-card px-4 py-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-sm text-foreground">{row.name}</span>
                {row.isPartial ? (
                  <span
                    className="rounded bg-yellow-500/15 px-1.5 py-0.5 text-[10px] font-medium text-yellow-700 dark:text-yellow-300"
                    title={`Unavailable fields: ${row.failures.join(", ")}`}
                  >
                    Partial
                  </span>
                ) : null}
              </div>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">TVL</dt>
                  <dd className="font-mono tabular-nums text-foreground">
                    {renderMetric(row.tvlUsd, row.tvlText, "usd", row.isLoading)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">APR</dt>
                  <dd className="font-mono tabular-nums text-foreground">
                    {renderMetric(row.aprPct, row.aprText, "pct", row.isLoading)}
                  </dd>
                </div>
              </dl>
            </div>
          ))
        )}
      </div>

      {/* Desktop data table */}
      <div className="hidden md:block w-full overflow-auto overscroll-contain">
        <div className="min-w-[400px]">
          <DataTable
            columns={columns}
            data={data}
            isLoading={isLoading}
            ariaLabel="Liquidity pools"
            keyExtractor={(row) => row.id}
            sort={sort}
            onSortChange={onSortChange}
          />
        </div>
      </div>
    </div>
  )
}
