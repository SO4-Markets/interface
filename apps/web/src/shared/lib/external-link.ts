/**
 * One convention for links that leave the app.
 *
 * Every link to another origin (explorers, docs, socials, the repo) opens in a
 * new tab, and that tab is cut off from this one:
 *
 * - `noopener` stops the new page reaching back through `window.opener` and
 *   navigating the trading tab somewhere else (reverse tabnabbing).
 * - `noreferrer` keeps wallet addresses and transaction hashes that appear in
 *   our URLs out of the `Referer` header sent to third parties.
 *
 * Spread {@link externalLinkProps} onto an `<a>`; use {@link openExternalUrl}
 * instead of a bare `window.open(url, "_blank")`; use
 * {@link EXTERNAL_LINK_ATTRIBUTES} when building link markup as a string.
 * `external-link.test.ts` scans the source tree and fails on any new-tab link
 * that skips these.
 */

export const EXTERNAL_LINK_TARGET = "_blank"
export const EXTERNAL_LINK_REL = "noopener noreferrer"

/** Props for an `<a>` that points at another origin. */
export const externalLinkProps = {
  target: EXTERNAL_LINK_TARGET,
  rel: EXTERNAL_LINK_REL,
} as const

/** The same attributes for links rendered from an HTML string. */
export const EXTERNAL_LINK_ATTRIBUTES = `target="${EXTERNAL_LINK_TARGET}" rel="${EXTERNAL_LINK_REL}"`

/** `window.open` features that match {@link EXTERNAL_LINK_REL}. */
export const EXTERNAL_WINDOW_FEATURES = "noopener,noreferrer"

/** Open `url` in a new tab with no `window.opener` and no referrer. */
export function openExternalUrl(url: string): void {
  window.open(url, EXTERNAL_LINK_TARGET, EXTERNAL_WINDOW_FEATURES)
}
