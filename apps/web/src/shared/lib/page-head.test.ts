import { describe, expect, it, vi } from "vitest"
import { SITE_NAME } from "./site-identity"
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
  })
})

describe("per-route head (issue 944)", () => {
  const routes = [
    ["Trade", () => import("../../routes/trade")],
    ["Earn", () => import("../../routes/earn")],
    ["Pools", () => import("../../routes/pools")],
    ["Testnet Faucet", () => import("../../routes/faucet")],
    ["Changelog", () => import("../../routes/changelog")],
    ["Referrals", () => import("../../routes/referrals")],
  ] as const

  it.each(routes)("%s declares its own title and description", async (label, load) => {
    const { Route } = await load()
    const meta = metaOf(Route.options.head)
    expect(meta.find((m) => m.title)?.title).toBe(`${label} · ${SITE_NAME}`)
    expect(meta.find((m) => m.name === "description")?.content).toBeTruthy()
  })

  it("keeps the landing page on the root route's title and description", async () => {
    const { Route } = await import("../../routes/index")
    expect(metaOf(Route.options.head)).toEqual([])
  })
})
