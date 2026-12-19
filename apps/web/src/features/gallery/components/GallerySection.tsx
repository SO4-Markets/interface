import type { ReactNode } from "react"

export function Section({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <div className="rounded-lg border border-border bg-card p-6">
        {children}
      </div>
    </section>
  )
}
