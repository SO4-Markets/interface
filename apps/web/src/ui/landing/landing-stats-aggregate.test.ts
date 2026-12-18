import { describe, expect, it } from "vitest"
import {
  aggregateLandingStats,
  validateAggregatePage,
} from "./landing-stats-aggregate"

const usd = (value: number) => (BigInt(value) * 10n ** 30n).toString()

describe("aggregateLandingStats (#1125)", () => {
  it("derives every aggregate field from executed fills and market data", () => {
    const stats = aggregateLandingStats(
      [
        { id: "1", account: "GA", status: "EXECUTED", sizeDeltaUsd: usd(100) },
        { id: "2", account: "GB", status: "EXECUTED", sizeDeltaUsd: usd(-50) },
        { id: "3", account: "GA", status: "EXECUTED", sizeDeltaUsd: usd(25) },
        { id: "4", account: "GC", status: "REQUESTED", sizeDeltaUsd: usd(999) },
      ],
      [
        { openInterestLong: 300, openInterestShort: 200, poolAmount: 1000 },
        { openInterestLong: 10, openInterestShort: 5, poolAmount: 500 },
      ],
    )
    expect(stats).toEqual({
      traders: 2,
      totalVolume: 175,
      openInterest: 515,
      liquidityTotal: 1500,
    })
  })

  it("counts an overlapping page fill exactly once", () => {
    const fill = {
      id: "1",
      account: "GA",
      status: "EXECUTED",
      sizeDeltaUsd: usd(100),
    }
    const stats = aggregateLandingStats([fill, fill], [])
    expect(stats.traders).toBe(1)
    expect(stats.totalVolume).toBe(100)
  })

  it("rejects malformed market values instead of rendering them", () => {
    expect(() =>
      aggregateLandingStats([], [
        { openInterestLong: Number.NaN, openInterestShort: 0, poolAmount: 0 },
      ]),
    ).toThrow(/openInterestLong/)
  })
})

describe("validateAggregatePage (#1125)", () => {
  it("accepts a well-formed page", () => {
    expect(
      validateAggregatePage({
        totalCount: 1,
        nodes: [
          { id: "1", account: "GA", status: "EXECUTED", sizeDeltaUsd: "1" },
        ],
      }).totalCount,
    ).toBe(1)
  })

  it("rejects pages missing schema fields", () => {
    expect(() => validateAggregatePage({ nodes: [] })).toThrow(/totalCount/)
    expect(() =>
      validateAggregatePage({ totalCount: 1, nodes: [{ id: "1" }] }),
    ).toThrow(/account/)
    expect(() => validateAggregatePage(null)).toThrow(/not an object/)
  })
})
