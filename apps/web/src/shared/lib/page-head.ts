import { SITE_NAME } from "./site-identity"

/**
 * Per-route document metadata. Child `meta` entries override the root route's
 * entries with the same `name`/`property`, so each page gets its own title and
 * description in the tab, search results and share cards.
 */
export function pageHead({ title, description }: { title: string; description: string }) {
  const fullTitle = `${title} · ${SITE_NAME}`
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
    ],
  }
}
