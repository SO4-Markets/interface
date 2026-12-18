import { TOKENS } from "../data/tokens"
import type { Order, Position } from "@/lib/graphql/types"

export type AccountBalanceSummary = {
  /** Supported collateral held in the connected wallet, in USD. */
  walletBalance: number
  /** Collateral locked in active positions, in USD. */
  depositedCollateral: number
  /** Collateral reserved by pending orders plus deposited collateral, in USD. */
  reservedFunds: number
  /** wallet − collateral reserved by pending orders, floored at zero. */
  availableToTrade: number
  /** wallet + deposited collateral. */
  totalAccountValue: number
  /**
   * Collateral symbols held or used that had no live price. Their value is
   * left out of every total above rather than guessed, so a non-empty list
   * means the totals are a lower bound.
   */
  unpricedSymbols: Array<string>
}

export type CollateralPriceLookup = (symbolOrAddress: string) => number | undefined

type BalanceInputs = {
  /** Wallet balances keyed by asset code, already in display units. */
  balances: Record<string, number> | undefined
  orders: Array<Pick<Order, "status" | "collateralDeltaAmount" | "collateralToken">>
  positions: Array<Pick<Position, "collateralAmount" | "collateralToken">>
  /** Live USD price for a collateral token; `undefined` when no feed is available. */
  getPrice: CollateralPriceLookup
}

// Orders that are still resting hold their collateral. Executed orders have
// become positions (counted as deposited collateral) and cancelled orders
// have released theirs.
const PENDING_ORDER_STATUSES = new Set(["CREATED", "UPDATED", "FROZEN"])

const DEFAULT_COLLATERAL_DECIMALS = 7

// Horizon reports balances by asset code, which can be either the protocol's
// token symbol (TUSDC) or the underlying asset (USDC, XLM for native).
const COLLATERAL_ALIASES: Record<string, string> = {
  BTC: "TWBTC",
  ETH: "TETH",
  XLM: "TXLM",
  USDC: "TUSDC",
}

function collateralSymbol(balanceSymbol: string): string | undefined {
  const symbol = COLLATERAL_ALIASES[balanceSymbol] ?? balanceSymbol
  return TOKENS.some((token) => token.symbol === symbol) ? symbol : undefined
}

function collateralDecimals(token: { symbol: string | null; decimals: number | null } | null): number {
  if (token?.decimals != null) return token.decimals
  const known = TOKENS.find((entry) => entry.symbol === token?.symbol)
  return known?.decimals ?? DEFAULT_COLLATERAL_DECIMALS
}

/** Indexer amounts are base-unit integer strings; convert to display units. */
function baseUnitsToAmount(raw: string | null, decimals: number): number {
  const value = Number(raw ?? "0")
  if (!Number.isFinite(value)) return 0
  return value / 10 ** decimals
}

function usablePrice(price: number | undefined): number | undefined {
  return price !== undefined && Number.isFinite(price) && price > 0 ? price : undefined
}

/**
 * Value every supported collateral at its live price. A collateral with no
 * usable price contributes zero and is reported in `unpricedSymbols`, so the
 * caller can say the figure is incomplete instead of showing a wrong number.
 */
export function computeAccountBalanceSummary({
  balances,
  orders,
  positions,
  getPrice,
}: BalanceInputs): AccountBalanceSummary {
  const unpriced = new Set<string>()

  const valueOf = (symbol: string, amount: number): number => {
    if (amount === 0) return 0
    const price = usablePrice(getPrice(symbol))
    if (price === undefined) {
      unpriced.add(symbol)
      return 0
    }
    return amount * price
  }

  let walletBalance = 0
  for (const [balanceSymbol, amount] of Object.entries(balances ?? {})) {
    const symbol = collateralSymbol(balanceSymbol)
    if (!symbol || !Number.isFinite(amount)) continue
    walletBalance += valueOf(symbol, amount)
  }

  let pendingOrderCollateral = 0
  for (const order of orders) {
    if (!PENDING_ORDER_STATUSES.has(order.status)) continue
    const symbol = order.collateralToken?.symbol
    if (!symbol) continue
    const amount = baseUnitsToAmount(order.collateralDeltaAmount, collateralDecimals(order.collateralToken))
    pendingOrderCollateral += valueOf(symbol, amount)
  }

  let depositedCollateral = 0
  for (const position of positions) {
    const symbol = position.collateralToken?.symbol
    if (!symbol) continue
    const amount = baseUnitsToAmount(position.collateralAmount, collateralDecimals(position.collateralToken))
    depositedCollateral += valueOf(symbol, amount)
  }

  return {
    walletBalance,
    depositedCollateral,
    reservedFunds: pendingOrderCollateral + depositedCollateral,
    availableToTrade: Math.max(walletBalance - pendingOrderCollateral, 0),
    totalAccountValue: walletBalance + depositedCollateral,
    unpricedSymbols: [...unpriced].sort(),
  }
}
