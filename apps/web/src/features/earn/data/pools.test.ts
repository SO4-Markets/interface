import { describe, expect, it } from "vitest"
import { GLV_VAULTS, GM_POOLS } from "./pools"

describe("earn pool catalogue (issue 1114)", () => {
  it("carries no hard-coded performance numbers", () => {
    for (const entry of [...GM_POOLS, ...GLV_VAULTS]) {
      expect(Object.keys(entry)).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/^(apy|apr|tvlUsd|longPct|shortPct)$/)]),
      )
      for (const value of Object.values(entry)) {
        expect(typeof value, `${entry.id} has a numeric field`).not.toBe("number")
      }
    }
  })

  it("lists one GM pool per configured market", () => {
    expect(GM_POOLS.map((pool) => pool.id)).toEqual(["gm-twbtc-tusdc", "gm-teth-tusdc", "gm-txlm-tusdc"])
  })

  it("points every GLV vault at GM pools that exist", () => {
    const gmIds = new Set(GM_POOLS.map((pool) => pool.id))
    for (const vault of GLV_VAULTS) {
      expect(vault.underlyingPools.length).toBeGreaterThan(0)
      for (const poolId of vault.underlyingPools) {
        expect(gmIds.has(poolId), `${vault.id} → ${poolId}`).toBe(true)
      }
    }
  })
})
