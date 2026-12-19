import { useEffect, useState } from "react"
import {
  buildBatchOrderTransaction,
  buildCreateOrderTransaction,
  parseSorobanError,
} from "@/lib/contracts"
import { estimateFee } from "@/lib/soroban/simulate"
import {
  toCreateOrderParams,
  toDecreaseOrderParams,
} from "../../lib/order-encoding"
import type { DecreaseOrderParams, IncreaseOrderParams } from "../../lib/stellar"

type NetworkFeeEstimateParams = {
  open: boolean
  account: string | null
  isSwap: boolean
  marketAddress: string
  collateralAddress: string | undefined
  fromAmount: string
  sizeUsd: number
  isLong: boolean
  isMarket: boolean
  triggerPrice: string
  effectiveLeverage: number
  estimatedEntryPrice: number | null
  acceptablePrice: number | null
  entryPrice: number
  sidecarCreateOrders: Array<DecreaseOrderParams>
}

export function useNetworkFeeEstimate({
  open,
  account,
  isSwap,
  marketAddress,
  collateralAddress,
  fromAmount,
  sizeUsd,
  isLong,
  isMarket,
  triggerPrice,
  effectiveLeverage,
  estimatedEntryPrice,
  acceptablePrice,
  entryPrice,
  sidecarCreateOrders,
}: NetworkFeeEstimateParams) {
  const [networkFee, setNetworkFee] = useState<string | null>(null)
  const [estimateError, setEstimateError] = useState<string | null>(null)
  const [estimatingFee, setEstimatingFee] = useState(false)

  useEffect(() => {
    if (!open || !account || isSwap) return

    const run = async () => {
      setEstimatingFee(true)
      setEstimateError(null)
      try {
        const parentOrder: IncreaseOrderParams = {
          account,
          marketAddress,
          collateralToken: collateralAddress!,
          collateralAmount: Number(fromAmount),
          sizeDeltaUsd: sizeUsd,
          isLong,
          acceptablePrice: acceptablePrice ?? entryPrice,
          triggerPrice: isMarket
            ? undefined
            : Number(triggerPrice) || estimatedEntryPrice || acceptablePrice || entryPrice,
          orderType: isMarket ? "MarketIncrease" : "LimitIncrease",
          leverage: effectiveLeverage,
        }

        const tx = sidecarCreateOrders.length
          ? await buildBatchOrderTransaction(account, [
              {
                actionType: "createOrder",
                orderParams: toCreateOrderParams(parentOrder),
                cancelKey: null,
              },
              ...sidecarCreateOrders.map((order) => ({
                actionType: "createOrder" as const,
                orderParams: toDecreaseOrderParams(order),
                cancelKey: null,
              })),
            ])
          : await buildCreateOrderTransaction(
              toCreateOrderParams(parentOrder)
            )

        const fee = await estimateFee(tx)
        setNetworkFee(fee.total)
      } catch (error) {
        setEstimateError(parseSorobanError(error))
      } finally {
        setEstimatingFee(false)
      }
    }

    void run()
  }, [
    open,
    account,
    isSwap,
    marketAddress,
    collateralAddress,
    fromAmount,
    sizeUsd,
    isLong,
    isMarket,
    triggerPrice,
    effectiveLeverage,
    estimatedEntryPrice,
    acceptablePrice,
    entryPrice,
    sidecarCreateOrders,
  ])

  return { networkFee, estimateError, estimatingFee }
}
