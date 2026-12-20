import { createFileRoute } from "@tanstack/react-router"
import { Suspense, lazy } from "react"
import { LoadingPage } from "../shared/components/LoadingPage"
import { pageHead } from "../shared/lib/page-head"

const EarnPage = lazy(() =>
  import("../features/earn/components/earn-page").then((m) => ({
    default: m.EarnPage,
  }))
)

export const Route = createFileRoute("/earn")({
  head: () =>
    pageHead({
      title: "Earn",
      description: "Stake SO4 and buy GLV or GM to earn rewards.",
    }),
  component: () => (
    <Suspense fallback={<LoadingPage />}>
      <EarnPage />
    </Suspense>
  ),
})
