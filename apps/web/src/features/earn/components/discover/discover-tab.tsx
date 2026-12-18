import { useMemo, useState } from "react"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"
import { Card } from "@workspace/ui/components/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { LoadingButton } from "@workspace/ui/components/loading-button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadRow,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { Text } from "@workspace/ui/components/text"
import { useEarnPoolMetrics } from "../../hooks/use-earn-pool-metrics"
import { depositGLV, depositGM } from "../../lib/earn"
import { FEE_APR_WINDOW_DAYS, compareNullableDesc } from "../../lib/pool-performance"
import { useStakingInfo } from "../../queries"
import { LiveMetric } from "../shared/live-metric"
import type { EarnPoolRow } from "../../hooks/use-earn-pool-metrics"
import { formatPct, formatToken, formatUsd } from "@/shared/lib/format"
import { fromSorobanAmount } from "@/shared/lib/bignum"
import { TokenIcon } from "@/shared/components/TokenIcon"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

type Filter = "all" | "glv" | "gm"
type SortKey = "apy" | "tvl"

function PoolCompositionBar({ longPct, shortPct }: { longPct: number; shortPct: number }) {
  return (
    <div className="space-y-1">
      <div className="flex h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-long/70" style={{ width: `${longPct}%` }} />
        <div className="h-full bg-warning/70" style={{ width: `${shortPct}%` }} />
      </div>
      <p className="text-10 text-muted-foreground">
        {Math.round(longPct)}% / {Math.round(shortPct)}%
      </p>
    </div>
  )
}

type ToggleButtonProps = {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}

function FilterButton({ active, onClick, children }: ToggleButtonProps) {
  return (
    <Button
      variant="ghost"
      size="lg"
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Button>
  )
}

function SortButton({ active, onClick, children }: ToggleButtonProps) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn(
        "rounded-sm px-1.5 py-0.5 text-xs transition-colors",
        active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Button>
  )
}

type DepositTarget = { id: string; kind: "gm" | "glv"; name: string }

export function DiscoverTab() {
  const pools = useEarnPoolMetrics()
  const { data: stakingInfo } = useStakingInfo()
  const account = useWalletStore((state) => state.address)
  const [filter, setFilter] = useState<Filter>("all")
  const [sort, setSort] = useState<SortKey>("apy")
  const [pending, setPending] = useState<string | null>(null)
  const [depositTarget, setDepositTarget] = useState<DepositTarget | null>(null)
  const [depositAmount, setDepositAmount] = useState("")

  const rows = useMemo(
    () =>
      pools
        .filter((row) => filter === "all" || row.kind === filter)
        // Pools without a live value sort last instead of as zero.
        .sort((a, b) =>
          sort === "apy"
            ? compareNullableDesc(a.apy.value, b.apy.value)
            : compareNullableDesc(a.tvl.value, b.tvl.value),
        ),
    [pools, filter, sort],
  )

  function handleEarn(id: string, kind: "gm" | "glv", name: string) {
    setDepositTarget({ id, kind, name })
    setDepositAmount("")
  }

  async function handleConfirmDeposit() {
    if (!depositTarget || !account) return
    const amount = parseFloat(depositAmount)
    if (!isFinite(amount) || amount <= 0) return
    setPending(depositTarget.id)
    setDepositTarget(null)
    try {
      if (depositTarget.kind === "gm") await depositGM(account, depositTarget.name, amount)
      else await depositGLV(account, depositTarget.name, amount)
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
          <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
            All
          </FilterButton>
          <FilterButton active={filter === "glv"} onClick={() => setFilter("glv")}>
            GLV
          </FilterButton>
          <FilterButton active={filter === "gm"} onClick={() => setFilter("gm")}>
            GM
          </FilterButton>
        </div>

        <div className="ms-auto flex items-center gap-1 text-xs text-muted-foreground">
          <span>Sort</span>
          <SortButton active={sort === "apy"} onClick={() => setSort("apy")}>
            APY {sort === "apy" && "↓"}
          </SortButton>
          <Text size="sm" tone="subtle" render={<span />}>
            ·
          </Text>
          <SortButton active={sort === "tvl"} onClick={() => setSort("tvl")}>
            TVL {sort === "tvl" && "↓"}
          </SortButton>
        </div>
      </div>

      {/* Your deposit summary */}
      {stakingInfo && (stakingInfo.stakedSO4 > 0n || stakingInfo.stakedEsSO4 > 0n || stakingInfo.stakedMultiplierPoints > 0n) && (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Your Deposit</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <div>
              <p className="text-10 text-muted-foreground">Staked SO4</p>
              <p className="text-13 font-medium tabular-nums">{formatToken(fromSorobanAmount(stakingInfo.stakedSO4, 7), "SO4")}</p>
            </div>
            <div>
              <p className="text-10 text-muted-foreground">Staked esSO4</p>
              <p className="text-13 font-medium tabular-nums">{formatToken(fromSorobanAmount(stakingInfo.stakedEsSO4, 7), "esSO4")}</p>
            </div>
            <div>
              <p className="text-10 text-muted-foreground">Multiplier Points</p>
              <p className="text-13 font-medium tabular-nums">{formatToken(fromSorobanAmount(stakingInfo.stakedMultiplierPoints, 7), "MP")}</p>
            </div>
            <div>
              <p className="text-10 text-muted-foreground">Pending Rewards</p>
              <p className="text-13 font-medium tabular-nums">{formatToken(fromSorobanAmount(stakingInfo.pendingEsSO4Rewards, 7), "esSO4")}</p>
            </div>
          </div>
        </div>
      )}

      {/* Pool table */}
      <Card variant="plain">
        <Table>
          <TableHeader>
            <TableHeadRow>
              <TableHead>Pool</TableHead>
              <TableHead>Type</TableHead>
              <TableHead align="right">APY</TableHead>
              <TableHead align="right">TVL</TableHead>
              <TableHead align="right">Position</TableHead>
              <TableHead>Composition</TableHead>
              <TableHead align="right">Action</TableHead>
            </TableHeadRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <DiscoverRow
                key={row.id}
                row={row}
                pending={pending}
                onEarn={handleEarn}
              />
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Legend */}
      <div className="flex items-center gap-5 px-1">
        <div className="flex items-center gap-1.5 text-11 text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-400/70" />
          Long token
        </div>
        <div className="flex items-center gap-1.5 text-11 text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          Short token
        </div>
        <p className="ms-auto text-11 text-muted-foreground">
          GM APY: trailing {FEE_APR_WINDOW_DAYS}-day fee APR · GLV APY: TVL-weighted GM APY
        </p>
      </div>

      {/* Deposit modal */}
      <Dialog
        open={depositTarget !== null}
        onOpenChange={(open) => { if (!open) setDepositTarget(null) }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Deposit into {depositTarget?.name ?? ""}
            </DialogTitle>
          </DialogHeader>

          {!account ? (
            <Text size="base" tone="muted" className="py-4 text-center">
              Connect your wallet to deposit.
            </Text>
          ) : (
            <div className="space-y-3 py-2">
              <Text size="sm" tone="muted" render={<label htmlFor="deposit-amount" />}>
                Amount (USD)
              </Text>
              <Input
                id="deposit-amount"
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="tabular-nums"
                autoFocus
              />
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDepositTarget(null)}
            >
              Cancel
            </Button>
            {account && (
              <Button
                size="sm"
                disabled={!depositAmount || parseFloat(depositAmount) <= 0}
                onClick={() => void handleConfirmDeposit()}
              >
                Deposit
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function DiscoverRow({
  row,
  pending,
  onEarn,
}: {
  row: EarnPoolRow
  pending: string | null
  onEarn: (id: string, kind: "gm" | "glv", name: string) => void
}) {
  return (
    <TableRow>
      <TableCell className="py-4">
        <div className="flex items-center gap-3">
          <TokenIcon symbol={row.iconSymbol} size={32} />
          <span className="font-medium">{row.name}</span>
        </div>
      </TableCell>
      <td className="px-5 py-4">
        <span
          className={cn(
            "inline-flex h-5 items-center rounded-full border px-2 text-10 font-medium",
            row.kind === "glv"
              ? "border-teal-500/20 bg-teal-500/10 text-teal-400"
              : "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
          )}
        >
          {row.kind.toUpperCase()}
        </span>
      </td>
      <td className="px-5 py-4 text-right">
        <LiveMetric
          {...row.apy}
          format={(value) => formatPct(value, { sign: false })}
          className="font-semibold text-green-400"
        />
      </td>
      <td className="px-5 py-4 text-right text-muted-foreground">
        <LiveMetric {...row.tvl} format={(value) => formatUsd(value, { compact: true })} />
      </td>
      <td className="px-5 py-4 text-right font-mono text-muted-foreground">
        {row.userBalance === null
          ? "—"
          : row.userBalance.toLocaleString(undefined, { maximumFractionDigits: 4 })}
      </td>
      <td className="px-5 py-4">
        {row.composition ? (
          <PoolCompositionBar {...row.composition} />
        ) : row.kind === "gm" ? (
          <span className="text-11 text-muted-foreground">—</span>
        ) : (
          <span className="text-11 text-muted-foreground">Diversified</span>
        )}
      </td>
      <TableCell align="right" className="py-4">
        <LoadingButton
          size="xs"
          isLoading={pending === row.id}
          loadingText="Depositing"
          onClick={() => onEarn(row.id, row.kind, row.name)}
        >
          Earn
        </LoadingButton>
      </TableCell>
    </TableRow>
  )
}
