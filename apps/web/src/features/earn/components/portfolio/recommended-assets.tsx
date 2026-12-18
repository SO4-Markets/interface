import { useState } from "react"
import { Button } from "@workspace/ui/components/button"
import { Card } from "@workspace/ui/components/card"
import { LoadingButton } from "@workspace/ui/components/loading-button"
import { Text } from "@workspace/ui/components/text"
import { TokenAvatar } from "@workspace/ui/components/token-avatar"
import { GLV_VAULTS, GM_POOLS } from "../../data/pools"
import { useEarnPoolMetrics } from "../../hooks/use-earn-pool-metrics"
import { buySO4, depositGLV, depositGM } from "../../lib/earn"
import { compareNullableDesc } from "../../lib/pool-performance"
import { LiveMetric } from "../shared/live-metric"
import { formatPct } from "@/shared/lib/format"

function LightningIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="text-primary">
      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
    </svg>
  )
}

function ExternalLinkIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  )
}

function SO4LogoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-primary">
      <path
        d="M4 6 L12 2 L20 6 L20 14 L12 18 L4 14 Z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path d="M12 2 L12 18" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4 6 L20 14" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
      <path d="M20 6 L4 14" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
    </svg>
  )
}

function SO4Card() {
  const [pending, setPending] = useState(false)

  function handleBuy() {
    setPending(true)
    buySO4()
    setTimeout(() => setPending(false), 500)
  }

  return (
    <div className="flex flex-col justify-between gap-5 rounded-xl border border-border bg-card p-4">
      <p className="text-11 font-medium uppercase tracking-wider text-muted-foreground">
        SO4
      </p>
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
          <SO4LogoIcon />
        </div>
        <div>
          <p className="text-13 font-semibold">SO4</p>
          <p className="text-11 text-muted-foreground">Accumulating…</p>
        </div>
      </div>
      <Button
        size="sm"
        className="h-8 w-full text-xs"
        disabled={pending}
        onClick={handleBuy}
      >
        Buy SO4
      </Button>
    </div>
  )
}

function GlvCard() {
  const vault = GLV_VAULTS[0]
  const metrics = useEarnPoolMetrics().find((row) => row.id === vault.id)
  const [pending, setPending] = useState(false)

  async function handleEarn() {
    setPending(true)
    try {
      // TODO: pass real account + actual deposit amount from modal
      await depositGLV("DUMMY_ACCOUNT", `${vault.name} [${vault.displayPair}]`, 0)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4">
      <p className="text-11 font-medium uppercase tracking-wider text-muted-foreground">
        GLV vaults
      </p>
      <div className="flex items-center gap-3">
        <TokenAvatar symbol="GLV" size="md" />
        <div className="min-w-0 flex-1">
          <p className="text-13 font-semibold">
            {vault.name}{" "}
            <Text tone="muted" render={<span />}>
              [{vault.displayPair}]
            </Text>
          </p>
          <div className="flex items-baseline gap-1">
            {metrics && (
              <LiveMetric
                {...metrics.apy}
                format={(value) => formatPct(value, { sign: false })}
                className="text-base font-bold text-green-400"
              />
            )}
            <span className="text-10 text-muted-foreground">Performance APY</span>
          </div>
        </div>
        <Button
          size="sm"
          className="h-8 shrink-0 text-xs"
          disabled={pending}
          onClick={() => void handleEarn()}
        >
          Earn
        </Button>
      </div>
    </div>
  )
}

function GmCard() {
  const metrics = useEarnPoolMetrics()
  const topPools = GM_POOLS.map((pool) => ({
    pool,
    apy: metrics.find((row) => row.id === pool.id)?.apy,
  }))
    .sort((a, b) => compareNullableDesc(a.apy?.value ?? null, b.apy?.value ?? null))
    .slice(0, 2)
  const [pending, setPending] = useState<string | null>(null)

  async function handleEarn(poolId: string, poolName: string) {
    setPending(poolId)
    try {
      // TODO: pass real account + actual deposit amount from modal
      await depositGM("DUMMY_ACCOUNT", poolName, 0)
    } finally {
      setPending(null)
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <p className="text-11 font-medium uppercase tracking-wider text-muted-foreground">
          GM pools
        </p>
        <button className="flex items-center gap-1 text-11 text-muted-foreground transition-colors hover:text-foreground">
          Explore more
          <ExternalLinkIcon />
        </button>
      </div>

      <div className="space-y-3">
        {topPools.map(({ pool, apy }) => (
          <div key={pool.id} className="flex items-center gap-3">
            <TokenAvatar symbol={pool.longToken} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium">{pool.name}</p>
              <p className="text-10 text-muted-foreground">
                [{pool.longToken}-{pool.shortToken}]
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-13 font-bold text-green-400">
                {apy && (
                  <LiveMetric {...apy} format={(value) => formatPct(value, { sign: false })} />
                )}
              </p>
              <p className="text-10 text-muted-foreground">Performance APY</p>
            </div>
            <LoadingButton
              size="sm"
              className="h-7 shrink-0 px-3 text-11"
              disabled={pending === pool.id}
              onClick={() => void handleEarn(pool.id, pool.name)}
            >
              Earn
            </LoadingButton>
          </div>
        ))}
      </div>
    </Card>
  )
}

export function RecommendedAssets() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <LightningIcon />
        <h2 className="text-15 font-semibold">Recommended</h2>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SO4Card />
        <GlvCard />
        <GmCard />
      </div>
    </div>
  )
}
