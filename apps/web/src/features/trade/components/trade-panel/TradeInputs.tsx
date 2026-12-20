import { useState } from "react"
import { useTokenPrices } from "../../hooks/useTokenPrices"
import { useTokenBalances } from "../../../wallet/hooks/useTokenBalances"
import { getToken } from "../../data/tokens"
import { SizePresets } from "./SizePresets"
import { formatTokenLabel } from "./format-token-label"
import type { useTradeState } from "../../hooks/useTradeState"
import { NumberInput } from "@/shared/components/NumberInput"
import { TokenIcon } from "@/shared/components/TokenIcon"
import { formatSorobanAmount, toSorobanAmount } from "@/shared/lib/bignum"
import { validateAmount, validateBalance } from "@/lib/input-validation"

type TradeController = ReturnType<typeof useTradeState>

export function TradeInputs({
  trade,
  onValidationChange,
}: {
  trade: TradeController
  onValidationChange: (error: string | null) => void
}) {
  const {
    fromAmount,
    fromTokenAddress,
    toTokenAddress,
    collateralAddress,
    tradeFlags,
    setFromAmount,
    switchTokens,
  } = trade
  const { getMidPrice } = useTokenPrices()
  const { data: balances } = useTokenBalances()
  const [amountValidationError, setAmountValidationError] = useState<
    string | null
  >(null)

  const activeInputTokenAddress = tradeFlags.isSwap
    ? fromTokenAddress
    : collateralAddress!
  const fromPrice = getMidPrice(activeInputTokenAddress)
  const fromUsd = parseFloat(fromAmount || "0") * fromPrice
  const inputToken = getToken(activeInputTokenAddress)
  const walletBalance =
    balances?.[inputToken?.symbol ?? activeInputTokenAddress]
  const fromTokenLabel = formatTokenLabel(activeInputTokenAddress)
  const toTokenLabel = formatTokenLabel(toTokenAddress)

  const handleAmountChange = (value: string) => {
    setFromAmount(value)
    let error: string | null = null
    if (value) {
      error = validateAmount(value, { maxAmount: walletBalance }).error
      if (!error && walletBalance !== undefined) {
        error = validateBalance(parseFloat(value), walletBalance).error
      }
    }
    setAmountValidationError(error)
    onValidationChange(error)
  }

  function handleFill(percent: number) {
    if (walletBalance === undefined) return
    const decimals = inputToken?.decimals ?? 7
    const balance = toSorobanAmount(walletBalance, decimals)
    handleAmountChange(
      formatSorobanAmount((balance * BigInt(percent)) / 100n, decimals)
    )
  }

  return (
    <div className="mt-3 min-w-0 space-y-2">
      {/* Pay */}
      <div className="space-y-1">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <label className="text-xs text-muted-foreground">
            {tradeFlags.isSwap ? "Pay" : "Collateral"}
          </label>
          {walletBalance !== undefined && (
            <span className="min-w-0 text-right text-xs text-muted-foreground">
              Balance:{" "}
              <span className="font-mono font-medium [overflow-wrap:anywhere] text-foreground">
                {walletBalance.toLocaleString(undefined, {
                  maximumFractionDigits: 6,
                })}{" "}
                {fromTokenLabel}
              </span>
            </span>
          )}
        </div>
        <NumberInput
          value={fromAmount}
          onValueChange={handleAmountChange}
          placeholder="0.00"
          className="font-mono text-sm"
          onMax={
            walletBalance !== undefined
              ? () => {
                  const maxStr = walletBalance.toString()
                  handleAmountChange(maxStr)
                }
              : undefined
          }
          usdValue={fromUsd > 0 ? fromUsd : undefined}
        />
        {amountValidationError && (
          <p className="text-xs [overflow-wrap:anywhere] text-red-500">
            {amountValidationError}
          </p>
        )}
      </div>

      {/* Size quick-fill buttons */}
      {walletBalance !== undefined && walletBalance > 0 && (
        <SizePresets onFill={handleFill} />
      )}

      {/* Swap arrow */}
      {tradeFlags.isSwap && (
        <button
          type="button"
          aria-label="Switch pay and receive tokens"
          onClick={switchTokens}
          className="mx-auto flex size-6 touch-target items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
        >
          ↕
        </button>
      )}

      {/* Receive / Index token label */}
      <div className="flex min-w-0 items-center justify-between gap-2 text-xs">
        <span className="shrink-0 text-muted-foreground">
          {tradeFlags.isSwap ? "Receive" : "Market"}
        </span>
        <span className="flex min-w-0 items-center justify-end gap-1.5 font-medium">
          <TokenIcon symbol={toTokenLabel.replace(/^T/, "")} size={16} />
          <span className="min-w-0 truncate">{toTokenLabel}/USD</span>
        </span>
      </div>
    </div>
  )
}
