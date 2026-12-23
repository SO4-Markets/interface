import { describe, expect, it } from "vitest"
import { computeReferralVolume, computeReferralVolumeDetailed } from "./computeReferralVolume"
import type { Order } from "@/lib/graphql/types"

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: "order-1",
    account: "GABC",
    marketAddress: "CMKT",
    collateralToken: "CUSDC",
    sizeDeltaUsd: "1000000000000000000000000000000",
    initialCollateralDeltaAmount: "0",
    orderType: "MarketIncrease",
    isLong: true,
    status: "EXECUTED",
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  } as Order
}

describe("computeReferralVolumeDetailed", () => {
  it("normalizes uppercase and lowercase executed statuses", () => {
    const orders = [
      makeOrder({ id: "1", status: "EXECUTED", sizeDeltaUsd: "100" }),
      makeOrder({ id: "2", status: "executed", sizeDeltaUsd: "250" }),
    ]
    const result = computeReferralVolumeDetailed(orders)
    expect(result).toEqual({
      totalVolume: "350",
      hasIncompleteData: false,
      invalidOrderIds: [],
    })
  })

  it("handles negative sizeDeltaUsd (decreases) using absolute value", () => {
    const orders = [
      makeOrder({ id: "1", status: "EXECUTED", sizeDeltaUsd: "500" }),
      makeOrder({ id: "2", status: "EXECUTED", sizeDeltaUsd: "-300" }),
    ]
    expect(computeReferralVolumeDetailed(orders).totalVolume).toBe("800")
  })

  it("deduplicates order IDs", () => {
    const orders = [
      makeOrder({ id: "dup-1", status: "EXECUTED", sizeDeltaUsd: "400" }),
      makeOrder({ id: "dup-1", status: "EXECUTED", sizeDeltaUsd: "400" }),
      makeOrder({ id: "2", status: "EXECUTED", sizeDeltaUsd: "100" }),
    ]
    expect(computeReferralVolumeDetailed(orders).totalVolume).toBe("500")
  })

  it("ignores cancelled and requested orders", () => {
    const orders = [
      makeOrder({ id: "1", status: "EXECUTED", sizeDeltaUsd: "200" }),
      makeOrder({ id: "2", status: "CANCELLED", sizeDeltaUsd: "999" }),
      makeOrder({ id: "3", status: "REQUESTED", sizeDeltaUsd: "888" }),
    ]
    expect(computeReferralVolumeDetailed(orders)).toEqual({
      totalVolume: "200",
      hasIncompleteData: false,
      invalidOrderIds: [],
    })
  })

  it("propagates incomplete-data flag on malformed row without discarding valid BigInt values beyond Number precision", () => {
    const largeValue = "900719925474099312345678901234" // > Number.MAX_SAFE_INTEGER
    const orders = [
      makeOrder({ id: "bad-1", status: "EXECUTED", sizeDeltaUsd: "not-a-bigint" }),
      makeOrder({ id: "good-1", status: "EXECUTED", sizeDeltaUsd: largeValue }),
    ]
    const result = computeReferralVolumeDetailed(orders)
    expect(result).toEqual({
      totalVolume: largeValue,
      hasIncompleteData: true,
      invalidOrderIds: ["bad-1"],
    })
    expect(computeReferralVolume(orders)).toBe(largeValue)
  })
})
