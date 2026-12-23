/**
 * apps/web/src/features/referrals/lib/computeReferralVolume.ts
 *
 * Compute total referral volume from executed orders.
 * Maintains arithmetic precision without loss.
 */

import type { Order } from "@/lib/graphql/types"

export interface ReferralVolumeResult {
  /** Total volume in 30-decimal base units (1e30 = 1 USD, matching the indexer Order schema). */
  totalVolume: string
  /** True when one or more executed orders had an invalid or unparseable sizeDeltaUsd. */
  hasIncompleteData: boolean
  /** IDs of executed orders whose sizeDeltaUsd could not be parsed as BigInt. */
  invalidOrderIds: Array<string>
}

/**
 * Compute total referral volume by summing executed order size deltas,
 * deduplicating by order ID, and reporting malformed amounts without
 * discarding valid rows.
 *
 * Time complexity: O(n) where n is orders.length.
 * Space complexity: O(n) for the seen-IDs set.
 *
 * @param orders - Array of orders to compute volume from
 * @returns Volume result with totalVolume in 30-decimal base units (1e30 = 1 USD)
 */
export function computeReferralVolumeDetailed(orders: Array<Order>): ReferralVolumeResult {
  if (orders.length === 0) {
    return { totalVolume: "0", hasIncompleteData: false, invalidOrderIds: [] }
  }

  let totalVolume = BigInt(0)
  let hasIncompleteData = false
  const invalidOrderIds: Array<string> = []
  const seenIds = new Set<string>()

  for (const order of orders) {
    if (order.id) {
      if (seenIds.has(order.id)) {
        continue
      }
      seenIds.add(order.id)
    }

    const normalizedStatus = order.status?.trim().toLowerCase()
    if (normalizedStatus !== "executed") {
      continue
    }

    if (!order.sizeDeltaUsd) {
      hasIncompleteData = true
      if (order.id) invalidOrderIds.push(order.id)
      continue
    }

    try {
      const sizeDelta = BigInt(order.sizeDeltaUsd)
      // Take absolute value to handle both increases and decreases
      totalVolume += sizeDelta < 0 ? -sizeDelta : sizeDelta
    } catch {
      hasIncompleteData = true
      if (order.id) invalidOrderIds.push(order.id)
    }
  }

  return {
    totalVolume: totalVolume.toString(),
    hasIncompleteData,
    invalidOrderIds,
  }
}

/**
 * Compute total referral volume by summing executed order size deltas.
 * Uses BigInt for precision to avoid floating point errors.
 *
 * @param orders - Array of orders to compute volume from
 * @returns Total volume as a string in 30-decimal base units (1e30 = 1 USD)
 */
export function computeReferralVolume(orders: Array<Order>): string {
  return computeReferralVolumeDetailed(orders).totalVolume
}

/**
 * Format volume string to human-readable USD with decimals.
 * Assumes input is in base units with 30 decimals (1e30 format).
 *
 * @param volumeStr - Volume string in base units
 * @param decimals - Number of decimals (default 30 for USD 1e30)
 * @returns Formatted volume string (e.g., "1234.56")
 */
export function formatReferralVolume(volumeStr: string, decimals = 30): string {
  if (!volumeStr || volumeStr === "0") {
    return "0"
  }

  try {
    const volume = BigInt(volumeStr)
    const divisor = BigInt(10) ** BigInt(decimals)
    const integerPart = volume / divisor
    const fractionalPart = volume % divisor

    // Format with 2 decimal places for display
    const fractionalStr = fractionalPart.toString().padStart(decimals, "0").slice(0, 2)
    
    return `${integerPart}.${fractionalStr}`
  } catch (error) {
    console.error("Error formatting referral volume:", error)
    return "0"
  }
}
