import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

export type LiveMetricState = {
  value: number | null
  isLoading: boolean
  isError: boolean
  isStale: boolean
  /** Why there is no value, read out instead of a bare dash. */
  unavailableLabel?: string
}

type LiveMetricProps = LiveMetricState & {
  format: (value: number) => string
  className?: string
}

/**
 * One rendering of a live APY/TVL figure for every earn surface:
 * loading → skeleton; failed or unknown → "—" with a reason; last refresh
 * failed → the previous value marked stale. Never a placeholder number.
 */
export function LiveMetric({
  value,
  isLoading,
  isError,
  isStale,
  unavailableLabel = "Unavailable",
  format,
  className,
}: LiveMetricProps) {
  if (isLoading) {
    return (
      <span role="status" className="inline-flex">
        <span className="sr-only">Loading</span>
        <Skeleton className="h-4 w-12" />
      </span>
    )
  }

  if (isError || value === null) {
    const reason = isError ? "Failed to load" : unavailableLabel
    return (
      <span className="font-mono text-muted-foreground" title={reason}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">{reason}</span>
      </span>
    )
  }

  return (
    <span className={cn("font-mono", className)}>
      {format(value)}
      {isStale && (
        <span className="ms-1 text-10 font-normal text-warning" title="Last refresh failed; showing the previous value">
          stale
        </span>
      )}
    </span>
  )
}
