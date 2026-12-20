/**
 * Transaction recovery utilities
 */

import { explorerAccountUrl, explorerTxUrl } from "@/app/config/network"
import { openExternalUrl } from "@/shared/lib/external-link"

export type TransactionRecoveryAction =
  | "retry"
  | "cancel"
  | "view-explorer"
  | "view-account"

export interface TransactionRecoveryContext {
  txHash?: string
  account?: string
  type: "order" | "swap" | "liquidity-pool"
  canRetry: boolean
  canCancel: boolean
}

export function getRecoveryActions(context: TransactionRecoveryContext): Array<TransactionRecoveryAction> {
  const actions: Array<TransactionRecoveryAction> = []

  if (context.canRetry) actions.push("retry")
  if (context.canCancel) actions.push("cancel")
  if (context.txHash) actions.push("view-explorer")
  if (context.account) actions.push("view-account")

  return actions
}

export function executeRecoveryAction(
  action: TransactionRecoveryAction,
  context: TransactionRecoveryContext,
  callbacks: {
    onRetry?: () => Promise<void>
    onCancel?: () => Promise<void>
  }
): void | Promise<void> {
  switch (action) {
    case "retry":
      return callbacks.onRetry?.()
    case "cancel":
      return callbacks.onCancel?.()
    case "view-explorer":
      if (context.txHash) {
        openExternalUrl(explorerTxUrl(context.txHash))
      }
      break
    case "view-account":
      if (context.account) {
        openExternalUrl(explorerAccountUrl(context.account))
      }
      break
  }
}
