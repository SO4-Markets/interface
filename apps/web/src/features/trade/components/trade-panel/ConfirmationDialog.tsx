import { useMemo, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { useQuery } from "@tanstack/react-query"
import { createSwapOrder, sendBatchOrderTxn } from "../../lib/stellar"
import { formatUsd } from "../../lib/trade-math"
import { useTradeFees } from "../../hooks/useTradeFees"
import { getEstimatedEntryPrice, getPriceImpactPct } from "../../lib/pricing"
import { fetchFeeConfig } from "../../lib/data-store"
import { activeQueryNetwork, queryKeys } from "../../lib/query-keys"
import { clampLeverage } from "../../lib/risk"
import { getProtectionPrice } from "../../lib/fee-preview"
import { formatPrecisePct, formatPreciseUsd, formatPreciseXlm } from "../../lib/fee-breakdown"
import { useMarketRiskParams } from "../../hooks/useMarketRiskParams"
import { validateExecutionRequest } from "../../lib/execution-support"
import { PositionChangeSummary } from "./PositionChangeSummary"
import type { Position } from "../../hooks/usePositions"
import type { DecreaseOrderParams, IncreaseOrderParams } from "../../lib/stellar"
import { useConfirmationStaleness } from "./useConfirmationStaleness"
import { useNetworkFeeEstimate } from "./useNetworkFeeEstimate"
import { ConfirmationRow } from "./ConfirmationRow"
import type { useTradeState } from "../../hooks/useTradeState"
import { ENV } from "@/app/config/env"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import { formatAddress } from "@/shared/lib/format"

type Props = {
  existingPosition?: Position | null
  open: boolean
  onClose: () => void
  onConfirmed?: (hash: string) => void
  tradeState: ReturnType<typeof useTradeState>
  sizeUsd: number
  entryPrice: number
  liquidationPrice: number | null
  totalFeesUsd: number | null
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirmed,
  existingPosition,
  tradeState,
  sizeUsd,
  entryPrice,
  liquidationPrice,
}: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const account = useWalletStore((state: { address: string | null }) => state.address)

  const {
    tradeFlags,
    toTokenAddress,
    collateralAddress,
    leverage,
    fromAmount,
    triggerPrice,
    sidecarOrders,
    clearSidecarOrders,
  } = tradeState
  const marketRisk = useMarketRiskParams(tradeState.marketAddress)
  const effectiveLeverage = marketRisk.params
    ? clampLeverage(leverage, marketRisk.params.maxLeverage)
    : 0

  const fees = useTradeFees({
    sizeUsd,
    marketAddress: tradeState.marketAddress,
    isIncrease: true,
    tradeType: tradeState.tradeType,
    referencePrice: entryPrice,
  })
  const priceImpactPct = getPriceImpactPct(sizeUsd, fees.priceImpactUsd)
  const estimatedEntryPrice = getEstimatedEntryPrice(
    entryPrice,
    priceImpactPct,
    tradeFlags.isLong
  )
  const acceptablePrice = getProtectionPrice({
    referencePrice: entryPrice,
    isLong: tradeFlags.isLong,
    slippagePct: tradeState.advanced.slippagePct,
  })

  const { data: feeConfig } = useQuery({
    queryKey: queryKeys.trade.feeConfig(
      activeQueryNetwork(),
      tradeState.marketAddress
    ),
    queryFn: () => fetchFeeConfig(tradeState.marketAddress),
    staleTime: 120_000,
    enabled: !!tradeState.marketAddress && open,
  })

  const maxPositionError =
    !tradeFlags.isSwap && feeConfig?.source === "verified" && sizeUsd > feeConfig.maxPositionSizeUsd
      ? `Maximum position size for ${tradeState.toTokenAddress}/USD is $${feeConfig.maxPositionSizeUsd.toLocaleString()}.`
      : null
  const executionValidation = validateExecutionRequest({ attachedOrders: sidecarOrders })

  const isStale = useConfirmationStaleness({
    open,
    sizeUsd,
    entryPrice,
    leverage,
    triggerPrice,
    collateralAmount: fromAmount,
  })

  const sidecarCreateOrders = useMemo((): Array<DecreaseOrderParams> => {
    if (!account || sidecarOrders.length === 0) return []
    return sidecarOrders.map((order, index) => ({
      account,
      positionKey: `sidecar-${index}`,
      marketAddress: tradeState.marketAddress,
      collateralToken: collateralAddress!,
      collateralDeltaAmount: Number(fromAmount || "0") * (order.sizePct / 100),
      sizeDeltaUsd: sizeUsd * (order.sizePct / 100),
      isLong: tradeFlags.isLong,
      acceptablePrice: acceptablePrice ?? entryPrice,
      triggerPrice: Number(order.triggerPrice),
      orderType: order.type === "takeProfit" ? "LimitDecrease" : "StopLoss",
      receiveToken: collateralAddress!,
    }))
  }, [
    account,
    sidecarOrders,
    tradeState.marketAddress,
    collateralAddress,
    fromAmount,
    sizeUsd,
    tradeFlags.isLong,
    estimatedEntryPrice,
    acceptablePrice,
    entryPrice,
  ])

  const { networkFee, estimateError, estimatingFee } = useNetworkFeeEstimate({
    open,
    account,
    isSwap: tradeFlags.isSwap,
    marketAddress: tradeState.marketAddress,
    collateralAddress,
    fromAmount,
    sizeUsd,
    isLong: tradeFlags.isLong,
    isMarket: tradeFlags.isMarket,
    triggerPrice,
    effectiveLeverage,
    estimatedEntryPrice,
    acceptablePrice,
    entryPrice,
    sidecarCreateOrders,
  })

  async function handleConfirm() {
    // OB-077: Prevent rapid double-clicks from creating duplicate orders
    if (isSubmitting) return

    setIsSubmitting(true)
    try {
      if (!executionValidation.valid) {
        throw new Error(executionValidation.reason)
      }
      if (tradeFlags.isSwap) {
        await createSwapOrder({
          account: account ?? "GDUMMY...STELLAR",
          fromToken: tradeState.fromTokenAddress,
          toToken: toTokenAddress,
          amountIn: Number(fromAmount),
          minAmountOut: 0,
          swapPath: [],
        })
      } else {
        if (!account) {
          throw new Error("Connect your wallet before placing an order.")
        }
        if (marketRisk.state !== "available" || effectiveLeverage <= 0) {
          throw new Error("Market risk parameters are unavailable or stale.")
        }

        // Referral codes are applied only through ApplyReferralCodePrompt, where
        // the trader sees and confirms the code. Never bind a code captured from
        // a ?ref= link inside the order flow: a link would otherwise silently
        // attach the trader to whoever crafted it.

        const parentOrder: IncreaseOrderParams = {
          account,
          marketAddress: tradeState.marketAddress,
          collateralToken: collateralAddress!,
          collateralAmount: Number(fromAmount),
          sizeDeltaUsd: sizeUsd,
          isLong: tradeFlags.isLong,
          acceptablePrice: acceptablePrice ?? entryPrice,
          triggerPrice: tradeFlags.isMarket
            ? undefined
            : Number(triggerPrice) || estimatedEntryPrice || acceptablePrice || entryPrice,
          orderType: tradeFlags.isMarket ? "MarketIncrease" : "LimitIncrease",
          leverage: effectiveLeverage,
        }

        const confirmedHash = await sendBatchOrderTxn(account, {
          createOrders: [parentOrder, ...sidecarCreateOrders],
        })

        // sendBatchOrderTxn waits for ledger confirmation before resolving.
        onConfirmed?.(confirmedHash)
        clearSidecarOrders()
      }
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  const typeLabel = tradeFlags.isSwap
    ? "Swap"
    : tradeFlags.isLong
      ? "Long"
      : "Short"

  return (
    <Dialog open={open} onOpenChange={(v: boolean) => !v && onClose()}>
      <DialogContent className="max-h-[calc(100vh-2rem)] w-[min(calc(100vw-2rem),28rem)] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain overflow-x-hidden sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="max-w-full pe-8 [overflow-wrap:anywhere]">
            Confirm {typeLabel} {!tradeFlags.isSwap && formatAddress(toTokenAddress)}
          </DialogTitle>
          {/* OB-077: Display network for clarity */}
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Network: {ENV.NETWORK}
          </p>
        </DialogHeader>

        {/* OB-077: Staleness warning */}
        {isStale && (
          <div role="alert" className="rounded-md border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-600">
            <p className="font-medium">Inputs changed — review required</p>
            <p className="mt-1 text-amber-600/80">
              Price, size, or execution parameters have changed since this dialog opened.
              Please review the updated values before confirming.
            </p>
          </div>
        )}

        <div className="min-w-0 space-y-1.5 text-sm">
          {!tradeFlags.isSwap && (
            <>
              {existingPosition === undefined ? <p role="status">Position comparison unavailable.</p> :
                <PositionChangeSummary existing={existingPosition} size={sizeUsd}
                  collateral={effectiveLeverage > 0 ? sizeUsd / effectiveLeverage : 0}
                  fill={tradeFlags.isMarket ? estimatedEntryPrice : Number(triggerPrice)}
                  mark={entryPrice} long={tradeFlags.isLong}
                  maintenance={marketRisk.params?.maintenanceMarginRateBps ?? null} />}
              <ConfirmationRow label="Size" value={formatUsd(sizeUsd)} />
              {maxPositionError && (
                <p className="break-words text-xs text-red-500">{maxPositionError}</p>
              )}
              <ConfirmationRow label="Leverage" value={`${effectiveLeverage}x`} />
              <ConfirmationRow
                label="Entry price"
                value={
                  estimatedEntryPrice !== null && estimatedEntryPrice > 0 ? formatUsd(estimatedEntryPrice) : "Unavailable"
                }
              />
              {!tradeFlags.isMarket && (
                <ConfirmationRow label="Limit trigger" value="Not guaranteed to fill" />
              )}
              <ConfirmationRow
                label="Price impact"
                value={priceImpactPct !== null ? formatPrecisePct(priceImpactPct) : "Unavailable"}
                highlight={priceImpactPct !== null && Math.abs(priceImpactPct) > 0.5}
              />
              <ConfirmationRow
                label="Liquidation estimate"
                value={liquidationPrice !== null && liquidationPrice > 0 ? formatUsd(liquidationPrice) : "Unavailable"}
              />
              <ConfirmationRow
                label="Network fee"
                value={
                  estimatingFee
                      ? "Estimating..."
                      : networkFee
                        ? `~${networkFee} XLM`
                        : "Unavailable"
                }
              />
              <ConfirmationRow
                label="Execution fee estimate"
                value={typeof fees.executionFeeXlm === "number" ? formatPreciseXlm(fees.executionFeeXlm) : "Unavailable"}
              />
              {estimateError && (
                <p className="max-h-24 max-w-full overflow-y-auto overscroll-contain overflow-x-hidden rounded-md border border-amber-500/20 bg-amber-500/5 p-2 text-xs text-amber-500 [overflow-wrap:anywhere]">
                  Fee estimation warning: {estimateError}
                </p>
              )}
              {sidecarOrders.length > 0 && (
                <div className="min-w-0 rounded-sm border border-border p-2">
                  <p className="mb-1 text-xs font-medium">
                    TP/SL sidecar orders
                  </p>
                  {sidecarOrders.map((order, i) => (
                    <p
                      key={`${order.type}-${i}`}
                      className="break-words text-xs text-muted-foreground"
                    >
                      {order.type === "takeProfit" ? "TP" : "SL"} at{" "}
                      {order.triggerPrice} ({order.sizePct}%)
                    </p>
                  ))}
                  {!executionValidation.valid && (
                    <p role="alert" className="mt-2 text-xs text-amber-500">
                      {executionValidation.reason}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          <ConfirmationRow
            label="Collateral"
            value={`${fromAmount || "0"} ${formatAddress(collateralAddress!)}`}
          />
          <div className="border-t border-border pt-1.5">
            <ConfirmationRow label="Total fees" value={fees.totalFeesUsd !== null ? formatPreciseUsd(fees.totalFeesUsd) : "Unavailable"} bold />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={
              isSubmitting ||
              sizeUsd <= 0 ||
              !!maxPositionError ||
              !executionValidation.valid
            }
            className={
              tradeFlags.isLong
                ? "bg-green-600 hover:bg-green-700"
                : tradeFlags.isShort
                  ? "bg-red-600 hover:bg-red-700"
                  : ""
            }
          >
            <span className="grid place-items-center">
              <span
                aria-hidden={isSubmitting}
                className={cn(
                  "col-start-1 row-start-1 transition-opacity duration-base ease-out motion-reduce:transition-none",
                  isSubmitting ? "opacity-0" : "opacity-100"
                )}
              >
                {`Confirm ${typeLabel}`}
              </span>
              <span
                aria-hidden={!isSubmitting}
                className={cn(
                  "col-start-1 row-start-1 flex items-center gap-2 transition-opacity duration-base ease-out motion-reduce:transition-none",
                  isSubmitting ? "opacity-100" : "opacity-0"
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-3.5 motion-safe:animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                Submitting...
              </span>
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

