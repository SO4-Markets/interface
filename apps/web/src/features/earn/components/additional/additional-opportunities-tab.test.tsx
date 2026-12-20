import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { compoundRewards } from "../../lib/earn"
import type { ReactNode } from "react"
import { queryKeys } from "@/shared/lib/query-keys"

const ADDRESS = `G${"A".repeat(55)}`
const OTHER_ADDRESS = `G${"B".repeat(55)}`

const walletStub: { address: string | null } = { address: ADDRESS }

const statsStub = {
  data: {
    walletBalance: 0,
    stakedAmount: 100,
    stakedValueUsd: 100,
    esSO4Balance: 0,
    multiplierPoints: 25,
  },
  isLoading: false,
}

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}))

vi.mock("../../hooks/use-earn-data", () => ({
  useUserSO4Stats: () => statsStub,
}))

vi.mock("../../lib/earn", () => ({
  compoundRewards: vi.fn(),
  vestEsSO4: vi.fn(),
}))

vi.mock("@/features/wallet/store/wallet-store", () => ({
  useWalletStore: () => walletStub,
}))

vi.mock("@/lib/contracts", () => ({
  parseSorobanError: (error: unknown) =>
    error instanceof Error && error.message.includes("InsufficientRewards")
      ? "Insufficient reward balance to compound."
      : "The transaction could not be completed. Please try again.",
}))

async function renderTab() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
  const { AdditionalOpportunitiesTab } = await import(
    "./additional-opportunities-tab"
  )
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AdditionalOpportunitiesTab />
    </QueryClientProvider>,
  )
  return { queryClient, invalidateSpy, ...view }
}

beforeEach(() => {
  walletStub.address = ADDRESS
  statsStub.data.multiplierPoints = 25
  statsStub.isLoading = false
})

afterEach(() => {
  vi.clearAllMocks()
})

describe("AdditionalOpportunitiesTab — compound rewards (#1128)", () => {
  it("disables Compound and prompts to connect when no wallet is connected", async () => {
    walletStub.address = null
    await renderTab()

    expect(screen.getByRole("button", { name: "Compound" })).toBeDisabled()
    expect(
      screen.getByText("Connect your wallet to compound rewards."),
    ).toBeInTheDocument()
    expect(compoundRewards).not.toHaveBeenCalled()
  })

  it("disables Compound when the multiplier-points balance is zero", async () => {
    statsStub.data.multiplierPoints = 0
    await renderTab()

    expect(screen.getByRole("button", { name: "Compound" })).toBeDisabled()
    expect(compoundRewards).not.toHaveBeenCalled()
  })

  it("shows loading feedback while compounding, then success feedback and refreshes staking, wallet and rewards queries", async () => {
    const user = userEvent.setup()
    let resolveCompound: (hash: string) => void = () => undefined
    vi.mocked(compoundRewards).mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveCompound = resolve
        }),
    )
    const { invalidateSpy } = await renderTab()

    await user.click(screen.getByRole("button", { name: "Compound" }))

    const pendingButton = screen.getByRole("button", { name: "Compounding..." })
    expect(pendingButton).toBeDisabled()
    expect(pendingButton).toHaveAttribute("aria-busy", "true")
    expect(screen.getByRole("status")).toHaveTextContent(
      "Compounding rewards...",
    )
    expect(compoundRewards).toHaveBeenCalledWith(ADDRESS)

    await act(async () => {
      resolveCompound("abcdef1234567890")
    })

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Rewards compounded successfully. Tx: abcdef12...",
    )
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.earn.stakingInfo(ADDRESS),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.wallet.tokenBalances(ADDRESS),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.earn.rewardsAccrued(ADDRESS),
    })
    expect(screen.getByRole("button", { name: "Compound" })).not.toBeDisabled()
  })

  it("shows parseable failure feedback instead of an unhandled rejection", async () => {
    const user = userEvent.setup()
    vi.mocked(compoundRewards).mockRejectedValue(
      new Error("HostError: Error(Contract, InsufficientRewards)"),
    )
    const { invalidateSpy } = await renderTab()

    await user.click(screen.getByRole("button", { name: "Compound" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Compounding failed: Insufficient reward balance to compound.",
    )
    expect(invalidateSpy).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Compound" })).not.toBeDisabled()
  })

  it("clears compound feedback when the wallet changes", async () => {
    const user = userEvent.setup()
    vi.mocked(compoundRewards).mockResolvedValue("abcdef1234567890")
    const { queryClient, rerender } = await renderTab()

    await user.click(screen.getByRole("button", { name: "Compound" }))
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Rewards compounded successfully.",
    )

    walletStub.address = OTHER_ADDRESS
    const { AdditionalOpportunitiesTab } = await import(
      "./additional-opportunities-tab"
    )
    rerender(
      <QueryClientProvider client={queryClient}>
        <AdditionalOpportunitiesTab />
      </QueryClientProvider>,
    )

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(
      screen.queryByText(/Rewards compounded successfully/),
    ).not.toBeInTheDocument()
  })
})
