/**
 * apps/web/src/app/config/features.ts
 *
 * Single source of truth for features that depend on contracts which may not
 * be deployed on the active network yet (StakingRouter, GLV router,
 * VestingRouter).
 *
 * A feature is enabled exactly when its router has an address in
 * packages/contracts/contracts.json (an empty string means "not deployed").
 * Flags are read from CONTRACTS on every call rather than frozen at import
 * time, so they follow the same source of truth the rest of the app uses.
 *
 * Rule: feature code MUST ask this module whether a feature is available,
 * never test `CONTRACTS.<router>` directly.
 */

import { CONTRACTS } from "./contracts"
import type { ContractAddresses } from "./contracts"

export type FeatureFlag = "staking" | "glv" | "vesting"

/** The contract each feature needs in order to be live. */
const FEATURE_CONTRACT = {
  staking: "stakingRouter",
  glv: "glvRouter",
  vesting: "vestingRouter",
} as const satisfies Record<FeatureFlag, keyof ContractAddresses>

/** Human label used in "not deployed" errors. */
const FEATURE_LABEL: Record<FeatureFlag, string> = {
  staking: "Staking router",
  glv: "GLV router",
  vesting: "Vesting router",
}

export function isFeatureEnabled(feature: FeatureFlag): boolean {
  return !!CONTRACTS[FEATURE_CONTRACT[feature]]
}

/**
 * Returns the feature's contract address, or throws if the feature is not
 * deployed on this network.
 */
export function requireFeatureContract(feature: FeatureFlag): string {
  if (!isFeatureEnabled(feature)) {
    throw new Error(`${FEATURE_LABEL[feature]} is not deployed on this network.`)
  }
  return CONTRACTS[FEATURE_CONTRACT[feature]]
}
