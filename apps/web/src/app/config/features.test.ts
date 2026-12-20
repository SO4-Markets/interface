import { beforeEach, describe, expect, it, vi } from "vitest"
import { isFeatureEnabled, requireFeatureContract } from "./features"
import type * as ContractsModule from "./contracts"

const contracts = vi.hoisted(
  (): { CONTRACTS: Record<string, string> } => ({ CONTRACTS: {} }),
)

vi.mock("./contracts", async (importOriginal) => {
  const actual = await importOriginal<typeof ContractsModule>()
  Object.assign(contracts.CONTRACTS, actual.CONTRACTS)
  return { CONTRACTS: contracts.CONTRACTS }
})

describe("feature flags for optional contracts", () => {
  beforeEach(() => {
    contracts.CONTRACTS.stakingRouter = ""
    contracts.CONTRACTS.glvRouter = ""
    contracts.CONTRACTS.vestingRouter = ""
  })

  it("disables every feature while its router is not deployed", () => {
    expect(isFeatureEnabled("staking")).toBe(false)
    expect(isFeatureEnabled("glv")).toBe(false)
    expect(isFeatureEnabled("vesting")).toBe(false)
  })

  it("enables each feature independently once its router has an address", () => {
    contracts.CONTRACTS.glvRouter = "CGLV"

    expect(isFeatureEnabled("glv")).toBe(true)
    expect(isFeatureEnabled("staking")).toBe(false)
    expect(isFeatureEnabled("vesting")).toBe(false)
  })

  it("returns the router address for an enabled feature", () => {
    contracts.CONTRACTS.stakingRouter = "CSTAKING"
    contracts.CONTRACTS.vestingRouter = "CVESTING"

    expect(requireFeatureContract("staking")).toBe("CSTAKING")
    expect(requireFeatureContract("vesting")).toBe("CVESTING")
  })

  it.each([
    ["staking", "Staking router is not deployed on this network."],
    ["glv", "GLV router is not deployed on this network."],
    ["vesting", "Vesting router is not deployed on this network."],
  ] as const)("throws the existing message for undeployed %s", (feature, message) => {
    expect(() => requireFeatureContract(feature)).toThrow(message)
  })
})
