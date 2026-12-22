import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import {
  mapAffiliateRoster,
  useAffiliateReferrals,
} from "./use-referrals-data"
import type { TraderReferral } from "@/lib/graphql/types"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockUseAffiliateTraders = vi.hoisted(() => vi.fn())

vi.mock("./useAffiliateTraders", () => ({
  useAffiliateTraders: mockUseAffiliateTraders,
}))

vi.mock("@/lib/contracts", () => ({
  referralStorageClient: {},
  getAffiliateCode: vi.fn(),
  getTraderDiscountBps: vi.fn(),
  getTraderReferralCode: vi.fn(),
  affiliateCodeStorageKey: (a: string) => `affiliate-code:${a}`,
}))

// ── Fixtures ──────────────────────────────────────────────────────────────────

const OWNER_A = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
const OWNER_B = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"

function referralFixture(input: {
  id: string
  trader: string
  referrer?: string
  createdAt: string
}): TraderReferral {
  const referrer = input.referrer ?? OWNER_A
  const created = new Date(input.createdAt)
  return {
    id: input.id,
    trader: input.trader,
    referrer,
    status: "ACTIVE",
    createdLedger: 1,
    createdTimestamp: created,
    createdTransactionHash: `${input.id}-hash`,
    referralCode: {
      id: `${input.id}-code`,
      code: "MYCODE",
      owner: referrer,
      status: "ACTIVE",
      createdLedger: 1,
      createdTimestamp: created,
      createdTransactionHash: `${input.id}-code-hash`,
    },
    updatedLedger: null,
    updatedTimestamp: null,
    updatedTransactionHash: null,
  }
}

function Probe() {
  const { data, isLoading, isDisabled, error } = useAffiliateReferrals()
  return (
    <div
      data-testid="roster"
      data-accounts={data.map((row) => row.account).join(",")}
      data-registered={data.map((row) => row.registeredAt ?? "null").join(",")}
      data-volume={data.map((row) => row.volumeUsd ?? "null").join(",")}
      data-commission={data.map((row) => row.commissionUsd ?? "null").join(",")}
      data-state={`${isLoading}|${isDisabled}|${error ? error.message : "null"}`}
    />
  )
}

function connectedAs(address: string | null) {
  useWalletStore.setState({
    address,
    walletId: address ? "freighter" : null,
    status: address ? "connected" : "disconnected",
    network: "testnet",
    pendingTransactionXdr: null,
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("mapAffiliateRoster (issue 1200)", () => {
  it("maps indexed trader relationships to one stable roster entry per trader", () => {
    const rows = [
      referralFixture({ id: "1", trader: "GTRADER1", createdAt: "2026-10-01T00:00:00Z" }),
      referralFixture({ id: "2", trader: "GTRADER2", createdAt: "2026-10-05T00:00:00Z" }),
    ]

    const roster = mapAffiliateRoster(rows, OWNER_A)

    expect(roster.map((row) => row.account)).toEqual(["GTRADER2", "GTRADER1"])
  })

  it("keeps only the newest record for a duplicated trader", () => {
    const rows = [
      referralFixture({ id: "old", trader: "GTRADER1", createdAt: "2026-09-01T00:00:00Z" }),
      referralFixture({ id: "new", trader: "GTRADER1", createdAt: "2026-10-09T00:00:00Z" }),
    ]

    const roster = mapAffiliateRoster(rows, OWNER_A)

    expect(roster).toHaveLength(1)
    expect(roster[0].registeredAt).toBe("2026-10-09T00:00:00.000Z")
  })

  it("drops rows the indexer attributes to a different referrer", () => {
    const rows = [
      referralFixture({ id: "mine", trader: "GTRADER1", createdAt: "2026-10-01T00:00:00Z" }),
      referralFixture({
        id: "foreign",
        trader: "GTRADER2",
        referrer: OWNER_B,
        createdAt: "2026-10-02T00:00:00Z",
      }),
    ]

    const roster = mapAffiliateRoster(rows, OWNER_A)

    expect(roster.map((row) => row.account)).toEqual(["GTRADER1"])
  })

  it("labels volume and commission as unindexed instead of inventing numbers", () => {
    const roster = mapAffiliateRoster(
      [referralFixture({ id: "1", trader: "GTRADER1", createdAt: "2026-10-01T00:00:00Z" })],
      OWNER_A,
    )

    expect(roster[0].volumeUsd).toBeNull()
    expect(roster[0].commissionUsd).toBeNull()
  })

  it("falls back to a null registration date when the record has none", () => {
    const row = referralFixture({ id: "1", trader: "GTRADER1", createdAt: "2026-10-01T00:00:00Z" })
    row.createdTimestamp = "" as unknown as Date

    const roster = mapAffiliateRoster([row], OWNER_A)

    expect(roster[0].registeredAt).toBeNull()
  })
})

describe("useAffiliateReferrals (issue 1200)", () => {
  beforeEach(() => {
    mockUseAffiliateTraders.mockReset()
    connectedAs(OWNER_A)
  })

  afterEach(() => {
    cleanup()
    connectedAs(null)
  })

  it("exposes the connected owner's roster entries through the hook", async () => {
    mockUseAffiliateTraders.mockReturnValue({
      data: [
        referralFixture({ id: "1", trader: "GTRADER1", createdAt: "2026-10-01T00:00:00Z" }),
        referralFixture({ id: "2", trader: "GTRADER2", createdAt: "2026-10-05T00:00:00Z" }),
      ],
      isLoading: false,
      isDisabled: false,
      error: null,
    })

    render(<Probe />)

    const roster = screen.getByTestId("roster")
    expect(roster.getAttribute("data-accounts")).toBe("GTRADER2,GTRADER1")
    expect(roster.getAttribute("data-volume")).toBe("null,null")
    expect(roster.getAttribute("data-commission")).toBe("null,null")
    expect(roster.getAttribute("data-state")).toBe("false|false|null")
  })

  it("keeps an empty roster distinct from disabled indexing", async () => {
    mockUseAffiliateTraders.mockReturnValue({
      data: [],
      isLoading: false,
      isDisabled: true,
      error: null,
    })

    render(<Probe />)
    expect(screen.getByTestId("roster").getAttribute("data-state")).toBe(
      "false|true|null",
    )

    mockUseAffiliateTraders.mockReturnValue({
      data: [],
      isLoading: false,
      isDisabled: false,
      error: null,
    })
    cleanup()
    render(<Probe />)
    expect(screen.getByTestId("roster").getAttribute("data-state")).toBe(
      "false|false|null",
    )
  })

  it("surfaces indexer errors without inventing roster rows", async () => {
    mockUseAffiliateTraders.mockReturnValue({
      data: [],
      isLoading: false,
      isDisabled: false,
      error: new Error("indexer unavailable"),
    })

    render(<Probe />)

    const roster = screen.getByTestId("roster")
    expect(roster.getAttribute("data-accounts")).toBe("")
    expect(roster.getAttribute("data-state")).toBe("false|false|indexer unavailable")
  })

  it("replaces the roster wholesale when the connected account switches", async () => {
    const ownerARows = [
      referralFixture({ id: "a1", trader: "GTRADER_A1", createdAt: "2026-10-01T00:00:00Z" }),
    ]
    const ownerBRows = [
      referralFixture({
        id: "b1",
        trader: "GTRADER_B1",
        referrer: OWNER_B,
        createdAt: "2026-10-02T00:00:00Z",
      }),
    ]

    mockUseAffiliateTraders.mockReturnValue({
      data: ownerARows,
      isLoading: false,
      isDisabled: false,
      error: null,
    })
    const { rerender } = render(<Probe />)
    expect(screen.getByTestId("roster").getAttribute("data-accounts")).toBe(
      "GTRADER_A1",
    )

    connectedAs(OWNER_B)
    mockUseAffiliateTraders.mockReturnValue({
      data: ownerBRows,
      isLoading: false,
      isDisabled: false,
      error: null,
    })
    rerender(<Probe />)

    await waitFor(() => {
      expect(screen.getByTestId("roster").getAttribute("data-accounts")).toBe(
        "GTRADER_B1",
      )
    })
    expect(screen.getByTestId("roster").getAttribute("data-accounts")).not.toContain(
      "GTRADER_A1",
    )
  })

  it("returns an empty roster while the wallet is disconnected", async () => {
    connectedAs(null)
    mockUseAffiliateTraders.mockReturnValue({
      data: [],
      isLoading: false,
      isDisabled: true,
      error: null,
    })

    render(<Probe />)

    expect(screen.getByTestId("roster").getAttribute("data-accounts")).toBe("")
  })
})
