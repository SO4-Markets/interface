import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { LiveMetric } from "./live-metric"

afterEach(cleanup)

const format = (value: number) => `${value.toFixed(2)}%`
const base = { value: 12.345, isLoading: false, isError: false, isStale: false, format }

describe("LiveMetric", () => {
  it("renders the formatted live value", () => {
    render(<LiveMetric {...base} />)
    expect(screen.getByText("12.35%")).toBeInTheDocument()
  })

  it("renders a loading status instead of a number while loading", () => {
    render(<LiveMetric {...base} isLoading />)
    expect(screen.getByRole("status")).toHaveTextContent("Loading")
    expect(screen.queryByText("12.35%")).toBeNull()
  })

  it("renders a dash with the reason when the value is unknown", () => {
    render(<LiveMetric {...base} value={null} unavailableLabel="Vault not deployed yet" />)
    expect(screen.getByText("—")).toBeInTheDocument()
    expect(screen.getByText("Vault not deployed yet")).toBeInTheDocument()
  })

  it("renders a dash with a failure reason on error", () => {
    render(<LiveMetric {...base} isError />)
    expect(screen.getByText("Failed to load")).toBeInTheDocument()
    expect(screen.queryByText("12.35%")).toBeNull()
  })

  it("keeps the previous value but marks it stale when a refresh failed", () => {
    render(<LiveMetric {...base} isStale />)
    expect(screen.getByText("12.35%")).toBeInTheDocument()
    expect(screen.getByText("stale")).toBeInTheDocument()
  })

  it("shows a real zero as zero, not as unavailable", () => {
    render(<LiveMetric {...base} value={0} />)
    expect(screen.getByText("0.00%")).toBeInTheDocument()
  })
})
