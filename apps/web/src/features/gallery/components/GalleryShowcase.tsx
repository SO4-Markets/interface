import { Button } from "@workspace/ui/components/button"
import { Callout } from "@workspace/ui/components/callout"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"
import { Section } from "./GallerySection"

export function GalleryShowcase() {
  return (
    <>
      <Section title="Landing Typography (GMX)">
        {/* GMX's landing is dark-only (docs/gf_3/001_theme_update.md §7), so
            this swatch forces the `.dark` token scope the same way the
            landing route itself does, independent of the gallery's own
            theme toggle. */}
        <div className="dark space-y-6 bg-background p-6">
          <div>
            <p className="mb-2 text-13 text-muted-foreground">text-heading-1</p>
            <h1 className="text-heading-1 text-foreground">
              Perpetual markets.
            </h1>
          </div>
          <div>
            <p className="mb-2 text-13 text-muted-foreground">text-heading-2</p>
            <h2 className="text-heading-2 text-foreground">
              Built for traders.
            </h2>
          </div>
          <div>
            <p className="mb-2 text-13 text-muted-foreground">text-heading-3</p>
            <h3 className="text-heading-3 text-foreground">Card titles</h3>
          </div>
          <div>
            <p className="mb-2 text-13 text-muted-foreground">text-heading-4</p>
            <h4 className="text-heading-4 text-foreground">
              Small card titles
            </h4>
          </div>
          <div>
            <p className="mb-2 text-13 text-muted-foreground">
              text-subheadline
            </p>
            <p className="text-subheadline">
              Supporting copy under a call to action.
            </p>
          </div>
          <div>
            <p className="mb-2 text-13 text-muted-foreground">
              text-description
            </p>
            <p className="max-w-md text-description">
              Body copy on a dark card surface, set in Archivo at 16px with
              GMX's tracking and line height.
            </p>
          </div>
          <div>
            <p className="mb-2 text-13 text-muted-foreground">btn-landing</p>
            <Button variant="default" className="h-10 btn-landing px-5 text-sm">
              Launch trading app
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Order Book Workspace (OB-009)">
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Populated state — typical order book with depth
            </p>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">BTC/USD</h3>
                  <span className="text-13 text-muted-foreground">
                    Mid: $43000.00
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-muted-foreground uppercase">
                      Bids
                    </div>
                    <div className="space-y-1 text-13 font-mono">
                      <div className="flex justify-between text-short">
                        <span>42999.98</span>
                        <span>0.50</span>
                      </div>
                      <div className="flex justify-between text-short">
                        <span>42999.50</span>
                        <span>1.20</span>
                      </div>
                      <div className="flex justify-between text-short">
                        <span>42998.00</span>
                        <span>2.00</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-muted-foreground uppercase">
                      Asks
                    </div>
                    <div className="space-y-1 text-13 font-mono">
                      <div className="flex justify-between text-long">
                        <span>43000.00</span>
                        <span>0.50</span>
                      </div>
                      <div className="flex justify-between text-long">
                        <span>43000.50</span>
                        <span>1.20</span>
                      </div>
                      <div className="flex justify-between text-long">
                        <span>43002.00</span>
                        <span>2.00</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Loading state — skeleton with pulse animation
            </p>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[...Array(2)].map((_, col) => (
                    <div key={col} className="space-y-2">
                      <Skeleton className="h-4 w-12" />
                      <div className="space-y-1">
                        {[...Array(3)].map((_, row) => (
                          <Skeleton
                            key={row}
                            className="h-5 w-full"
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Empty state — no liquidity available
            </p>
            <div className="rounded-lg border border-dashed border-border bg-muted/5 p-8 text-center">
              <div className="flex justify-center">
                <Spinner />
              </div>
              <p className="mt-3 text-13 text-muted-foreground">
                Waiting for market data...
              </p>
            </div>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Disconnected/error state
            </p>
            <div className="rounded-lg border border-dashed border-danger bg-danger-subtle p-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-2 w-2 rounded-full bg-danger shrink-0" />
                <div>
                  <p className="text-13 font-semibold text-danger">
                    Connection lost
                  </p>
                  <p className="mt-1 text-13 text-muted-foreground">
                    Order book feed is temporarily unavailable. Reconnecting...
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Stale data indicator
            </p>
            <div className="rounded-lg border border-warning bg-warning-subtle p-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-2 w-2 rounded-full bg-warning shrink-0" />
                <div>
                  <p className="text-13 font-semibold text-warning">
                    Data may be outdated
                  </p>
                  <p className="mt-1 text-13 text-muted-foreground">
                    Market feed last updated 2 minutes ago
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Transaction feedback — different stages
            </p>
            <div className="space-y-3">
              <Callout variant="note">
                <p className="font-semibold">Order submitted</p>
                <p className="mt-1 text-13">
                  Your market buy order for 0.5 BTC is being processed.
                </p>
              </Callout>
              <Callout variant="tip">
                <p className="font-semibold">Order accepted</p>
                <p className="mt-1 text-13">
                  Order confirmed by the network at price $42,999.98.
                </p>
              </Callout>
              <Callout variant="caution">
                <p className="font-semibold">Partially filled</p>
                <p className="mt-1 text-13">
                  0.25 of 0.5 BTC filled. Remaining order active.
                </p>
              </Callout>
            </div>
          </div>
        </div>
      </Section>
    </>
  )
}
