import { LiveIndicator } from "@workspace/ui/components/live-indicator"
import { useEffect, useMemo, useRef, useState } from "react"
import { useAnimatedRows } from "@workspace/ui/hooks/use-animated-rows"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadRow,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { useRecentTrades } from "../../hooks/useRecentTrades"
import { formatToken, formatUsd  } from "@/shared/lib/format"
import { RelativeTime } from "@/shared/components/RelativeTime"

type Props = {
  symbol: string | undefined
}

export function RecentTradesTape({ symbol }: Props) {
  const { trades, status, isLoading } = useRecentTrades(symbol)
  const [paused, setPaused] = useState(false)
  const [side, setSide] = useState<"all" | "buy" | "sell">("all")
  const [minimumSize, setMinimumSize] = useState(0)
  const [pausedTrades, setPausedTrades] = useState(trades)
  const visibleTrades = paused ? pausedTrades : trades
  useEffect(() => {
    if (!paused) setPausedTrades(trades)
  }, [paused, trades])
  const filteredTrades = useMemo(
    () => visibleTrades.filter((trade) => (side === "all" || trade.side === side) && trade.qty >= minimumSize),
    [visibleTrades, side, minimumSize],
  )
  const containerRef = useRef<HTMLDivElement>(null)
  // Window large trade histories; keep a modest overscan for keyboard navigation.
  const [scrollTop, setScrollTop] = useState(0)
  const rowHeight = 36
  const windowSize = 60
  const start = filteredTrades.length > windowSize ? Math.min(Math.max(0, Math.floor(scrollTop / rowHeight) - 10), filteredTrades.length - windowSize) : 0
  const end = filteredTrades.length > windowSize ? Math.min(filteredTrades.length, start + windowSize) : filteredTrades.length
  const attachTradeRow = useAnimatedRows(trades, (trade) => trade.id, true, isLoading)

  return (
    <div className="flex h-full w-full flex-col overflow-hidden text-xs">
      {/* ── Sub-header with venue and feed status indicator ───────────────── */}
      <div className="flex min-w-0 items-center justify-between gap-2 border-b border-border px-3 py-1.5 bg-muted/20">
        <span className="min-w-0 truncate font-mono text-11 text-muted-foreground" title={symbol}>
          {symbol ?? "Market"} Trades
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <select aria-label="Filter trades by side" value={side} onChange={(event) => setSide(event.target.value as typeof side)} className="bg-transparent text-10 text-muted-foreground">
            <option value="all">All sides</option><option value="buy">Buy</option><option value="sell">Sell</option>
          </select>
          <input aria-label="Minimum trade size" type="number" min="0" step="any" value={minimumSize || ""} onChange={(event) => setMinimumSize(Math.max(0, Number(event.target.value) || 0))} placeholder="Min size" className="w-16 bg-transparent text-10 text-muted-foreground" />
          <button type="button" onClick={() => { if (!paused) setPausedTrades(trades); setPaused((value) => !value) }} className="text-10 text-muted-foreground hover:text-foreground" aria-pressed={paused}>{paused ? "Resume" : "Pause"}</button>
          <LiveIndicator status={status} className="text-10" />
        </div>
      </div>

      {/* ── Scrollable trades list ───────────────────────────────────────── */}
      <div ref={containerRef} onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)} className="flex-1 overflow-y-auto overscroll-contain px-2 py-1">
        {isLoading && trades.length === 0 ? (
          <div className="flex flex-col gap-1.5 p-2" role="status" aria-label="Loading recent trades…">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : filteredTrades.length === 0 ? (
          <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted-foreground" role="status">
            <span className="max-w-full break-all">
              No recent trades match the current filters for {symbol ?? "selected market"}
            </span>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableHeadRow>
                <TableHead>Price</TableHead>
                <TableHead align="right">Size</TableHead>
                <TableHead align="right">Time</TableHead>
                <TableHead align="right">Side</TableHead>
              </TableHeadRow>
            </TableHeader>
            <TableBody>
              {start > 0 && <TableRow aria-hidden="true"><TableCell colSpan={4} style={{ height: start * rowHeight, padding: 0 }} /></TableRow>}
              {filteredTrades.slice(start, end).map((trade) => (
                <TableRow key={trade.id} ref={(node) => attachTradeRow(trade.id, node)} interactive={false} className="font-mono text-11">
                  <TableCell className="font-medium text-foreground">
                    {formatUsd(trade.price, { decimals: 4 })}
                  </TableCell>
                  <TableCell align="right" className="text-muted-foreground">
                    {formatToken(trade.qty, "", { decimals: 4, minDecimals: 2 }).trim()}
                  </TableCell>
                  <TableCell align="right" className="text-muted-foreground/80">
                    <RelativeTime value={trade.time} tick="second" />
                  </TableCell>
                  <TableCell align="right">
                    {trade.side === "buy" ? (
                      <span className="font-semibold text-green-500">Buy</span>
                    ) : trade.side === "sell" ? (
                      <span className="font-semibold text-red-500">Sell</span>
                    ) : (
                      <span className="text-muted-foreground" title="Side unknown">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {end < filteredTrades.length && <TableRow aria-hidden="true"><TableCell colSpan={4} style={{ height: (filteredTrades.length - end) * rowHeight, padding: 0 }} /></TableRow>}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
