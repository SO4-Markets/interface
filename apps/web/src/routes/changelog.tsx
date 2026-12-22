import { createFileRoute } from "@tanstack/react-router"
import { AppShell } from "@workspace/ui/components/app-shell"
import { Navbar } from "../ui/Navbar"
import { ChangelogPage } from "../features/changelog/components/ChangelogPage"
import { validateChangelogSearch } from "../features/changelog/search"
import { pageHead } from "../shared/lib/page-head"
import { OG_IMAGES } from "../shared/lib/site-identity"

export const Route = createFileRoute("/changelog")({
  head: () =>
    pageHead({
      title: "Changelog",
      description: "Everything that shipped on SO4 Market, newest first.",
      path: "/changelog",
      image: OG_IMAGES.changelog,
    }),
  component: ChangelogRoute,
  validateSearch: validateChangelogSearch,
})

function ChangelogRoute() {
  return (
    <AppShell navbar={<Navbar variant="app" />} maxWidth="3xl">
      <ChangelogPage />
    </AppShell>
  )
}
