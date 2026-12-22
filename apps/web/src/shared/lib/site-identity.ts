// Canonical destinations for web metadata, product links, and community links.
// Product name/domain pending confirmation in SO4-Markets/interface issue 846.
export const SITE_NAME = "SO4 Market"
export const SITE_URL = "https://so4.market"
export const REPO_URL = "https://github.com/SO4-Markets/interface"
export const DOCS_URL = "https://docs.so4.market"
export const SOCIAL_URLS = {
  x: "https://twitter.com/so4market",
  discord: "https://discord.gg/so4market",
  telegram: "https://t.me/so4market",
  github: REPO_URL,
} as const

// Landing footer destinations (issue 1124). Each label resolves to a real
// docs page under DOCS_URL — never a "#" placeholder.
export const FOOTER_LINKS = [
  { label: "Referral terms", href: `${DOCS_URL}/resources/referral-terms` },
  { label: "Media kit", href: `${DOCS_URL}/resources/media-kit` },
  { label: "Terms and conditions", href: `${DOCS_URL}/resources/terms` },
] as const

// Shared by page metadata, structured data (issue 954) and share cards (issue 955), so
// every surface that names the product reads the same values.
export const ORGANIZATION_NAME = "SO4 Markets"
export const SITE_TAGLINE = "On-chain perpetuals"
export const SITE_DESCRIPTION =
  "A unified-liquidity perp DEX. Deep books, sub-second matching, and self-custodied risk — built for traders who care where their fills come from."
export const SITE_LOGO_URL = `${SITE_URL}/logo512.png`
export const TWITTER_HANDLE = "@so4market"
export const OG_IMAGES = {
  home: "/og-image.png",
  trade: "/og-trade.png",
  pools: "/og-pools.png",
  earn: "/og-earn.png",
  changelog: "/og-changelog.png",
  referrals: "/og-referrals.png",
  faucet: "/og-faucet.png",
} as const

export const SITEMAP_PATHS = [
  "/",
  "/trade",
  "/pools",
  "/earn",
  "/changelog",
  "/referrals",
  "/faucet",
] as const

/**
 * Browser-install metadata is kept with the rest of the site's identity so
 * every document surface uses the same product values.
 */
export const PWA_CONFIG = {
  shortName: "SO4",
  manifestName: `${SITE_NAME} — ${SITE_TAGLINE}`,
  manifestDescription: SITE_DESCRIPTION,
  appleMobileWebAppTitle: SITE_NAME,
  appleStatusBarStyle: "black-translucent",
  splashImage: "/logo512.png",
  themeColor: "#111126", // ds-allow: browser chrome and manifest colors must be literal values.
  backgroundColor: "#111126", // ds-allow: the install manifest requires a literal background color.
  defaultOgImage: OG_IMAGES.home,
  ogImageWidth: "1200",
  ogImageHeight: "630",
} as const

/** Return the canonical origin URL for a route pathname, without a query. */
export function canonicalUrl(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/"
  return path === "/"
    ? SITE_URL
    : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

/** Route-aware canonical and share metadata for TanStack Router head hooks. */
export function canonicalHead(pathname: string) {
  const url = canonicalUrl(pathname)
  return {
    meta: [{ property: "og:url", content: url }],
    links: [{ rel: "canonical", href: url }],
  }
}
