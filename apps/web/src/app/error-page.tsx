import { Button } from "@workspace/ui/components/button"
import { Home01Icon, RefreshIcon } from "@hugeicons/core-free-icons"
import { Icon } from "@workspace/ui/components/icon"

type Props = {
  error?: unknown
  onReset?: () => void
  reset?: () => void
}

export function ErrorPage({ error, onReset, reset }: Props) {
  const retry = onReset ?? reset ?? (() => window.location.reload())
  const reference =
    error instanceof Error && error.name && error.name !== "Error"
      ? error.name
      : null

  return (
    <main
      role="main"
      className="mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-330 items-center px-4 py-10 md:px-8"
    >
      <section className="max-w-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:duration-moderate">
        <p className="font-mono text-xs text-text-tertiary">
          SO4 / UNEXPECTED ERROR
        </p>
        <p
          aria-hidden="true"
          className="mt-8 font-mono text-8xl leading-none text-text-tertiary/40 md:text-9xl"
        >
          500
        </p>
        <h1 className="mt-6 text-3xl font-semibold text-text-primary sm:text-4xl">
          Something went wrong.
        </h1>
        <p className="mt-3 max-w-lg text-base text-text-secondary">
          An unexpected error stopped this page from loading. Try the action
          again, or return to the home page.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button
            type="button"
            onClick={retry}
            className="min-h-11 gap-2 px-4 py-2"
          >
            <Icon icon={RefreshIcon} size="sm" aria-hidden="true" />
            Try again
          </Button>
          <a
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-border px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-interactive motion-reduce:transition-none"
          >
            <Icon icon={Home01Icon} size="sm" aria-hidden="true" />
            Back to home
          </a>
        </div>
        {reference && (
          <p className="mt-6 font-mono text-xs text-text-tertiary">
            Error reference: {reference}
          </p>
        )}
      </section>
    </main>
  )
}
