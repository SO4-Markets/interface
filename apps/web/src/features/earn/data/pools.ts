import { POOL_MARKETS } from "@/features/pools/data/markets"

/**
 * Static identity of the GM pools and GLV vaults the earn page lists.
 *
 * Nothing here is a performance number: APY, TVL and composition are read
 * live (see `queries/useGMPoolData.ts` and `queries/useGLVVaultData.ts`) and
 * shown as unavailable when no live source answers.
 */

export type GmPool = {
  id: string
  marketAddress: string
  name: string
  longToken: string
  shortToken: string
}

export type GlvVault = {
  id: string
  /**
   * On-chain GLV token address, or `null` while the vault is not deployed.
   * Without it there is no live TVL or balance to read.
   */
  address: string | null
  name: string
  displayPair: string
  underlyingPools: Array<string>
}

export const GM_POOLS: Array<GmPool> = POOL_MARKETS.map((market) => ({
  id: `gm-${market.label.toLowerCase().replace("/", "-")}`,
  marketAddress: market.marketToken,
  name: market.displayName,
  longToken: market.longSymbol,
  shortToken: market.shortSymbol,
}))

// The GLV router and vault tokens are not deployed yet (contracts.json has
// `glv-router: null`), so no vault has an address.
export const GLV_VAULTS: Array<GlvVault> = [
  {
    id: "glv-btc-usdc",
    address: null,
    name: "GLV",
    displayPair: "BTC-USDC",
    underlyingPools: ["gm-twbtc-tusdc", "gm-teth-tusdc"],
  },
  {
    id: "glv-xlm-usdc",
    address: null,
    name: "GLV",
    displayPair: "XLM-USDC",
    underlyingPools: ["gm-txlm-tusdc"],
  },
]
