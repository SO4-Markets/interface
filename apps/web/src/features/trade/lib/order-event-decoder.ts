import { scValToNative } from "@stellar/stellar-sdk/minimal"
import type { QueryClient } from "@tanstack/react-query"
import {
  invalidateMutationOutcomes,
} from "@/shared/lib/mutation-invalidation"
import type { AuthoritativeMutationAction } from "@/shared/lib/mutation-invalidation"
import type { ContractEvent } from "@/lib/soroban/events"

export type OrderEventType =
  | "OrderCreated"
  | "OrderExecuted"
  | "OrderCancelled"
  | "OrderUpdated"

export type DecodedOrderEvent = {
  id: string
  name: OrderEventType
  account: string | null
  orderId?: string | null
}

function extractEventName(event: ContractEvent): OrderEventType | null {
  if (event.topics.length === 0) return null

  try {
    const raw = scValToNative(event.topics[0])
    const name = String(raw ?? "").toLowerCase()

    if (name === "ordercreated") return "OrderCreated"
    if (name === "orderexecuted") return "OrderExecuted"
    if (name === "ordercancelled") return "OrderCancelled"
    if (name === "orderupdated") return "OrderUpdated"
  } catch {
    return null
  }

  return null
}

function extractAccount(event: ContractEvent): string | null {
  // 1. Check topic[1] (indexed account address)
  if (event.topics.length > 1) {
    try {
      const topic1 = scValToNative(event.topics[1])
      if (typeof topic1 === "string" && (topic1.startsWith("G") || topic1.startsWith("C"))) {
        return topic1
      }
    } catch {}
  }

  // 2. Check value payload (record fields)
  try {
    const val = scValToNative(event.value)
    if (val && typeof val === "object") {
      const record = val as Record<string, unknown>
      const candidate = record.account ?? record.receiver ?? record.user ?? record.trader
      if (typeof candidate === "string") return candidate
    }
  } catch {}

  return null
}

export function decodeOrderEvent(
  event: ContractEvent | null | undefined,
): DecodedOrderEvent | null {
  if (!event?.id) return null

  const name = extractEventName(event)
  if (!name) return null

  const account = extractAccount(event)

  return {
    id: event.id,
    name,
    account,
  }
}

/** Single source of truth mapping chain events onto refresh actions (#1130). */
export const ORDER_EVENT_REFRESH_ACTION: Record<
  OrderEventType,
  AuthoritativeMutationAction
> = {
  OrderCreated: "create",
  OrderUpdated: "update",
  OrderExecuted: "fill",
  OrderCancelled: "cancel",
}

/**
 * Applies the centralized refresh matrix for one typed event.
 *
 * Delegates to the shared mutation-invalidation matrix so event-driven
 * refresh, mutation-driven refresh, order history, fill history and
 * positions can never drift apart — and so the network segment of every
 * key is normalized the same way (the previous hand-rolled matrix keyed
 * queries by raw chain id, which never matched the normalized keys the
 * history hooks actually cache under, and skipped indexer history).
 */
export async function applyOrderEventRefreshMatrix(
  queryClient: QueryClient,
  eventName: OrderEventType,
  chainId: string,
  account: string,
): Promise<void> {
  await invalidateMutationOutcomes(
    queryClient,
    [ORDER_EVENT_REFRESH_ACTION[eventName]],
    { account, network: chainId },
  )
}

/** Coalesced refresh for an event burst: each family invalidates once. */
export async function applyOrderEventRefreshBurst(
  queryClient: QueryClient,
  eventNames: ReadonlyArray<OrderEventType>,
  chainId: string,
  account: string,
): Promise<void> {
  if (eventNames.length === 0) return
  await invalidateMutationOutcomes(
    queryClient,
    eventNames.map((name) => ORDER_EVENT_REFRESH_ACTION[name]),
    { account, network: chainId },
  )
}
