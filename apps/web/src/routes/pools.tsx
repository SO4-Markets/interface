import { createFileRoute } from "@tanstack/react-router"
import { Suspense, lazy } from "react"
import { LoadingPage } from "../shared/components/LoadingPage"
import { pageHead } from "../shared/lib/page-head"
import { OG_IMAGES } from "../shared/lib/site-identity"
import { optionalSearchString } from "../shared/lib/table-sort"

const PoolsPage = lazy(() =>
  import("../features/pools/components/pools-page").then((m) => ({
    default: m.PoolsPage,
  }))
)

/** `sort` persists the GM pools table order, e.g. /pools?sort=tvl.desc (issue 966). */
export type PoolsSearch = {
  sort?: string
}

export const Route = createFileRoute("/pools")({
  head: () =>
    pageHead({
      title: "Pools",
      description: "Provide liquidity to SO4 GM markets and track pool performance.",
      path: "/pools",
      image: OG_IMAGES.pools,
    }),
  component: () => (
    <Suspense fallback={<LoadingPage />}>
      <PoolsPage />
    </Suspense>
  ),
  validateSearch: (search: Record<string, unknown>): PoolsSearch => ({
    sort: optionalSearchString(search.sort),
  }),
})
