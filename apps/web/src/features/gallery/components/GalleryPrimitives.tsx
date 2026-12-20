import { useState } from "react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { InterruptiblePresence } from "@workspace/ui/components/interruptible-presence"
import { LiveRegion } from "@workspace/ui/components/live-region"
import { ScrollArea } from "@workspace/ui/components/scroll-area"
import { Divider, Separator } from "@workspace/ui/components/separator"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Slider } from "@workspace/ui/components/slider"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { VisuallyHidden } from "@workspace/ui/components/visually-hidden"
import { Section } from "./GallerySection"
import { ChangelogCategoryBadge } from "@/features/changelog/components/ChangelogCategoryBadge"
import { CHANGELOG_ENTRY_TYPES } from "@/features/changelog/types"

const BUTTON_VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const
const BUTTON_SIZES = ["xs", "sm", "default", "lg"] as const
const BADGE_VARIANTS = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "link",
] as const
const SEPARATOR_TONES = ["subtle", "default", "strong"] as const

export function GalleryPrimitives() {
  const [sliderValue, setSliderValue] = useState<Array<number>>([40])
  const [announceCount, setAnnounceCount] = useState(0)
  const [presenceOpen, setPresenceOpen] = useState(true)

  return (
    <>
      <Section title="Button">
        <div className="flex flex-col gap-4">
          {BUTTON_VARIANTS.map((variant) => (
            <div key={variant} className="flex flex-wrap items-center gap-3">
              <span className="w-20 shrink-0 text-13 text-muted-foreground">
                {variant}
              </span>
              {BUTTON_SIZES.map((size) => (
                <Button key={size} variant={variant} size={size}>
                  {size}
                </Button>
              ))}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Badge">
        <div className="flex flex-wrap items-center gap-3">
          {BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </div>
      </Section>

      <Section title="Trading density and interruptible presence">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-2 text-11-5 font-mono">
            <span className="bg-long-subtle p-2 text-long">BUY 1.25</span>
            <span className="bg-short-subtle p-2 text-short">SELL 1.25</span>
          </div>
          <button type="button" className="rounded-sm border border-border px-3 py-1.5 text-13" onClick={() => setPresenceOpen(value => !value)}>
            {presenceOpen ? "Close" : "Open"} panel
          </button>
          <InterruptiblePresence present={presenceOpen} className="rounded-md border border-border bg-surface-raised p-3 text-sm">
            Reversible panel content remains mounted during exit and cannot receive focus.
          </InterruptiblePresence>
        </div>
      </Section>

      <Section title="Changelog status badges">
        <div className="grid gap-4 sm:grid-cols-2">
          {CHANGELOG_ENTRY_TYPES.map((type) => (
            <div
              key={type}
              className="flex items-center justify-between gap-4 rounded-md bg-surface-canvas p-3"
            >
              <ChangelogCategoryBadge type={type} />
              <span className="text-xs text-muted-foreground">Canvas</span>
            </div>
          ))}
          {CHANGELOG_ENTRY_TYPES.map((type) => (
            <div
              key={`${type}-raised`}
              className="flex items-center justify-between gap-4 rounded-md bg-surface-raised p-3"
            >
              <ChangelogCategoryBadge type={type} />
              <span className="text-xs text-muted-foreground">Raised</span>
            </div>
          ))}
          <div className="flex items-center gap-3 rounded-md bg-surface-canvas p-3 sm:col-span-2">
            <ChangelogCategoryBadge type="changed" breaking />
            <span className="text-xs text-muted-foreground">
              Breaking marker composes with every category
            </span>
          </div>
        </div>
      </Section>

      <Section title="Input">
        <div className="max-w-sm space-y-3">
          <Input placeholder="Default input" />
          <Input placeholder="Disabled input" disabled />
          <Input aria-invalid placeholder="Invalid input" />
        </div>
      </Section>

      <Section title="Slider">
        <div className="max-w-sm">
          {/* Base UI's slider control is an <input type="range"> inside the
              thumb, which a <label htmlFor> cannot target. Name it with
              `aria-labelledby` pointing at the visible text instead. */}
          <span
            id="gallery-slider-label"
            className="mb-2 block text-13 text-foreground"
          >
            Example value
          </span>
          <Slider
            aria-labelledby="gallery-slider-label"
            value={sliderValue}
            onValueChange={(value) =>
              setSliderValue(Array.isArray(value) ? [...value] : [value])
            }
            max={100}
            step={1}
          />
          <p className="mt-2 text-13 text-muted-foreground">
            Value: {sliderValue[0]}
          </p>
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="one" className="max-w-sm">
          <TabsList>
            <TabsTrigger value="one">One</TabsTrigger>
            <TabsTrigger value="two">Two</TabsTrigger>
            <TabsTrigger value="three">Three</TabsTrigger>
          </TabsList>
          <TabsContent value="one">First panel content.</TabsContent>
          <TabsContent value="two">Second panel content.</TabsContent>
          <TabsContent value="three">Third panel content.</TabsContent>
        </Tabs>
      </Section>

      <Section title="Skeleton">
        <div className="max-w-sm space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-20 w-full" />
        </div>
      </Section>

      <Section title="Separator">
        <p className="text-sm text-foreground">Above the separator</p>
        <Separator className="my-3" />
        <p className="text-sm text-foreground">Below the separator</p>

        <div className="mt-6 space-y-3">
          {SEPARATOR_TONES.map((tone) => (
            <div key={tone} className="space-y-2">
              <p className="text-11 text-muted-foreground uppercase">{tone}</p>
              <Separator tone={tone} decorative />
            </div>
          ))}
        </div>

        <div className="mt-6 flex h-10 items-center gap-3 text-sm text-foreground">
          <span>Vertical</span>
          <Separator orientation="vertical" decorative />
          <span>in a flex row</span>
          <Separator orientation="vertical" tone="strong" decorative />
          <span>without a fixed height</span>
        </div>
      </Section>

      <Section title="Divider">
        <div className="space-y-6">
          <Divider label="or" />
          <Divider label="Advanced" align="start" tone="subtle" />
          <Divider label="Yesterday" align="end" tone="strong" />
        </div>
      </Section>

      <Section title="ScrollArea">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-11 text-muted-foreground uppercase">
              Vertical — edge shadows follow scroll position
            </p>
            <ScrollArea
              focusable
              aria-label="Vertical scroll example"
              className="max-h-40 rounded-md border border-border"
              tone="card"
            >
              <div className="space-y-1 p-3">
                {Array.from({ length: 20 }, (_, i) => (
                  <p key={i} className="text-13 text-foreground">
                    Row {i + 1}
                  </p>
                ))}
              </div>
            </ScrollArea>
          </div>

          <div className="space-y-2">
            <p className="text-11 text-muted-foreground uppercase">
              Horizontal
            </p>
            <ScrollArea
              orientation="horizontal"
              focusable
              aria-label="Horizontal scroll example"
              className="rounded-md border border-border"
              tone="card"
            >
              <div className="flex w-max gap-2 p-3">
                {Array.from({ length: 16 }, (_, i) => (
                  <span
                    key={i}
                    className="rounded-md border border-border px-3 py-1 text-13 text-foreground"
                  >
                    Market {i + 1}
                  </span>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      </Section>

      <Section title="Accessibility primitives">
        <div className="space-y-4">
          <p className="text-13 text-muted-foreground">
            VisuallyHidden and LiveRegion render nothing visible by default —
            the button below carries a hidden label, and the counter announces
            itself politely. See packages/ui/ACCESSIBILITY_PRIMITIVES.md.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setAnnounceCount((n) => n + 1)}
            >
              Announce
              <VisuallyHidden> a polite status message</VisuallyHidden>
            </Button>
            <LiveRegion
              visible
              message={
                announceCount === 0
                  ? "Nothing announced yet"
                  : `Announced ${announceCount} time(s)`
              }
              announcementKey={announceCount}
              className="text-13 text-muted-foreground"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-13 text-muted-foreground">
              Focusable hidden content (tab to reveal):
            </span>
            <VisuallyHidden focusable>
              <button type="button" className="text-13 text-primary underline">
                Hidden until focused
              </button>
            </VisuallyHidden>
          </div>
        </div>
      </Section>

      <Section title="Tooltip">
        <Tooltip>
          {/* Base UI renders its own <button> for the trigger. A custom
              element must go through `render`, or the result is a <button>
              nested inside a <button> (hydration error + nested-interactive). */}
          <TooltipTrigger render={<Button variant="outline">Hover me</Button>} />
          <TooltipContent>A tooltip, positioned automatically.</TooltipContent>
        </Tooltip>
      </Section>
    </>
  )
}
