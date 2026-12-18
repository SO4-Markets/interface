export type QueryDataClass =
  | "metadata"
  | "prices-depth"
  | "balances"
  | "positions"
  | "history"

export type QueryPolicy = {
  staleTime: number
  gcTime: number
  retry: number | boolean
  refetchOnWindowFocus: boolean
  refetchOnReconnect: boolean
  refetchInterval: number | false
}

export const QUERY_POLICY_TABLE: Record<QueryDataClass, QueryPolicy> = {
  metadata: {
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 2,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    refetchInterval: false,
  },
  "prices-depth": {
    staleTime: 2_000,
    gcTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
  },
  balances: {
    staleTime: 15_000,
    gcTime: 5 * 60_000,
    retry: 2,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
  },
  positions: {
    staleTime: 10_000,
    gcTime: 5 * 60_000,
    retry: 2,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
  },
  history: {
    staleTime: 30_000,
    gcTime: 15 * 60_000,
    retry: 3,
    // Same focus recovery as positions (#1130): returning to the tab
    // revalidates order/fill history alongside positions instead of
    // leaving one list stale against the other. TanStack dedupes the
    // refetch per query key, so focus cannot duplicate requests.
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
  },
}

export type QueryPolicyContext = {
  visible?: boolean
  streaming?: boolean
  fallbackPollMs?: number
}

export function queryPolicy(
  dataClass: QueryDataClass,
  context: QueryPolicyContext = {},
): QueryPolicy {
  const base = QUERY_POLICY_TABLE[dataClass]
  if (dataClass !== "prices-depth") return { ...base }

  const visible = context.visible ?? true
  const streaming = context.streaming ?? false
  return {
    ...base,
    refetchInterval:
      visible && !streaming
        ? (context.fallbackPollMs ?? 5_000)
        : false,
  }
}
