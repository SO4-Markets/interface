import { useState } from "react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { EmptyState, ErrorState, LoadingState } from "@workspace/ui/components/states"
import { useAccountDistributions } from "../../hooks/useAccountDistributions"
import { claimRewards } from "../../lib/earn"
import { parseEpochFilter } from "../../lib/distributions"
import { DistributionsTable } from "./distributions-table"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

function InfoCard() {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="mb-2 text-13 font-semibold">Fee Distribution Schedule</h3>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Protocol fees are collected continuously and distributed weekly to SO4 stakers and
        liquidity providers. Your share is proportional to your staking power (staked amount ×
        duration multiplier). USDC fees are distributed directly; platform fees are used for
        buybacks and distributed as esSO4.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Distribution cycle", value: "Weekly" },
          { label: "Fee allocation", value: "70% to stakers" },
          { label: "Remaining", value: "27% Treasury" },
          { label: "Protocol", value: "3% team" },
        ].map(({ label, value }) => (
          <div key={label}>
            <p className="text-10 text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-xs font-medium">{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function DistributionHistory({ account }: { account: string }) {
  const [epochInput, setEpochInput] = useState("")
  const [page, setPage] = useState(0)
  const epoch = parseEpochFilter(epochInput)
  const { rows, hasNextPage, isLoading, isFetching, error, isDisabled, refetch } =
    useAccountDistributions({ account, epoch, page })

  if (isDisabled) {
    return (
      <EmptyState
        title="Distribution history unavailable"
        description="This deployment has no indexer configured, so past distributions cannot be loaded."
      />
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
        <label htmlFor="distribution-epoch" className="text-xs text-muted-foreground">
          Epoch
        </label>
        <Input
          id="distribution-epoch"
          inputMode="numeric"
          placeholder="All"
          value={epochInput}
          onChange={(event) => {
            setEpochInput(event.target.value)
            setPage(0)
          }}
          className="h-8 w-24 tabular-nums"
        />
        {epochInput !== "" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEpochInput("")
              setPage(0)
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingState rows={3} label="Loading distribution history…" />
      ) : error ? (
        <ErrorState
          title="Could not load distribution history"
          description={error.message}
          onRetry={refetch}
        />
      ) : rows.length === 0 && epoch !== null ? (
        <EmptyState
          title={`No distributions in epoch ${epoch}`}
          description="Clear the epoch filter to see every distribution."
        />
      ) : (
        <DistributionsTable
          distributions={rows}
          onClaim={() => void claimRewards(account)}
        />
      )}

      {(page > 0 || hasNextPage) && (
        <nav
          aria-label="Distribution history pages"
          className="flex items-center justify-between border-t border-border px-5 py-3"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0 || isFetching}
            onClick={() => setPage((current) => Math.max(current - 1, 0))}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">Page {page + 1}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={!hasNextPage || isFetching}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </>
  )
}

export function DistributionsTab() {
  const account = useWalletStore((state) => state.address)

  return (
    <div className="space-y-4">
      <InfoCard />

      <div className="overflow-hidden rounded-xl border border-border">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="text-13 font-semibold">Distribution History</h3>
        </div>
        {account ? (
          <DistributionHistory key={account} account={account} />
        ) : (
          <EmptyState
            title="Connect your wallet"
            description="Connect a wallet to see the distributions paid to it."
          />
        )}
      </div>
    </div>
  )
}
