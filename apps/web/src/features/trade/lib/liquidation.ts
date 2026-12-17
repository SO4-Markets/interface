export type LiquidationParams = {
  entryPrice: number
  collateralUsd: number
  sizeUsd: number
  isLong: boolean
  /** Default 50 = 0.5% */
  maintenanceMarginRateBps?: number
  fundingFeeDebtUsd?: number
  borrowingFeeDebtUsd?: number
  positionFeeDebtUsd?: number
}

/**
 * Estimate the liquidation price for a leveraged position.
 *
 * Returns the price at which the position's losses consume all collateral
 * minus the maintenance margin buffer.
 */
export function estimateLiquidationPrice(params: LiquidationParams): number {
  const {
    entryPrice,
    collateralUsd,
    sizeUsd,
    isLong,
    maintenanceMarginRateBps = 50,
    fundingFeeDebtUsd = 0,
    borrowingFeeDebtUsd = 0,
    positionFeeDebtUsd = 0,
  } = params

  if (!entryPrice || !sizeUsd) return 0

  const maintenanceMargin = (sizeUsd * maintenanceMarginRateBps) / 10_000
  const feeDebtUsd =
    Math.max(0, fundingFeeDebtUsd) +
    Math.max(0, borrowingFeeDebtUsd) +
    Math.max(0, positionFeeDebtUsd)
  const posTokens = sizeUsd / entryPrice

  return isLong
    ? entryPrice + (maintenanceMargin - collateralUsd + feeDebtUsd) / posTokens
    : entryPrice + (collateralUsd - feeDebtUsd - maintenanceMargin) / posTokens
}
