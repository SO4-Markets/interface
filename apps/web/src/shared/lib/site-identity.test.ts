import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  DOCS_URL,
  FOOTER_LINKS,
  REPO_URL,
  SITE_NAME,
  SITE_URL,
  SOCIAL_URLS,
} from "./site-identity"

describe("canonical product identity (#846)", () => {
  it("uses the documented SO4 website, repository, and community channels", () => {
    expect(SITE_NAME).toBe("SO4 Market")
    expect(SITE_URL).toBe("https://so4.market")
    expect(REPO_URL).toBe("https://github.com/SO4-Markets/interface")
    expect(DOCS_URL).toBe("https://docs.so4.market")
    expect(SOCIAL_URLS).toMatchObject({
      github: REPO_URL,
      x: "https://twitter.com/so4market",
      discord: "https://discord.gg/so4market",
      telegram: "https://t.me/so4market",
    })
  })

  it("wires every landing footer link to its canonical docs page (#1124)", () => {
    expect(FOOTER_LINKS).toEqual([
      {
        label: "Referral terms",
        href: "https://docs.so4.market/resources/referral-terms",
      },
      {
        label: "Media kit",
        href: "https://docs.so4.market/resources/media-kit",
      },
      {
        label: "Terms and conditions",
        href: "https://docs.so4.market/resources/terms",
      },
    ])
    for (const { href } of FOOTER_LINKS) {
      expect(href).not.toBe("#")
      expect(href.startsWith(`${DOCS_URL}/resources/`)).toBe(true)
    }

    const socialSection = readFileSync(
      new URL("../../features/landing/components/social-section.tsx", import.meta.url),
      "utf8",
    )
    expect(socialSection).toContain("FOOTER_LINKS")
    expect(socialSection).not.toContain('href: "#"')
  })

  it("does not keep the competing domain or repository links in runtime sources", () => {
    const files = [
      "../../routes/__root.tsx",
      "../../features/landing/components/roadmap-section.tsx",
      "../../features/landing/components/social-section.tsx",
      "../../features/changelog/components/ChangelogEntry.tsx",
      "../../features/gallery/components/gallery-page.tsx",
      "../../../public/og-image.svg",
      "../../../public/manifest.json",
    ]

    for (const path of files) {
      const source = readFileSync(new URL(path, import.meta.url), "utf8")
      expect(source, path).not.toMatch(/Levee-HQ|levee\.market/)
    }
  })
})
