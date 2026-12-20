/**
 * apps/web/src/app/config/network.ts
 *
 * Derives the active Stellar network configuration from ENV.
 * Flip VITE_NETWORK=mainnet to switch all URLs and the network
 * passphrase in one shot.
 *
 * Usage:
 *   import { NETWORK } from "@/app/config/network"
 *   const server = new rpc.Server(NETWORK.rpcUrl)
 *   const link   = `${NETWORK.explorerBaseUrl}/tx/${hash}`
 */

import {
  explorerAccountUrl as buildExplorerAccountUrl,
  explorerTxUrl as buildExplorerTxUrl,
  explorerBaseUrl,
} from "@workspace/ui/lib/explorer"
import { ENV } from "./env"

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type NetworkConfig = {
  /** "testnet" | "mainnet" */
  name: "testnet" | "mainnet"
  /** Soroban JSON-RPC endpoint. */
  rpcUrl: string
  /** Horizon REST API endpoint. */
  horizonUrl: string
  /**
   * Network passphrase used when building / signing / verifying transactions.
   *   Testnet : Test SDF Network ; September 2015
   *   Mainnet : Public Global Stellar Network ; September 2015
   */
  networkPassphrase: string
  /**
   * Base URL for stellar.expert block explorer.
   * Append `/tx/<hash>`, `/account/<id>`, etc.
   *   Testnet : https://stellar.expert/explorer/testnet
   *   Mainnet : https://stellar.expert/explorer/public
   */
  explorerBaseUrl: string
}

// ─────────────────────────────────────────────────────────────────────────────
// NETWORK — single active config, derived at startup
// ─────────────────────────────────────────────────────────────────────────────

export const NETWORK: NetworkConfig =
  ENV.NETWORK === "mainnet"
    ? {
        name: "mainnet",
        rpcUrl: ENV.RPC_URL,
        horizonUrl: ENV.HORIZON_URL,
        networkPassphrase: "Public Global Stellar Network ; September 2015",
        explorerBaseUrl: explorerBaseUrl("mainnet"),
      }
    : {
        name: "testnet",
        rpcUrl: ENV.RPC_URL,
        horizonUrl: ENV.HORIZON_URL,
        networkPassphrase: "Test SDF Network ; September 2015",
        explorerBaseUrl: explorerBaseUrl("testnet"),
      }

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Build a stellar.expert transaction explorer URL for the active network. */
export function explorerTxUrl(hash: string): string {
  return buildExplorerTxUrl(hash, NETWORK.name)
}

/** Build a stellar.expert account explorer URL for the active network. */
export function explorerAccountUrl(address: string): string {
  return buildExplorerAccountUrl(address, NETWORK.name)
}
