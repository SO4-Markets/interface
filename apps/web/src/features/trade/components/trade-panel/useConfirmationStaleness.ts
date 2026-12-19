import { useEffect, useRef, useState } from "react"

type StalenessInputs = {
  open: boolean
  sizeUsd: number
  entryPrice: number
  leverage: number
  triggerPrice: string
  collateralAmount: string
}

type Snapshot = {
  sizeUsd: number
  entryPrice: number
  leverage: number
  triggerPrice: string
  collateralAmount: string
}

/**
 * OB-077: Detect material input changes that invalidate the confirmation
 * preview while the dialog is open.
 */
export function useConfirmationStaleness({
  open,
  sizeUsd,
  entryPrice,
  leverage,
  triggerPrice,
  collateralAmount,
}: StalenessInputs): boolean {
  const inputSnapshotRef = useRef<Snapshot | null>(null)
  const [isStale, setIsStale] = useState(false)

  useEffect(() => {
    if (!open) {
      inputSnapshotRef.current = null
      setIsStale(false)
      return
    }

    const currentInputs = {
      sizeUsd,
      entryPrice,
      leverage,
      triggerPrice,
      collateralAmount,
    }

    if (!inputSnapshotRef.current) {
      inputSnapshotRef.current = currentInputs
      setIsStale(false)
      return
    }

    const prev = inputSnapshotRef.current
    const sizeChanged = Math.abs(currentInputs.sizeUsd - prev.sizeUsd) / Math.max(prev.sizeUsd, 1) > 0.01
    const priceChanged = Math.abs(currentInputs.entryPrice - prev.entryPrice) / Math.max(prev.entryPrice, 1) > 0.01
    const leverageChanged = currentInputs.leverage !== prev.leverage
    const triggerChanged = currentInputs.triggerPrice !== prev.triggerPrice
    const collateralChanged = currentInputs.collateralAmount !== prev.collateralAmount

    if (sizeChanged || priceChanged || leverageChanged || triggerChanged || collateralChanged) {
      setIsStale(true)
    }
  }, [open, sizeUsd, entryPrice, leverage, triggerPrice, collateralAmount])

  return isStale
}
