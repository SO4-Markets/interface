import { ENV } from "../../../app/config/env"
import { CONTRACTS } from "@/app/config/contracts"
import { formatPct } from "@/shared/lib/format"

export const BINANCE_BASE = "https://api.binance.com"
export const GMX_BASE = ENV.ORACLE_URL

export const BINANCE_SYMBOL: Record<string, string> = {
  BTC: "BTCUSDT",
  ETH: "ETHUSDT",
  XLM: "XLMUSDT",
  USDC: "USDCUSDT",
}

export const BINANCE_PERIOD: Record<string, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1h": "1h",
  "4h": "4h",
  "1D": "1d",
}

export const TRACKED_SYMBOLS = ["BTC", "ETH", "XLM", "USDC"] as const

// Maps our test token symbols to base symbols used by external price APIs
const TEST_TO_BASE: Record<string, string> = {
  TWBTC: "BTC", TETH: "ETH", TXLM: "XLM", TUSDC: "USDC",
}

// GMX v2 price decimals: rawPrice = usdPrice × 10^(30 − tokenDecimals)
const TOKEN_DECIMALS: Record<string, number> = {
  BTC: 8, ETH: 18, XLM: 7, USDC: 6, USDT: 6,
}

// Resolves any of: contract address, test symbol (TWBTC), or base symbol (BTC)
// → always returns the base symbol (BTC, ETH, XLM, USDC)
export function resolveBaseSymbol(symbolOrAddress: string): string {
  // Already a base symbol
  if (BINANCE_SYMBOL[symbolOrAddress]) return symbolOrAddress
  // Test token symbol (TWBTC → BTC)
  if (TEST_TO_BASE[symbolOrAddress]) return TEST_TO_BASE[symbolOrAddress]
  // Contract address — map via CONTRACTS token addresses
  const addrMap: Record<string, string> = {
    [CONTRACTS.tokens.twbtc]: "BTC",
    [CONTRACTS.tokens.teth]:  "ETH",
    [CONTRACTS.tokens.txlm]:  "XLM",
    [CONTRACTS.tokens.tusdc]: "USDC",
  }
  return addrMap[symbolOrAddress] ?? symbolOrAddress
}

export function parseGmxPrice(raw: string, symbol: string): number {
  const scaleDec = 30 - (TOKEN_DECIMALS[symbol] ?? 18)
  if (scaleDec <= 0) return parseFloat(raw)
  const padded = raw.padStart(scaleDec + 1, "0")
  return parseFloat(`${padded.slice(0, -scaleDec)}.${padded.slice(-scaleDec)}`)
}

export function pctStr(pct: number): string {
  return formatPct(pct)
}
