import { useDirection } from "@workspace/ui/components/direction-provider"
import { REPO_URL } from "@/shared/lib/site-identity"
import { externalLinkProps } from "@/shared/lib/external-link"
import { GalleryLayout } from "./GalleryLayout"
import { GalleryPrimitives } from "./GalleryPrimitives"
import { GalleryShowcase } from "./GalleryShowcase"

/**
 * DS-047 / DS-049: a living catalogue of packages/ui primitives, rendered
 * with every variant/size so it doubles as:
 * - a manual QA surface for reviewing a component change across all its
 *   states at once, instead of hunting through feature pages for one that
 *   happens to use the variant you touched
 * - the fixed target for the light/dark, desktop/mobile visual regression
 *   suite (see e2e/design-system-visual.spec.ts)
 *
 * Not a Storybook replacement — no controls/knobs, no isolated iframe.
 * Just render every shipped variant so a regression is visible on sight.
 */
export function GalleryPage() {
  const { direction, setDirection } = useDirection()

  return (
    <main className="mx-auto max-w-4xl space-y-10 p-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Component Gallery
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every packages/ui primitive, all variants. See{" "}
            <a
              href={`${REPO_URL}/blob/main/DESIGN.md`}
              {...externalLinkProps}
              className="text-primary underline underline-offset-2"
            >
              DESIGN.md
            </a>{" "}
            and{" "}
            <a
              href={`${REPO_URL}/blob/main/packages/ui/CONTRIBUTING.md`}
              {...externalLinkProps}
              className="text-primary underline underline-offset-2"
            >
              packages/ui/CONTRIBUTING.md
            </a>{" "}
            for how to add to this page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDirection(direction === "ltr" ? "rtl" : "ltr")}
          className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-13 font-medium text-foreground transition-colors hover:bg-muted"
          aria-label={`Switch to ${direction === "ltr" ? "right-to-left" : "left-to-right"} layout`}
        >
          {direction === "ltr" ? "LTR" : "RTL"}
        </button>
      </div>

      <GalleryPrimitives />
      <GalleryLayout />
      <GalleryShowcase />
    </main>
  )
}
