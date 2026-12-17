import { describe, expect, it } from "vitest"
import { parseEpochFilter, toDistributionRow } from "./distributions"
import type { RewardDistribution } from "@/lib/graphql/types"

function record(overrides: Partial<RewardDistribution> = {}): RewardDistribution {
  return {
    id: "d1",
    account: "GACCOUNT",
    epoch: 4,
    token: { id: "t", address: "CUSDC", symbol: "TUSDC", name: "Test USDC", decimals: 7, tokenType: null },
    amount: "10000000",
    amountUsd: (42n * 10n ** 30n).toString(),
    status: "DISTRIBUTED",
    ledger: 10,
    timestamp: new Date("2026-06-15T00:00:00Z"),
    transactionHash: "abc123def456",
    ...overrides,
  }
}

describe("toDistributionRow", () => {
  it("converts the 1e30 USD value and keeps epoch, token and tx", () => {
    expect(toDistributionRow(record())).toMatchObject({
      epoch: "4",
      amountUsd: 42,
      token: "TUSDC",
      status: "distributed",
      txHash: "abc123def456",
    })
  })

  it.each([
    ["PENDING", "pending"],
    ["DISTRIBUTED", "distributed"],
    ["CLAIMABLE", "claim"],
    ["CLAIMED", "claimed"],
    ["SOMETHING_NEW", "pending"],
  ])("maps indexer status %s to %s", (status, expected) => {
    expect(toDistributionRow(record({ status })).status).toBe(expected)
  })

  it("shows zero USD when the indexer has no or malformed USD value", () => {
    expect(toDistributionRow(record({ amountUsd: null })).amountUsd).toBe(0)
    expect(toDistributionRow(record({ amountUsd: "1.5e30" })).amountUsd).toBe(0)
  })

  it("falls back to the token address, then a dash, for the token label", () => {
    const noSymbol = record({ token: { id: "t", address: "CXYZ", symbol: null, name: null, decimals: 7, tokenType: null } })
    expect(toDistributionRow(noSymbol).token).toBe("CXYZ")
    expect(toDistributionRow(record({ token: null })).token).toBe("—")
  })
})

describe("parseEpochFilter", () => {
  it.each([
    ["", null],
    ["  ", null],
    ["7", 7],
    [" 12 ", 12],
    ["0", 0],
    ["-1", null],
    ["1.5", null],
    ["abc", null],
    ["99999999999999999999", null],
  ])("parses %j as %j", (input, expected) => {
    expect(parseEpochFilter(input)).toBe(expected)
  })
})
