import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { useLandingStats } from "./use-landing-stats"
import type { ReactNode } from "react"


const executeGraphQLQuery = vi.fn()
const useMarketsInfo = vi.fn()

vi.mock("@/lib/graphql/client", () => ({
  executeGraphQLQuery: (...args: Array<unknown>) =>
    executeGraphQLQuery(...args),
}))
vi.mock("@/app/config/indexer", () => ({
  INDEXER_CONFIG: {
    enabled: true,
    graphqlUrl: "https://indexer.example/graphql",
    network: "testnet",
  },
}))
vi.mock("@/features/trade/hooks/useMarketsInfo", () => ({
  useMarketsInfo: () => useMarketsInfo(),
}))

const usd = (value: number) => (BigInt(value) * 10n ** 30n).toString()

function page(nodes: Array<unknown>, totalCount = nodes.length) {
  return { positionChanges: { totalCount, nodes } }
}

const createWrapper = (queryClient: QueryClient) => {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe("useLandingStats (#1125)", () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    })
    executeGraphQLQuery.mockReset()
    useMarketsInfo.mockReset()
    useMarketsInfo.mockReturnValue({
      marketsInfo: [
        { openInterestLong: 300, openInterestShort: 200, poolAmount: 1000 },
      ],
      isLoading: false,
      error: null,
    })
  })

  afterEach(() => {
    queryClient.clear()
  })

  it("exposes all aggregate fields from indexer fills and market data", async () => {
    executeGraphQLQuery.mockResolvedValue(
      page([
        { id: "1", account: "GA", status: "EXECUTED", sizeDeltaUsd: usd(100) },
        { id: "2", account: "GB", status: "EXECUTED", sizeDeltaUsd: usd(50) },
      ]),
    )
    const { result } = renderHook(() => useLandingStats(), {
      wrapper: createWrapper(queryClient),
    })
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current).toMatchObject({
      traders: 2,
      totalVolume: 150,
      openInterest: 500,
      liquidityTotal: 1000,
      error: null,
    })
  })

  it("pages until totalCount is covered", async () => {
    executeGraphQLQuery
      .mockResolvedValueOnce(
        page(
          [
            {
              id: "1",
              account: "GA",
              status: "EXECUTED",
              sizeDeltaUsd: usd(10),
            },
          ],
          2,
        ),
      )
      .mockResolvedValueOnce(
        page(
          [
            {
              id: "2",
              account: "GA",
              status: "EXECUTED",
              sizeDeltaUsd: usd(20),
            },
          ],
          2,
        ),
      )
    const { result } = renderHook(() => useLandingStats(), {
      wrapper: createWrapper(queryClient),
    })
    await waitFor(() => expect(result.current.totalVolume).toBe(30))
    expect(executeGraphQLQuery).toHaveBeenCalledTimes(2)
    expect(executeGraphQLQuery.mock.calls[1][1]).toMatchObject({ offset: 1 })
  })

  it("surfaces indexer failure as error and keeps placeholders null", async () => {
    executeGraphQLQuery.mockRejectedValue(new Error("indexer down"))
    const { result } = renderHook(() => useLandingStats(), {
      wrapper: createWrapper(queryClient),
    })
    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.traders).toBeNull()
    expect(result.current.totalVolume).toBeNull()
    // Reader-sourced fields still render.
    expect(result.current.openInterest).toBe(500)
    expect(result.current.liquidityTotal).toBe(1000)
  })

  it("keeps cached data visible and marks stale during background refetch", async () => {
    executeGraphQLQuery.mockResolvedValue(
      page([
        { id: "1", account: "GA", status: "EXECUTED", sizeDeltaUsd: usd(10) },
      ]),
    )
    const { result } = renderHook(() => useLandingStats(), {
      wrapper: createWrapper(queryClient),
    })
    await waitFor(() => expect(result.current.totalVolume).toBe(10))

    let resolveRefetch: (value: unknown) => void = () => {}
    executeGraphQLQuery.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRefetch = resolve
        }),
    )
    void queryClient.invalidateQueries()
    await waitFor(() => expect(result.current.isStale).toBe(true))
    expect(result.current.totalVolume).toBe(10)
    resolveRefetch(
      page([
        { id: "1", account: "GA", status: "EXECUTED", sizeDeltaUsd: usd(10) },
        { id: "2", account: "GB", status: "EXECUTED", sizeDeltaUsd: usd(5) },
      ]),
    )
    await waitFor(() => expect(result.current.totalVolume).toBe(15))
  })
})
