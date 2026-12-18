import { useMemo } from "react"
import { computeAccountBalanceSummary } from "../lib/account-balance-summary"
import { useTokenPrices } from "./useTokenPrices"
import { useAccountOrders } from "./useAccountOrders"
import { useAccountPositions } from "./useAccountPositions"
import type { AccountBalanceSummary } from "../lib/account-balance-summary"
import { useTokenBalances } from "@/features/wallet/hooks/useTokenBalances"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

export type { AccountBalanceSummary }

export function useAccountBalanceSummary(): AccountBalanceSummary | null {
  const account = useWalletStore((s) => s.address)
  const { getPrice } = useTokenPrices()
  const { data: balances } = useTokenBalances()
  const { data: orders } = useAccountOrders(account)
  const { data: positions } = useAccountPositions(account)

  return useMemo(() => {
    if (!account) return null

    return computeAccountBalanceSummary({
      balances,
      orders,
      positions,
      getPrice: (symbol) => {
        const price = getPrice(symbol)
        return price ? (price.minPrice + price.maxPrice) / 2 : undefined
      },
    })
  }, [balances, orders, positions, account, getPrice])
}
