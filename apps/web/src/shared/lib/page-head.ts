import { PWA_CONFIG, SITE_NAME, SITE_URL } from "./site-identity"

export type PageHeadOptions = {
  title: string
  description: string
  path?: string
  image?: string
}

/**
 * Per-route document metadata. Child `meta` entries override the root route's
 * entries with the same `name`/`property`, so each page gets its own title and
 * description in the tab, search results and share cards.
 */
export function pageHead({
  title,
  description,
  path,
  image = PWA_CONFIG.defaultOgImage,
}: PageHeadOptions) {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} · ${SITE_NAME}`
  const url = path ? `${SITE_URL}${path}` : undefined
  const imageUrl = `${SITE_URL}${image}`

  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      ...(url ? [{ property: "og:url", content: url }] : []),
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:image", content: imageUrl },
      { property: "og:image:width", content: PWA_CONFIG.ogImageWidth },
      { property: "og:image:height", content: PWA_CONFIG.ogImageHeight },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:alt", content: `${fullTitle} · social preview` },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: imageUrl },
      { name: "twitter:image:alt", content: `${fullTitle} · social preview` },
    ],
    ...(url ? { links: [{ rel: "canonical", href: url }] } : {}),
  }
}
