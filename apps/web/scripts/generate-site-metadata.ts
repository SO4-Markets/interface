import { writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import {
  PWA_CONFIG,
  SITEMAP_PATHS,
  SITE_NAME,
  SITE_URL,
  canonicalUrl,
} from "../src/shared/lib/site-identity"

const publicDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../public")

const manifest = {
  id: "/",
  short_name: PWA_CONFIG.shortName,
  name: PWA_CONFIG.manifestName,
  description: PWA_CONFIG.manifestDescription,
  icons: [
    { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    { src: "/logo192.webp", sizes: "192x192", type: "image/webp", purpose: "any" },
    { src: "/logo192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/logo512.webp", sizes: "512x512", type: "image/webp", purpose: "any" },
    { src: "/logo512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  ],
  screenshots: [
    {
      src: PWA_CONFIG.defaultOgImage,
      sizes: `${PWA_CONFIG.ogImageWidth}x${PWA_CONFIG.ogImageHeight}`,
      type: "image/png",
      form_factor: "wide",
      label: `${SITE_NAME} trading platform`,
    },
  ],
  shortcuts: [
    {
      name: "Trade",
      short_name: "Trade",
      description: "Open perpetual markets",
      url: "/trade",
      icons: [{ src: "/logo192.png", sizes: "192x192", type: "image/png" }],
    },
    {
      name: "Pools",
      short_name: "Pools",
      description: "View liquidity pools",
      url: "/pools",
      icons: [{ src: "/logo192.png", sizes: "192x192", type: "image/png" }],
    },
  ],
  start_url: "/",
  scope: "/",
  display: "standalone",
  theme_color: PWA_CONFIG.themeColor,
  background_color: PWA_CONFIG.backgroundColor,
}

const sitemapUrls = SITEMAP_PATHS.map(
  (path) => `  <url><loc>${canonicalUrl(path)}</loc></url>`,
).join("\n")

writeFileSync(
  resolve(publicDirectory, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
)
writeFileSync(
  resolve(publicDirectory, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`,
)
writeFileSync(
  resolve(publicDirectory, "robots.txt"),
  `# https://www.robotstxt.org/robotstxt.html\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
)
