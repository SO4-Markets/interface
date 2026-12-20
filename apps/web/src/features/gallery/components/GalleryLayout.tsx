import { AppShell } from "@workspace/ui/components/app-shell"
import { Avatar, AvatarGroup } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Callout } from "@workspace/ui/components/callout"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { KeyboardShortcut } from "@workspace/ui/components/keyboard-shortcut"
import { PageHeader } from "@workspace/ui/components/page-header"
import { ProgressIndicator } from "@workspace/ui/components/progress-indicator"
import { Spinner } from "@workspace/ui/components/spinner"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { Section } from "./GallerySection"
import type { ProgressIndicatorProps } from "@workspace/ui/components/progress-indicator"

const AVATAR_SIZES = ["xs", "sm", "md", "lg", "xl", "2xl"] as const
const PROGRESS_SIZES = ["sm", "md", "lg"] as const
const PROGRESS_TONES = [
  "neutral",
  "accent",
  "success",
  "danger",
] as const satisfies ReadonlyArray<NonNullable<ProgressIndicatorProps["tone"]>>

export function GalleryLayout() {
  return (
    <>
      <Section title="AppShell">
        <div className="space-y-4">
          <p className="text-13 text-muted-foreground">
            Constrained layout (default) — used for Pools, Earn, Referrals,
            Faucet
          </p>
          <div className="overflow-hidden rounded-lg border border-border">
            <AppShell
              variant="constrained"
              maxWidth="full"
              // Preview only: the real page already owns the <main> landmark
              // and the skip-link target, and neither may be duplicated.
              landmark={false}
              skipLink={false}
              navbar={
                <div className="flex h-10 items-center border-b border-border bg-muted/30 px-4">
                  <span className="text-13 font-medium text-foreground">
                    Navbar slot
                  </span>
                </div>
              }
              banner={
                <div className="bg-warning/10 px-4 py-2 text-13 text-warning">
                  Banner slot
                </div>
              }
            >
              <div className="rounded-lg border border-dashed border-border bg-muted/10 p-8 text-center text-13 text-muted-foreground">
                Content area
              </div>
            </AppShell>
          </div>

          <p className="mt-4 text-13 text-muted-foreground">
            Full layout — used for Trade (fills viewport)
          </p>
          <div className="overflow-hidden rounded-lg border border-border">
            <AppShell
              variant="full"
              landmark={false}
              skipLink={false}
              navbar={
                <div className="flex h-10 items-center border-b border-border bg-muted/30 px-4">
                  <span className="text-13 font-medium text-foreground">
                    Navbar slot
                  </span>
                </div>
              }
            >
              <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border bg-muted/10 p-8 text-13 text-muted-foreground">
                Full-viewport content area
              </div>
            </AppShell>
          </div>
        </div>
      </Section>

      <Section title="PageHeader">
        <div className="space-y-6">
          <div>
            <p className="mb-2 text-13 text-muted-foreground">
              Minimal — title + description
            </p>
            <div className="rounded-lg border border-border bg-muted/10 p-4">
              <PageHeader
                title="Pools"
                description="Provide liquidity to SO4 GM markets."
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-13 text-muted-foreground">
              With actions slot
            </p>
            <div className="rounded-lg border border-border bg-muted/10 p-4">
              <PageHeader
                title="Earn"
                description="Stake SO4 and earn rewards."
                actions={
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">
                      Filter
                    </Button>
                    <Button size="sm">Claim all</Button>
                  </div>
                }
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-13 text-muted-foreground">
              With metadata + tabs slot
            </p>
            <div className="rounded-lg border border-border bg-muted/10 p-4">
              <PageHeader
                title="Referrals"
                description="Get fee discounts and earn up to 15% commission."
                metadata={
                  <>
                    <Badge variant="success">Active</Badge>
                    <span className="text-13 text-muted-foreground">
                      Tier 3
                    </span>
                  </>
                }
                tabs={
                  <Tabs defaultValue="traders">
                    <TabsList className="h-9">
                      <TabsTrigger value="traders">Traders</TabsTrigger>
                      <TabsTrigger value="affiliates">Affiliates</TabsTrigger>
                      <TabsTrigger value="distributions">
                        Distributions
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                }
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-13 text-muted-foreground">
              With breadcrumbs slot
            </p>
            <div className="rounded-lg border border-border bg-muted/10 p-4">
              <PageHeader
                title="Settings"
                description="Manage your account settings."
                breadcrumbs={
                  <nav className="flex items-center gap-1.5 text-13 text-muted-foreground">
                    <span>Home</span>
                    <span aria-hidden="true">/</span>
                    <span className="text-foreground">Settings</span>
                  </nav>
                }
              />
            </div>
          </div>
        </div>
      </Section>

      <Section title="KeyboardShortcut">
        <div className="flex flex-wrap items-center gap-3">
          <KeyboardShortcut keys={["Mod", "K"]} platform="mac" />
          <KeyboardShortcut keys={["Mod", "Shift", "P"]} platform="mac" />
          <KeyboardShortcut
            keys={["Ctrl", "Alt", "Delete"]}
            platform="windows"
          />
          <KeyboardShortcut keys={["Mod", "S"]} presentation="grouped" />
        </div>
      </Section>

      <Section title="Callout">
        <div className="space-y-4 max-w-lg">
          <Callout variant="note">
            This is a note. It provides supplementary information about the
            current topic.
          </Callout>
          <Callout variant="tip" title="Pro tip">
            This is a tip. It highlights best practices or helpful shortcuts.
          </Callout>
          <Callout variant="warning">
            <p>This is a warning. It alerts the reader to potential issues.</p>
            <pre className="mt-2 rounded-md bg-black/5 p-3 text-xs"><code>const result = await sdk.simulate(tx)</code></pre>
            <ul className="mt-2 list-disc pl-4">
              <li>Always simulate before submitting</li>
              <li>Check the result for errors</li>
            </ul>
          </Callout>
          <Callout variant="caution" title="Caution">
            This is a caution. It warns about irreversible actions or critical
            information.
          </Callout>
        </div>
      </Section>

      <Section title="Card">
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Default variant
            </p>
            <Card>
              <CardHeader>
                <CardTitle>Card Title</CardTitle>
                <CardDescription>Card description goes here</CardDescription>
              </CardHeader>
              <CardContent>Content area with default padding</CardContent>
              <CardFooter>
                <Button variant="outline" size="sm">
                  Cancel
                </Button>
                <Button size="sm">Save</Button>
              </CardFooter>
            </Card>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Interactive variant
            </p>
            <Card variant="interactive" className="cursor-pointer">
              <CardHeader>
                <CardTitle>Interactive Card</CardTitle>
              </CardHeader>
              <CardContent>Hover to see interactive states</CardContent>
            </Card>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">Subtle variant</p>
            <Card variant="subtle">
              <CardHeader>
                <CardTitle>Supporting Information</CardTitle>
              </CardHeader>
              <CardContent>
                Recessed surface for secondary information
              </CardContent>
            </Card>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              With compact padding
            </p>
            <Card padding="compact">
              <CardHeader>
                <CardTitle>Compact Card</CardTitle>
              </CardHeader>
              <CardContent>Minimal spacing card</CardContent>
            </Card>
          </div>
        </div>
      </Section>

      <Section title="Spinner">
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Decorative (hidden from screen readers)
            </p>
            <Spinner />
          </div>
          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              With accessible label
            </p>
            <Spinner label="Loading data..." />
          </div>
        </div>
      </Section>

      <Section title="ProgressIndicator">
        <div className="space-y-6">
          {PROGRESS_SIZES.map((size) => (
            <div key={size}>
              <p className="mb-2 text-13 text-muted-foreground">{size}</p>
              {PROGRESS_TONES.map((tone) => (
                <div key={`${size}-${tone}`} className="mb-3 space-y-1">
                  <span className="text-10 text-text-tertiary">{tone}</span>
                  <ProgressIndicator
                    value={65}
                    size={size}
                    tone={tone}
                    label={`Progress example — ${size}, ${tone}`}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Avatar">
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-13 text-muted-foreground">All sizes</p>
            <div className="flex items-center gap-4">
              {AVATAR_SIZES.map((size) => (
                <Avatar
                  key={size}
                  size={size}
                  fallback={size.charAt(0).toUpperCase()}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">With image</p>
            <div className="flex gap-4">
              <Avatar
                src="/logo192.png"
                alt="SO4 product mark"
                fallback="SO4"
              />
              <Avatar
                src="/logo192.png"
                alt="SO4 product mark"
                fallback="SO4"
              />
            </div>
          </div>
        </div>
      </Section>

      <Section title="AvatarGroup">
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              With maximum visible
            </p>
            <AvatarGroup max={3}>
              <Avatar fallback="A" />
              <Avatar fallback="B" />
              <Avatar fallback="C" />
              <Avatar fallback="D" />
              <Avatar fallback="E" />
            </AvatarGroup>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">All visible</p>
            <AvatarGroup>
              <Avatar fallback="X" />
              <Avatar fallback="Y" />
              <Avatar fallback="Z" />
            </AvatarGroup>
          </div>

          <div>
            <p className="mb-3 text-13 text-muted-foreground">
              Without overflow count
            </p>
            <AvatarGroup max={2} showCount={false}>
              <Avatar fallback="A" />
              <Avatar fallback="B" />
              <Avatar fallback="C" />
            </AvatarGroup>
          </div>
        </div>
      </Section>
    </>
  )
}
