/**
 * Block-explorer URL builders for stellar.expert.
 *
 * Single source of truth for explorer URLs. stellar.expert uses
 * network-specific path prefixes:
 *   Testnet : https://stellar.expert/explorer/testnet/…
 *   Mainnet : https://stellar.expert/explorer/public/…
 *
 * Every helper takes an explicit `network` so it works independently of any
 * app-level config singleton, which keeps it trivial to test.
 */

export type ExplorerNetwork = "testnet" | "mainnet"

/** Base URL for stellar.expert on the given network (no trailing slash). */
export function explorerBaseUrl(network: ExplorerNetwork): string {
  return network === "mainnet"
    ? "https://stellar.expert/explorer/public"
    : "https://stellar.expert/explorer/testnet"
}

/**
 * Build a stellar.expert URL for a transaction hash.
 *
 * @example
 * explorerTxUrl("abc123", "testnet")
 * // "https://stellar.expert/explorer/testnet/tx/abc123"
 */
export function explorerTxUrl(
  hash: string,
  network: ExplorerNetwork = "testnet",
): string {
  return `${explorerBaseUrl(network)}/tx/${hash}`
}

/**
 * Build a stellar.expert URL for an account (G... public key).
 *
 * @example
 * explorerAccountUrl("GAAZI...", "mainnet")
 * // "https://stellar.expert/explorer/public/account/GAAZI..."
 */
export function explorerAccountUrl(
  address: string,
  network: ExplorerNetwork = "testnet",
): string {
  return `${explorerBaseUrl(network)}/account/${address}`
}

/**
 * Build a stellar.expert URL for a contract (C... address).
 *
 * @example
 * explorerContractUrl("CAAAA...", "testnet")
 * // "https://stellar.expert/explorer/testnet/contract/CAAAA..."
 */
export function explorerContractUrl(
  contractId: string,
  network: ExplorerNetwork = "testnet",
): string {
  return `${explorerBaseUrl(network)}/contract/${contractId}`
}
