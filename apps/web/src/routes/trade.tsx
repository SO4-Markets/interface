import { createFileRoute } from "@tanstack/react-router"
import { Suspense, lazy } from "react"
import { LoadingPage } from "../shared/components/LoadingPage"
import { pageHead } from "../shared/lib/page-head"
import { OG_IMAGES } from "../shared/lib/site-identity"
import { optionalSearchString } from "../shared/lib/table-sort"

// Lazy load the heavy trade page to reduce initial bundle
const TradePage = lazy(() =>
  import("../features/trade/components/TradePage").then((m) => ({
    default: m.TradePage,
  }))
)

/** Shareable deeplink params, e.g. /trade?market=BTC&type=long */
export type TradeSearch = {
  market?: string
  type?: "long" | "short"
  panel?: "positions" | "orders" | "history" | "trades" | "claims"
  ref?: string
  /** Positions table order, e.g. `size.desc` (issue 966). */
  positionsSort?: string
  fillMarket?: string
  fillSide?: "long" | "short"
  fillRange?: "24h" | "7d" | "30d"
  orderMarket?: string
  orderStage?: string
  orderRange?: "24h" | "7d" | "30d"
}

export const Route = createFileRoute("/trade")({
  head: () =>
    pageHead({
      title: "Trade",
      description: "Trade on-chain perpetuals with long and short positions on SO4 Market.",
      path: "/trade",
      image: OG_IMAGES.trade,
    }),
  component: () => (
    <Suspense fallback={<LoadingPage />}>
      <TradePage />
    </Suspense>
  ),
  validateSearch: (search: Record<string, unknown>): TradeSearch => ({
    market: typeof search.market === "string" ? search.market : undefined,
    type: search.type === "long" || search.type === "short" ? search.type : undefined,
    panel:
      search.panel === "positions" ||
      search.panel === "orders" ||
      search.panel === "history" ||
      search.panel === "trades" ||
      search.panel === "claims"
        ? search.panel
        : undefined,
    ref: typeof search.ref === "string" ? search.ref : undefined,
    positionsSort: optionalSearchString(search.positionsSort),
    fillMarket: optionalSearchString(search.fillMarket),
    fillSide: search.fillSide === "long" || search.fillSide === "short" ? search.fillSide : undefined,
    fillRange: search.fillRange === "24h" || search.fillRange === "7d" || search.fillRange === "30d" ? search.fillRange : undefined,
    orderMarket: optionalSearchString(search.orderMarket),
    orderStage: optionalSearchString(search.orderStage),
    orderRange: search.orderRange === "24h" || search.orderRange === "7d" || search.orderRange === "30d" ? search.orderRange : undefined,
  }),
})
