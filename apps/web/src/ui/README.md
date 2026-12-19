# Web app UI boundary

This directory holds **app-level UI composition** only. It contains the
`Navbar` and the navigation primitives that wire app features (wallet state,
network health, changelog signals) into the shared `AppShell`.

## Where code belongs

| Kind of code | Location |
|---|---|
| Reusable primitives and UI with no app or route knowledge | `packages/ui/src/components/` |
| Theme, direction, and other app-wide providers | `@workspace/ui/components/*` (for example `theme-provider`, `direction-provider`, `theme-toggle`) |
| App-level navigation shell | `apps/web/src/ui/` (this directory) |
| Route or feature UI | `apps/web/src/features/<feature>/components/` |
| Shared app components and hooks | `apps/web/src/shared/` |
| App providers and startup wiring | `apps/web/src/app/` |

## Rules

- A file in `apps/web/src/ui/` may import feature components only for the
  app navigation shell. Do not add feature pages or landing sections here.
- A component that is useful outside this app belongs in `packages/ui`, not in
  `apps/web/src/ui/`.
- A component that belongs to one route or feature goes in that feature's
  `components/` directory, even when the route renders it directly.
- The landing page sections live in
  `apps/web/src/features/landing/components/`.
- Appearance settings live with the settings feature at
  `apps/web/src/features/settings/components/`.
