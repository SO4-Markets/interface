import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { HttpResponse, http } from "msw"
import { server } from "../../../../test/msw/server"
import { GM_POOLS } from "../data/pools"
import { useEarnPoolMetrics } from "./use-earn-pool-metrics"
import type { MarketFeeActivityVariables } from "@/lib/graphql/queries"
import type { IndexerConfig } from "@/app/config/indexer"
import type * as ContractsModule from "@/app/config/contracts"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

const INDEXER_URL = "https://indexer.test/graphql"
const ACCOUNT = "GB6YQTHA5COVDNKLV6B4ISXYE6A2ZY5ENBZJTQVI7RI4KOCC6JFZ6C7E"
const [BTC_POOL, ETH_POOL, XLM_POOL] = GM_POOLS

const indexer = vi.hoisted((): IndexerConfig => ({
  enabled: true,
  graphqlUrl: "https://indexer.test/graphql",
  network: "testnet",
}))
vi.mock("@/app/config/indexer", () => ({ INDEXER_CONFIG: indexer }))

vi.mock("@/app/config/contracts", async (importOriginal) => {
  const actual = await importOriginal<typeof ContractsModule>()
  return { CONTRACTS: { ...actual.CONTRACTS, glvRouter: "" } }
})

const getMarketPoolValueInfo = vi.hoisted(() => vi.fn())
const balance = vi.hoisted(() => vi.fn())
vi.mock("@/lib/contracts", () => ({
  syntheticsReaderClient: { getMarketPoolValueInfo },
  getTokenClient: () => ({ balance }),
}))

vi.mock("@/lib/glv-router-client", () => ({ getGlvInfo: vi.fn() }))

vi.mock("@/features/trade/hooks/useTokenPrices", () => ({
  useTokenPrices: () => ({
    getPrice: (symbol: string) =>
      symbol === "TETH" ? { minPrice: 2_999, maxPrice: 3_001 } : symbol === "TUSDC" ? { minPrice: 1, maxPrice: 1 } : undefined,
  }),
}))

const E30 = 10n ** 30n

function poolValue(tvlUsd: bigint, longUsd: bigint, shortUsd: bigint) {
  return {
    poolValue: tvlUsd * E30,
    longTokenAmount: 0n,
    shortTokenAmount: 0n,
    longTokenUsd: longUsd * E30,
    shortTokenUsd: shortUsd * E30,
    longPnl: 0n,
    shortPnl: 0n,
    netPnl: 0n,
    totalBorrowingFees: 0n,
    impactPoolAmount: 0n,
  }
}

/** Serve fee activity per market and record which markets were asked for. */
function serveFees(byMarket: Record<string, Array<{ borrowingFeeUsd: string | null; positionFeeAmount: string | null; symbol?: string }>>) {
  const requests: Array<MarketFeeActivityVariables> = []
  server.use(
    http.post(INDEXER_URL, async ({ request }) => {
      const { variables } = (await request.json()) as { variables: MarketFeeActivityVariables }
      requests.push(variables)
      const rows = variables.offset === 0 ? (byMarket[variables.marketKey] ?? []) : []
      return HttpResponse.json({
        data: {
          positionChanges: {
            nodes: rows.map((fee, i) => ({
              id: `${variables.marketKey}-${i}`,
              borrowingFeeUsd: fee.borrowingFeeUsd,
              positionFeeAmount: fee.positionFeeAmount,
              timestamp: "2026-12-15T00:00:00.000Z",
              position: { collateralToken: { symbol: fee.symbol ?? "TUSDC", decimals: 7 } },
            })),
          },
        },
      })
    }),
  )
  return requests
}

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

function row(rows: ReturnType<typeof useEarnPoolMetrics>, id: string) {
  const found = rows.find((entry) => entry.id === id)
  if (!found) throw new Error(`no row ${id}`)
  return found
}

beforeEach(() => {
  vi.clearAllMocks()
  indexer.enabled = true
  indexer.graphqlUrl = INDEXER_URL
  useWalletStore.setState({ address: null, status: "disconnected" })
  getMarketPoolValueInfo.mockImplementation((market: string) =>
    Promise.resolve(
      market === BTC_POOL.marketAddress
        ? poolValue(1_000_000n, 750_000n, 250_000n)
        : poolValue(500_000n, 250_000n, 250_000n),
    ),
  )
  balance.mockResolvedValue(0n)
})

describe("useEarnPoolMetrics (issue 1114)", () => {
  it("reads GM TVL and composition from the pool value, in USD", async () => {
    serveFees({})
    const { result } = renderHook(() => useEarnPoolMetrics(), { wrapper: createWrapper() })

    await waitFor(() => expect(row(result.current, BTC_POOL.id).tvl.isLoading).toBe(false))
    const btc = row(result.current, BTC_POOL.id)
    expect(btc.tvl.value).toBe(1_000_000)
    expect(btc.composition).toEqual({ longPct: 75, shortPct: 25 })
  })

  it("computes GM APY from the trailing 7-day fees in the indexer", async () => {
    const requests = serveFees({
      // 1,000 USD borrowing + 0.5 TETH (1,500 USD at mid 3,000) on a 1M pool
      [BTC_POOL.marketAddress]: [
        { borrowingFeeUsd: (1_000n * E30).toString(), positionFeeAmount: "5000000", symbol: "TETH" },
      ],
      [ETH_POOL.marketAddress]: [],
    })
    const { result } = renderHook(() => useEarnPoolMetrics(), { wrapper: createWrapper() })

    await waitFor(() => expect(row(result.current, BTC_POOL.id).apy.isLoading).toBe(false))
    expect(row(result.current, BTC_POOL.id).apy.value).toBeCloseTo((2_500 / 1_000_000) * (365 / 7) * 100)
    expect(row(result.current, ETH_POOL.id).apy.value).toBe(0)

    const btcRequest = requests.find((r) => r.marketKey === BTC_POOL.marketAddress)
    const windowMs = Date.now() - Date.parse(btcRequest?.since ?? "")
    expect(windowMs).toBeGreaterThan(6.9 * 86_400_000)
    expect(windowMs).toBeLessThan(7.1 * 86_400_000)
  })

  it("marks GM APY unavailable, not zero, without an indexer", async () => {
    indexer.enabled = false
    indexer.graphqlUrl = null
    const { result } = renderHook(() => useEarnPoolMetrics(), { wrapper: createWrapper() })

    await waitFor(() => expect(row(result.current, BTC_POOL.id).tvl.isLoading).toBe(false))
    const apy = row(result.current, BTC_POOL.id).apy
    expect(apy).toMatchObject({ value: null, isLoading: false, isError: false })
    expect(apy.unavailableLabel).toBe("Needs the indexer for fee history")
  })

  it("reports a failed pool read as an error for TVL and APY", async () => {
    serveFees({})
    getMarketPoolValueInfo.mockImplementation((market: string) =>
      market === XLM_POOL.marketAddress
        ? Promise.reject(new Error("simulation failed"))
        : Promise.resolve(poolValue(1n, 1n, 0n)),
    )
    const { result } = renderHook(() => useEarnPoolMetrics(), { wrapper: createWrapper() })

    await waitFor(() => expect(row(result.current, XLM_POOL.id).tvl.isError).toBe(true))
    const xlm = row(result.current, XLM_POOL.id)
    expect(xlm.tvl.value).toBeNull()
    expect(xlm.apy.isError).toBe(true)
    expect(xlm.composition).toBeUndefined()
  })

  it("reads the connected wallet's real GM balance", async () => {
    serveFees({})
    useWalletStore.setState({ address: ACCOUNT, status: "connected" })
    balance.mockResolvedValue(25_000_000n)
    const { result } = renderHook(() => useEarnPoolMetrics(), { wrapper: createWrapper() })

    await waitFor(() => expect(row(result.current, BTC_POOL.id).userBalance).toBe(2.5))
    expect(balance).toHaveBeenCalledWith(ACCOUNT)
  })

  it("shows GLV vaults as not deployed, with no numbers, while the router is missing", async () => {
    serveFees({})
    const { result } = renderHook(() => useEarnPoolMetrics(), { wrapper: createWrapper() })

    await waitFor(() => expect(row(result.current, BTC_POOL.id).tvl.isLoading).toBe(false))
    for (const glv of result.current.filter((entry) => entry.kind === "glv")) {
      expect(glv.apy).toMatchObject({ value: null, isLoading: false, unavailableLabel: "Vault not deployed yet" })
      expect(glv.tvl).toMatchObject({ value: null, isLoading: false, unavailableLabel: "Vault not deployed yet" })
      expect(glv.userBalance).toBeNull()
    }
  })
})
