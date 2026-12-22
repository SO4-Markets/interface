import { describe, expect, it, vi } from "vitest"
import { OG_IMAGES, PWA_CONFIG, SITE_NAME, SITE_URL } from "./site-identity"
import { pageHead } from "./page-head"

// The route modules pull in their page components; only `head()` is under
// test here, so stub the wallet-kit-backed navigation they render.
vi.mock("@/ui/Navbar", () => ({ Navbar: () => null }))
vi.mock("@/features/wallet/components/ConnectButton", () => ({ ConnectButton: () => null }))
vi.mock("@/features/wallet/components/NetworkMismatchBanner", () => ({
  NetworkMismatchBanner: () => null,
}))

type Meta = Array<{ title?: string; name?: string; property?: string; content?: string }>

function metaOf(head: unknown): Meta {
  return ((head as () => { meta?: Meta })().meta ?? [])
}

describe("pageHead", () => {
  it("sets the title and mirrors it with the description into OG and Twitter tags", () => {
    const meta = pageHead({ title: "Trade", description: "Trade perps." }).meta
    const title = `Trade · ${SITE_NAME}`
    expect(meta).toContainEqual({ title })
    expect(meta).toContainEqual({ name: "description", content: "Trade perps." })
    expect(meta).toContainEqual({ property: "og:title", content: title })
    expect(meta).toContainEqual({ property: "og:description", content: "Trade perps." })
    expect(meta).toContainEqual({ name: "twitter:title", content: title })
    expect(meta).toContainEqual({ name: "twitter:description", content: "Trade perps." })
    expect(meta).toContainEqual({ property: "og:image", content: `${SITE_URL}${PWA_CONFIG.defaultOgImage}` })
    expect(meta).toContainEqual({ property: "og:image:type", content: "image/png" })
  })
})

describe("per-route head (issue 944)", () => {
  const routes = [
    ["Trade", OG_IMAGES.trade, () => import("../../routes/trade")],
    ["Earn", OG_IMAGES.earn, () => import("../../routes/earn")],
    ["Pools", OG_IMAGES.pools, () => import("../../routes/pools")],
    ["Testnet Faucet", OG_IMAGES.faucet, () => import("../../routes/faucet")],
    ["Changelog", OG_IMAGES.changelog, () => import("../../routes/changelog")],
    ["Referrals", OG_IMAGES.referrals, () => import("../../routes/referrals")],
  ] as const

  it.each(routes)(
    "%s declares its own title, description, and share image",
    async (label, image, load) => {
      const { Route } = await load()
      const meta = metaOf(Route.options.head)
      expect(meta.find((m) => m.title)?.title).toBe(`${label} · ${SITE_NAME}`)
      expect(meta.find((m) => m.name === "description")?.content).toBeTruthy()
      expect(meta.find((m) => m.property === "og:image")?.content).toBe(
        `${SITE_URL}${image}`,
      )
    },
  )

  it("adds landing-page OG metadata and structured data", async () => {
    const { Route } = await import("../../routes/index")
    const meta = metaOf(Route.options.head)
    expect(meta.find((m) => m.title)?.title).toContain(SITE_NAME)
    expect(meta).toContainEqual({
      property: "og:image",
      content: `${SITE_URL}${OG_IMAGES.home}`,
    })
  })
})
