import { createFileRoute } from "@tanstack/react-router"

import "../styles/landing.css"

import { HeaderMenu } from "../features/landing/components/header-menu"
import { HeroSection } from "../features/landing/components/hero-section"
import { OrderbookPreview } from "../features/landing/components/orderbook-preview"
import { LaunchSection } from "../features/landing/components/launch-section"
import { LiquiditySection } from "../features/landing/components/liquidity-section"
import { SponsorsSection } from "../features/landing/components/sponsors-section"
import { ProgramCards } from "../features/landing/components/program-cards"
import { FaqSection } from "../features/landing/components/faq-section"
import { RoadmapSection } from "../features/landing/components/roadmap-section"
import { SocialSection } from "../features/landing/components/social-section"
import {
  jsonLdScript,
  organizationJsonLd,
  webApplicationJsonLd,
} from "../shared/lib/structured-data"
import { pageHead } from "../shared/lib/page-head"
import { OG_IMAGES } from "../shared/lib/site-identity"

// The landing page describes who builds the product and what it is, so the
// Organization and WebApplication schemas live here rather than on every
// route (issue 954).
export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead({
      title: "SO4 Market",
      description:
        "A unified-liquidity perp DEX. Deep books, sub-second matching, and self-custodied risk.",
      path: "/",
      image: OG_IMAGES.home,
    }),
    scripts: [jsonLdScript(organizationJsonLd()), jsonLdScript(webApplicationJsonLd())],
  }),
  component: LandingPage,
})

function LandingPage() {
  return (
    // GMX's landing is dark-only — force the `.dark` token scope on this
    // subtree regardless of the user's theme setting (docs/gf_3/001_theme_update.md §7),
    // without touching <html> so /trade, /pools, etc. keep honoring it.
    <div className="dark min-h-svh bg-background font-sans text-foreground antialiased">
      <HeaderMenu />
      {/* Lighthouse flagged "Document does not have a main landmark" — every
          section below is the page's actual content, HeaderMenu is the only
          non-main landmark. */}
      <main id="main-content" tabIndex={-1} className="scroll-mt-16">
        <HeroSection />
        <OrderbookPreview />
        <LaunchSection />
        <LiquiditySection />
        <SponsorsSection />
        <ProgramCards />
        <FaqSection />
        <RoadmapSection />
        <SocialSection />
      </main>
    </div>
  )
}
