// Oracle price feed — Pyth Hermes (primary, on-chain), Binance REST (display/candles), GMX (last resort).
//
// Symbol conventions used in this file:
//   base symbol  — "BTC", "ETH", "XLM", "USDC"  (used by external APIs)
//   test symbol  — "TWBTC", "TETH", "TXLM", "TUSDC" (our token symbols)
//   address      — Soroban contract ID (what the UI passes for the selected market)
//
// All public functions accept any of the three forms and resolve internally.

import { ENV } from "../../../app/config/env"
import { fetchPythAttestations } from "./pyth"
import {
  BINANCE_BASE,
  BINANCE_PERIOD,
  BINANCE_SYMBOL,
  GMX_BASE,
  TRACKED_SYMBOLS,
  parseGmxPrice,
  pctStr,
  resolveBaseSymbol,
} from "./oracle-symbols"
import {
  DUMMY_24H,
  DUMMY_PRICES,
  fetchPythBenchmarkCandles,
} from "./oracle-fallbacks"
import type {
  CandleResponse,
  OhlcBar,
  PriceDelta24h,
  TokenPrice,
} from "./oracle-types"

export { BINANCE_PERIOD, BINANCE_SYMBOL, fetchPythBenchmarkCandles }
export type {
  CandleResponse,
  CandleSeriesType,
  OhlcBar,
  PriceDelta24h,
  PriceSource,
  TokenPrice,
} from "./oracle-types"

// ─── Binance display fallback ─────────────────────────────────────────────────

type BinanceBookTicker = {
  symbol: string
  bidPrice: string
  askPrice: string
}

async function fetchBinanceDisplayPrices(): Promise<Map<string, TokenPrice>> {
  const syms = JSON.stringify(Object.values(BINANCE_SYMBOL))
  const res = await fetch(
    `${BINANCE_BASE}/api/v3/ticker/bookTicker?symbols=${encodeURIComponent(syms)}`,
  )
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const tickers = (await res.json()) as Array<BinanceBookTicker>

  const liveMap = new Map<string, TokenPrice>()
  for (const t of tickers) {
    const sym = Object.entries(BINANCE_SYMBOL).find(([, v]) => v === t.symbol)?.[0]
    if (!sym) continue
    const bid = parseFloat(t.bidPrice)
    const ask = parseFloat(t.askPrice)
    liveMap.set(sym, {
      symbol: sym,
      address: sym,
      minPrice: bid,
      maxPrice: ask,
      updatedAt: Date.now(),
      source: "binance",
    })
  }
  return liveMap
}

// ─── fetchTokenPrices ────────────────────────────────────────────────────────

type GmxTicker = {
  minPrice: string
  maxPrice: string
  tokenSymbol: string
  tokenAddress: string
  updatedAt: number
}

export async function fetchTokenPrices(): Promise<Array<TokenPrice>> {
  // Primary: Pyth Hermes
  const pythMap = new Map<string, TokenPrice>()
  try {
    const attestations = await fetchPythAttestations([...TRACKED_SYMBOLS])
    for (const a of attestations) {
      pythMap.set(a.symbol, {
        symbol: a.symbol,
        address: a.symbol,
        minPrice: a.minPrice,
        maxPrice: a.maxPrice,
        updatedAt: a.publishTimeMs,
        source: "pyth",
      })
    }
  } catch {
    // Fall through
  }

  if (pythMap.size > 0) {
    let binanceMap = new Map<string, TokenPrice>()
    try {
      binanceMap = await fetchBinanceDisplayPrices()
    } catch {
      // Pyth-only is acceptable
    }
    return DUMMY_PRICES.map((d) => pythMap.get(d.symbol) ?? binanceMap.get(d.symbol) ?? d)
  }

  // Tertiary: Binance REST
  try {
    const binanceMap = await fetchBinanceDisplayPrices()
    return DUMMY_PRICES.map((d) => binanceMap.get(d.symbol) ?? d)
  } catch {
    // Fall through to GMX
  }

  // Last resort: GMX oracle
  try {
    const res = await fetch(`${GMX_BASE}/prices/tickers`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const tickers = (await res.json()) as Array<GmxTicker>

    const liveMap = new Map<string, TokenPrice>()
    for (const t of tickers) {
      liveMap.set(t.tokenSymbol, {
        symbol: t.tokenSymbol,
        address: t.tokenAddress,
        minPrice: parseGmxPrice(t.minPrice, t.tokenSymbol),
        maxPrice: parseGmxPrice(t.maxPrice, t.tokenSymbol),
        updatedAt: t.updatedAt,
        source: "gmx",
      })
    }
    return DUMMY_PRICES.map((d) => liveMap.get(d.symbol) ?? d)
  } catch {
    return DUMMY_PRICES
  }
}

export function validateAndSortCandles(bars: Array<OhlcBar>): Array<OhlcBar> {
  if (!Array.isArray(bars)) return []
  const valid: Array<OhlcBar> = []
  const seenTimes = new Set<number>()

  for (const bar of bars) {

    // Timestamp validation: finite number > 0 in Unix seconds
    let time = Number(bar.time)
    if (!Number.isFinite(time) || time <= 0) continue

    // If timestamp is accidentally in milliseconds (> 10^11), convert to seconds
    if (time > 1e11) {
      time = Math.floor(time / 1000)
    }

    const open = Number(bar.open)
    const high = Number(bar.high)
    const low = Number(bar.low)
    const close = Number(bar.close)

    // Price precision & sanity checks: positive numbers, finite, high/low bounds
    if (
      !Number.isFinite(open) || open <= 0 ||
      !Number.isFinite(high) || high <= 0 ||
      !Number.isFinite(low) || low <= 0 ||
      !Number.isFinite(close) || close <= 0
    ) {
      continue
    }

    // High must be highest, Low must be lowest
    if (high < low || high < open || high < close || low > open || low > close) {
      continue
    }

    if (seenTimes.has(time)) continue
    seenTimes.add(time)

    valid.push({ time, open, high, low, close })
  }

  // Sort chronologically ascending without interpolating gaps
  return valid.sort((a, b) => a.time - b.time)
}

// ─── fetchOracleCandles ──────────────────────────────────────────────────────

export async function fetchOracleCandles(
  symbol: string,
  period: string,
  limit = 500,
  signal?: AbortSignal,
): Promise<CandleResponse> {
  const emptyResponse = (venue: string): CandleResponse => ({
    candles: [],
    sourceType: "oracle_reference",
    venueName: venue,
    symbol,
    period,
    network: ENV.NETWORK,
  })

  if (signal?.aborted) return emptyResponse("Unknown")
  // Resolve contract address / test symbol → base symbol (BTC, ETH, XLM, USDC)
  const base = resolveBaseSymbol(symbol)

  // Try Binance first — klines are oldest-first, prices are strings, times in ms
  const binanceSym = BINANCE_SYMBOL[base]
  const binancePeriod = BINANCE_PERIOD[period]
  if (binanceSym && binancePeriod) {
    try {
      const params = new URLSearchParams({
        symbol: binanceSym,
        interval: binancePeriod,
        limit: String(Math.min(limit, 1000)),
      })
      const res = await fetch(`${BINANCE_BASE}/api/v3/klines?${params}`, { signal })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const raw = (await res.json()) as Array<Array<string | number>>
      if (signal?.aborted) return emptyResponse("Binance Reference")

      const rawBars: Array<OhlcBar> = raw.map((c) => ({
        time: Math.floor(Number(c[0]) / 1000),
        open: parseFloat(c[1] as string),
        high: parseFloat(c[2] as string),
        low: parseFloat(c[3] as string),
        close: parseFloat(c[4] as string),
        volume: Number(c[5]),
      }))

      return {
        candles: validateAndSortCandles(rawBars),
        sourceType: "oracle_reference",
        venueName: "Binance Reference",
        symbol: base,
        period,
        network: ENV.NETWORK,
      }
    } catch {
      if (signal?.aborted) return emptyResponse("Binance Reference")
      // Fall through to Pyth Benchmarks
    }
  }

  // Fallback: Pyth Benchmarks (reliable, no geo-blocking)
  try {
    const pythBars = await fetchPythBenchmarkCandles(base, period, limit, signal)
    return {
      candles: validateAndSortCandles(pythBars),
      sourceType: "oracle_reference",
      venueName: "Pyth Hermes Reference",
      symbol: base,
      period,
      network: ENV.NETWORK,
    }
  } catch {
    if (signal?.aborted) return emptyResponse("Pyth Hermes Reference")
    // Fall through to GMX
  }

  // Last resort: GMX oracle — candles are newest-first, values are plain USD numbers
  try {
    const params = new URLSearchParams({
      tokenSymbol: base,
      period: period === "1D" ? "1d" : period,
      limit: String(limit),
    })
    const res = await fetch(`${GMX_BASE}/prices/candles?${params}`, { signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = (await res.json()) as { candles: Array<Array<number>> }
    if (signal?.aborted) return emptyResponse("SO4 Oracle Reference")

    const rawBars: Array<OhlcBar> = json.candles
      .map(([time, open, high, low, close]) => ({ time, open, high, low, close }))
      .reverse()

    return {
      candles: validateAndSortCandles(rawBars),
      sourceType: "oracle_reference",
      venueName: "SO4 Oracle Reference",
      symbol: base,
      period,
      network: ENV.NETWORK,
    }
  } catch {
    if (signal?.aborted) return emptyResponse("SO4 Oracle Reference")
    throw new Error(`Chart data unavailable for ${symbol}: all candle sources failed`)
  }
}

// ─── fetch24hPriceDelta ──────────────────────────────────────────────────────

type Binance24hTicker = {
  symbol: string
  openPrice: string
  highPrice: string
  lowPrice: string
  lastPrice: string
  priceChangePercent: string
}

type GmxDayCandle = {
  tokenSymbol: string
  high: number
  low: number
  open: number
  close: number
}

export async function fetch24hPriceDelta(symbol: string): Promise<PriceDelta24h | null> {
  const base = resolveBaseSymbol(symbol)

  // Try Binance first
  const binanceSym = BINANCE_SYMBOL[base]
  if (binanceSym) {
    try {
      const res = await fetch(
        `${BINANCE_BASE}/api/v3/ticker/24hr?symbol=${binanceSym}`,
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const t = (await res.json()) as Binance24hTicker
      const deltaPercentage = parseFloat(t.priceChangePercent)
      return {
        symbol: base,
        open: parseFloat(t.openPrice),
        high: parseFloat(t.highPrice),
        low: parseFloat(t.lowPrice),
        close: parseFloat(t.lastPrice),
        deltaPercentage,
        deltaPercentageStr: pctStr(deltaPercentage),
      }
    } catch {
      // Fall through to GMX
    }
  }

  // Fallback: GMX oracle
  try {
    const res = await fetch(`${GMX_BASE}/prices/24h`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const all = (await res.json()) as Array<GmxDayCandle>
    const c = all.find((x) => x.tokenSymbol === base)
    if (!c) return DUMMY_24H[base] ?? null
    const deltaPercentage = c.open > 0 ? ((c.close - c.open) / c.open) * 100 : 0
    return {
      symbol: base,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      deltaPercentage,
      deltaPercentageStr: pctStr(deltaPercentage),
    }
  } catch {
    return DUMMY_24H[base] ?? null
  }
}
