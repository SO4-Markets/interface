import { createFileRoute } from "@tanstack/react-router"
import { FaucetPage } from "../features/faucet/components/faucet-page"
import { pageHead } from "../shared/lib/page-head"
import { OG_IMAGES } from "../shared/lib/site-identity"

export const Route = createFileRoute("/faucet")({
  head: () =>
    pageHead({
      title: "Testnet Faucet",
      description: "Claim test tokens to try trading on SO4. Tokens have no real value.",
      path: "/faucet",
      image: OG_IMAGES.faucet,
    }),
  component: FaucetPage,
})
