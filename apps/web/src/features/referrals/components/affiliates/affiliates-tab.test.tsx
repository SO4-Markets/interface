import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "@workspace/ui/components/theme-provider"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import type { AffiliateReferral } from "../../hooks/use-referrals-data"

// ── Mutable hook state ──────────────────────────────────────────────────────

const codeState = vi.hoisted(() => ({ data: "MYCODE" as string | null }))
const tierState = vi.hoisted(() => ({ data: 2 as 1 | 2 | 3 | undefined }))
const statsState = vi.hoisted(() => ({
  data: {
    totalTraders: 7,
    volume24hUsd: 120.5,
    totalVolumeUsd: 5_000,
    totalRebatesUsd: 250,
    claimableRebateUsd: 250,
    tier: 2,
  } as
    | {
        totalTraders: number
        volume24hUsd: number
        totalVolumeUsd: number
        totalRebatesUsd: number
        claimableRebateUsd: number
        tier: 1 | 2 | 3
      }
    | undefined,
}))
const rosterState = vi.hoisted(() => ({
  data: [] as Array<AffiliateReferral>,
  isLoading: false,
  isDisabled: false,
  error: null as Error | null,
}))

// ── Shared mocks ─────────────────────────────────────────────────────────────

vi.mock("@/lib/contracts", () => ({
  referralStorageClient: {},
  exchangeRouterClient: {},
  syntheticsReaderClient: {},
  orderVaultClient: {},
  sacTokenClient: {},
  stakingRouterClient: {},
}))

vi.mock("../../lib/referrals", () => ({
  validateReferralCode: vi.fn(() => null),
  createAffiliateCode: vi.fn(),
}))

vi.mock("../../queries/useReferralCode", () => ({
  useReferralCode: () => codeState,
}))

vi.mock("../../queries/useReferralTier", () => ({
  useReferralTier: () => tierState,
}))

vi.mock("../../queries/useReferralStats", () => ({
  useReferralStats: () => statsState,
}))

vi.mock("../../hooks/use-referrals-data", () => ({
  useAffiliateReferrals: () => rosterState,
}))

// ── Helpers ──────────────────────────────────────────────────────────────────

const ACCOUNT_A = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
const ACCOUNT_B = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>{children}</ThemeProvider>
      </QueryClientProvider>
    )
  }
}

function rosterRow(account: string): AffiliateReferral {
  return {
    account,
    volumeUsd: null,
    commissionUsd: null,
    registeredAt: "2026-10-15T12:30:00.000Z",
  }
}

async function renderTab() {
  const { AffiliatesTab } = await import("./affiliates-tab")
  const Wrapper = createWrapper()
  render(
    <Wrapper>
      <AffiliatesTab />
    </Wrapper>,
  )
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("AffiliatesTab", () => {
  beforeEach(() => {
    codeState.data = "MYCODE"
    tierState.data = 2
    statsState.data = {
      totalTraders: 7,
      volume24hUsd: 120.5,
      totalVolumeUsd: 5_000,
      totalRebatesUsd: 250,
      claimableRebateUsd: 250,
      tier: 2,
    }
    rosterState.data = []
    rosterState.isLoading = false
    rosterState.isDisabled = false
    rosterState.error = null
    useWalletStore.setState({
      address: ACCOUNT_A,
      walletId: "freighter",
      status: "connected",
      network: "testnet",
      pendingTransactionXdr: null,
    })
  })

  afterEach(() => {
    cleanup()
    useWalletStore.setState({
      address: null,
      walletId: null,
      status: "disconnected",
      network: "testnet",
      pendingTransactionXdr: null,
    })
  })

  describe("metric windows (issue 1198)", () => {
    it("shows lifetime totals with lifetime captions by default", async () => {
      await renderTab()

      expect(await screen.findByText("$5,000.00")).toBeInTheDocument()
      expect(screen.getByText("$250.00")).toBeInTheDocument()
      expect(screen.getByText("7")).toBeInTheDocument()
      expect(screen.getByText("Total referrals (all-time)")).toBeInTheDocument()
    })

    it("switches referred volume to the verified 24h figure when that window is selected", async () => {
      const user = userEvent.setup()
      await renderTab()
      await screen.findByText("$5,000.00")

      await user.click(screen.getByRole("button", { name: "24h" }))

      expect(await screen.findByText("$120.50")).toBeInTheDocument()
      expect(screen.queryByText("$5,000.00")).not.toBeInTheDocument()
    })

    it("keeps commissions labelled lifetime under the 24h filter", async () => {
      const user = userEvent.setup()
      await renderTab()
      await screen.findByText("$250.00")

      await user.click(screen.getByRole("button", { name: "24h" }))

      expect(screen.getByText("$250.00")).toBeInTheDocument()
      expect(screen.getByText("Commissions")).toBeInTheDocument()
    })

    it("disables unsupported windows instead of relabelling lifetime figures", async () => {
      await renderTab()

      expect(screen.getByRole("button", { name: "30d" })).toBeDisabled()
      expect(screen.getByRole("button", { name: "90d" })).toBeDisabled()
      expect(screen.getByRole("button", { name: "7d" })).toBeDisabled()
      expect(screen.getByRole("button", { name: "24h" })).toBeEnabled()
      expect(screen.getByRole("button", { name: "Total" })).toBeEnabled()
    })
  })

  describe("tier progress (issue 1199)", () => {
    it("renders confirmed tier and next tier with all-time qualifying volume", async () => {
      await renderTab()

      expect(await waitFor(() => screen.getAllByText("Silver").length)).toBeGreaterThan(0)
      expect(screen.getAllByText("Gold").length).toBeGreaterThan(0)
      expect(
        screen.getByText(/all-time referred volume and ignores the chart period/i),
      ).toBeInTheDocument()
    })

    it("keeps the confirmed tier visible while qualifying volume is unavailable", async () => {
      statsState.data = undefined
      await renderTab()

      await waitFor(() => {
        expect(screen.getByText("Tier progress unavailable")).toBeInTheDocument()
      })
      expect(screen.getAllByText("Silver").length).toBeGreaterThan(0)
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
    })

    it("reports a reached threshold at the exact tier boundary", async () => {
      statsState.data = {
        totalTraders: 7,
        volume24hUsd: 120.5,
        totalVolumeUsd: 2_500,
        totalRebatesUsd: 250,
        claimableRebateUsd: 250,
        tier: 1,
      }
      tierState.data = 1

      await renderTab()

      await waitFor(() => {
        expect(screen.getByLabelText("remaining volume")).toHaveTextContent(
          "Threshold reached",
        )
      })
    })

    it("does not move tier progress when the chart filter changes", async () => {
      const user = userEvent.setup()
      await renderTab()
      const before = screen.getByRole("progressbar").getAttribute("aria-valuenow")

      await user.click(screen.getByRole("button", { name: "24h" }))

      expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(before)
    })
  })

  describe("referral roster (issue 1200)", () => {
    it("renders roster accounts, registration dates and unindexed labels", async () => {
      rosterState.data = [rosterRow(ACCOUNT_A), rosterRow(ACCOUNT_B)]
      await renderTab()

      expect(screen.getByTitle(ACCOUNT_A)).toBeInTheDocument()
      expect(screen.getByTitle(ACCOUNT_B)).toBeInTheDocument()
      expect(screen.getAllByText("Not indexed")).toHaveLength(4)
      expect(screen.getAllByText(/UTC/).length).toBeGreaterThan(0)
    })

    it("labels missing volume and commission per row", async () => {
      rosterState.data = [
        { ...rosterRow(ACCOUNT_A), volumeUsd: 1_000, commissionUsd: 40 },
      ]
      await renderTab()

      expect(screen.getByText("$1,000.00")).toBeInTheDocument()
      expect(screen.getByText("$40.00")).toBeInTheDocument()
      expect(screen.getAllByText("Not indexed")).toHaveLength(0)
    })

    it("distinguishes disabled indexing from an empty roster", async () => {
      rosterState.isDisabled = true
      await renderTab()

      expect(
        screen.getByText("Referral tracking unavailable"),
      ).toBeInTheDocument()
      expect(screen.queryByText("No referrals yet")).not.toBeInTheDocument()

      cleanup()
      rosterState.isDisabled = false
      rosterState.data = []
      await renderTab()

      expect(screen.getByText("No referrals yet")).toBeInTheDocument()
      expect(
        screen.queryByText("Referral tracking unavailable"),
      ).not.toBeInTheDocument()
    })

    it("shows the indexer failure instead of an empty roster message", async () => {
      rosterState.error = new Error("indexer unavailable")
      await renderTab()

      expect(screen.getByText("Couldn't load referrals")).toBeInTheDocument()
      expect(screen.queryByText("No referrals yet")).not.toBeInTheDocument()
    })

    it("drops the previous owner's roster when the account switches", async () => {
      rosterState.data = [rosterRow(ACCOUNT_A)]
      await renderTab()
      expect(screen.getByTitle(ACCOUNT_A)).toBeInTheDocument()

      useWalletStore.setState({
        address: ACCOUNT_B,
        walletId: "freighter",
        status: "connected",
        network: "testnet",
        pendingTransactionXdr: null,
      })
      rosterState.data = [rosterRow(ACCOUNT_B)]
      cleanup()
      await renderTab()

      expect(screen.getByTitle(ACCOUNT_B)).toBeInTheDocument()
      expect(screen.queryByTitle(ACCOUNT_A)).not.toBeInTheDocument()
    })
  })
})
