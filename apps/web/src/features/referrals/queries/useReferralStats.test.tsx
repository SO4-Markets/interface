import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useReferralStats } from "./useReferralStats"

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockGetStatsForCode = vi.fn()

vi.mock("@/lib/contracts", () => ({
  referralStorageClient: {
    getStatsForCode: mockGetStatsForCode,
  },
  // stubs consumed transitively by the module graph
  exchangeRouterClient: {},
  syntheticsReaderClient: {},
  orderVaultClient: {},
  sacTokenClient: {},
  stakingRouterClient: {},
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

function TestComponent({ code }: { code: string | null }) {
  const { data, isLoading } = useReferralStats(code)

  if (isLoading) return <div data-testid="loading">Loading…</div>
  if (!data) return <div data-testid="empty">No stats</div>
  return (
    <ul>
      <li data-testid="traders">{data.totalTraders}</li>
      <li data-testid="volume-24h">{data.volume24hUsd}</li>
      <li data-testid="volume-total">{data.totalVolumeUsd}</li>
      <li data-testid="rebates">{data.totalRebatesUsd}</li>
      <li data-testid="claimable">{data.claimableRebateUsd}</li>
      <li data-testid="tier">{data.tier}</li>
    </ul>
  )
}

const CONTRACT_STATS = {
  totalTraders: 7,
  volume24hUsd: 120.5,
  totalVolumeUsd: 9_000,
  totalRebatesUsd: 250,
  tier: 1,
}

beforeEach(() => {
  mockGetStatsForCode.mockReset()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("useReferralStats (issues 1198, 1199)", () => {
  it("returns distinct day and lifetime totals instead of one relabelled figure", async () => {
    mockGetStatsForCode.mockResolvedValue(CONTRACT_STATS)

    const Wrapper = createWrapper()
    render(
      <Wrapper>
        <TestComponent code="MYCODE" />
      </Wrapper>,
    )

    await waitFor(() => expect(screen.getByTestId("volume-24h")).toBeInTheDocument())
    expect(screen.getByTestId("volume-24h")).toHaveTextContent("120.5")
    expect(screen.getByTestId("volume-total")).toHaveTextContent("9000")
    expect(screen.getByTestId("volume-24h")).not.toHaveTextContent("9000")
  })

  it("keeps the contract-confirmed tier instead of re-deriving it from volume", async () => {
    // Lifetime volume far above the Gold threshold, but the contract says
    // tier 1 — the confirmed tier must win (issue 1199).
    mockGetStatsForCode.mockResolvedValue({
      ...CONTRACT_STATS,
      totalVolumeUsd: 5_000_000,
      tier: 1,
    })

    const Wrapper = createWrapper()
    render(
      <Wrapper>
        <TestComponent code="MYCODE" />
      </Wrapper>,
    )

    await waitFor(() => expect(screen.getByTestId("tier")).toBeInTheDocument())
    expect(screen.getByTestId("tier")).toHaveTextContent("1")
  })

  it("clamps a malformed contract tier into the supported range", async () => {
    mockGetStatsForCode.mockResolvedValue({
      ...CONTRACT_STATS,
      tier: 9,
    })

    const Wrapper = createWrapper()
    render(
      <Wrapper>
        <TestComponent code="MYCODE" />
      </Wrapper>,
    )

    await waitFor(() => expect(screen.getByTestId("tier")).toBeInTheDocument())
    expect(screen.getByTestId("tier")).toHaveTextContent("3")
  })

  it("requests stats for the code only — no period argument to relabel windows", async () => {
    mockGetStatsForCode.mockResolvedValue(CONTRACT_STATS)

    const Wrapper = createWrapper()
    render(
      <Wrapper>
        <TestComponent code="MYCODE" />
      </Wrapper>,
    )

    await waitFor(() => expect(screen.getByTestId("traders")).toBeInTheDocument())
    expect(mockGetStatsForCode).toHaveBeenCalledTimes(1)
    expect(mockGetStatsForCode).toHaveBeenCalledWith("MYCODE")
    expect(mockGetStatsForCode.mock.calls[0].length).toBe(1)
  })

  it("does not fetch when no code is registered", () => {
    const Wrapper = createWrapper()
    render(
      <Wrapper>
        <TestComponent code={null} />
      </Wrapper>,
    )

    expect(mockGetStatsForCode).not.toHaveBeenCalled()
    expect(screen.getByTestId("empty")).toBeInTheDocument()
  })
})
