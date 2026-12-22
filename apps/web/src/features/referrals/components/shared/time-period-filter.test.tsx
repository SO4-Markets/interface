import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TimePeriodFilter } from "./time-period-filter"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("TimePeriodFilter", () => {
  it("renders every window option, including unsupported ones", () => {
    render(<TimePeriodFilter value="total" onChange={() => {}} />)
    expect(screen.getByRole("button", { name: "24h" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "7d" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "30d" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "90d" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Total" })).toBeInTheDocument()
  })

  it("keeps the supported windows selectable (issue 1198)", () => {
    const onChange = vi.fn()
    render(<TimePeriodFilter value="total" onChange={onChange} />)
    expect(screen.getByRole("button", { name: "24h" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Total" })).toBeEnabled()
  })

  it.each(["7d", "30d", "90d"])(
    "disables the unsupported %s window with an explanation",
    (label) => {
      render(<TimePeriodFilter value="total" onChange={() => {}} />)
      const button = screen.getByRole("button", { name: label })
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute(
        "title",
        "Not available yet: referral metrics only support the 24h and lifetime windows.",
      )
    },
  )

  it("marks unsupported buttons aria-disabled so the reason is discoverable", () => {
    render(<TimePeriodFilter value="total" onChange={() => {}} />)
    expect(screen.getByRole("button", { name: "30d" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    expect(screen.getByRole("button", { name: "24h" })).not.toHaveAttribute(
      "aria-disabled",
    )
  })

  it("emits the selected supported window", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TimePeriodFilter value="total" onChange={onChange} />)
    await user.click(screen.getByRole("button", { name: "24h" }))
    expect(onChange).toHaveBeenCalledWith("24h")
  })

  it("highlights the active supported window", () => {
    render(<TimePeriodFilter value="24h" onChange={() => {}} />)
    expect(screen.getByRole("button", { name: "24h" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(screen.getByRole("button", { name: "Total" })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
  })
})
