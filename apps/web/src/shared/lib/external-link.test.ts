import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  EXTERNAL_LINK_ATTRIBUTES,
  EXTERNAL_LINK_REL,
  externalLinkProps,
  openExternalUrl,
} from "./external-link"

// The test environment swaps in its own URL class, so resolve paths from the
// pathname rather than through node:url helpers that insist on a native URL.
const fromHere = (relativePath: string) =>
  decodeURIComponent(new URL(relativePath, import.meta.url).pathname)

const WEB_SRC = fromHere("../../")
const UI_SRC = fromHere("../../../../../packages/ui/src/")
const REPO_ROOT = fromHere("../../../../../")

function sourceFiles(dir: string): Array<string> {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    if (!/\.(ts|tsx)$/.test(name)) return []
    if (/\.(test|spec)\.(ts|tsx)$/.test(name) || name.endsWith(".gen.ts")) return []
    return [path]
  })
}

const FILES = [...sourceFiles(WEB_SRC), ...sourceFiles(UI_SRC)]
  .filter((path) => !path.endsWith(join("shared", "lib", "external-link.ts")))
  .map((path) => ({ path: relative(REPO_ROOT, path), source: readFileSync(path, "utf8") }))

/**
 * The opening `<a …>` tag that contains `index`. JSX attributes can hold
 * arrow functions, so a `>` that belongs to `=>` does not close the tag.
 */
function enclosingAnchorTag(source: string, index: number): string {
  const start = source.lastIndexOf("<a", index)
  let end = index
  while (end < source.length) {
    end = source.indexOf(">", end)
    if (end === -1) return source.slice(start)
    if (source[end - 1] !== "=") break
    end += 1
  }
  return source.slice(start, end + 1)
}

function lineOf(source: string, index: number): number {
  return source.slice(0, index).split("\n").length
}

const SAFE_ANCHOR = /\{\.\.\.externalLinkProps\}|rel="noopener noreferrer"|\$\{EXTERNAL_LINK_ATTRIBUTES\}/

describe("external link helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("open a new tab with no opener and no referrer", () => {
    expect(externalLinkProps).toEqual({ target: "_blank", rel: "noopener noreferrer" })
    expect(EXTERNAL_LINK_REL.split(" ")).toEqual(expect.arrayContaining(["noopener", "noreferrer"]))
    expect(EXTERNAL_LINK_ATTRIBUTES).toBe('target="_blank" rel="noopener noreferrer"')
  })

  it("openExternalUrl passes noopener and noreferrer to window.open", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null)

    openExternalUrl("https://stellar.expert/explorer/public/tx/abc")

    expect(open).toHaveBeenCalledWith(
      "https://stellar.expert/explorer/public/tx/abc",
      "_blank",
      "noopener,noreferrer",
    )
  })
})

describe("external link conventions across apps/web and packages/ui", () => {
  it("scans a meaningful number of files", () => {
    expect(FILES.length).toBeGreaterThan(100)
  })

  it('every target="_blank" anchor sets rel="noopener noreferrer"', () => {
    const violations: Array<string> = []
    for (const { path, source } of FILES) {
      for (const match of source.matchAll(/target="_blank"/g)) {
        const tag = enclosingAnchorTag(source, match.index)
        if (!/rel="noopener noreferrer"/.test(tag)) {
          violations.push(`${path}:${lineOf(source, match.index)}`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it("window.open never opens a new tab without noopener", () => {
    const violations: Array<string> = []
    for (const { path, source } of FILES) {
      for (const match of source.matchAll(/window\.open\(([^)]*)\)/g)) {
        if (!/noopener/.test(match[1])) {
          violations.push(`${path}:${lineOf(source, match.index)} — use openExternalUrl()`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it("anchors to absolute or site-identity URLs open as external links", () => {
    const externalHref =
      /href=(?:"https?:\/\/|\{`?\$?\{?(?:REPO_URL|DOCS_URL|DOCS_ORIGIN|SOCIAL_URLS)|\{(?:explorerTxUrl|explorerAccountUrl|getStellarExpertLink|xIntentUrl)\()/g
    const violations: Array<string> = []
    for (const { path, source } of FILES) {
      for (const match of source.matchAll(externalHref)) {
        const tag = enclosingAnchorTag(source, match.index)
        if (!SAFE_ANCHOR.test(tag)) {
          violations.push(`${path}:${lineOf(source, match.index)}`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})
