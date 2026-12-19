export type PriceSource = "pyth" | "binance" | "gmx" | "fallback"

export type TokenPrice = {
  symbol: string
  address: string
  minPrice: number
  maxPrice: number
  updatedAt: number   // ms
  source: PriceSource
}

export type OhlcBar = {
  time: number    // Unix timestamp (seconds)
  open: number
  high: number
  low: number
  close: number
  volume?: number
}

export type PriceDelta24h = {
  symbol: string
  open: number
  high: number
  low: number
  close: number
  deltaPercentage: number
  deltaPercentageStr: string
}

export type CandleSeriesType = "execution" | "oracle_reference"

export type CandleResponse = {
  candles: Array<OhlcBar>
  sourceType: CandleSeriesType
  venueName: string
  symbol: string
  period: string
  network: string
}
