import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"
import { MarketSelector } from "./MarketSelector"

const state = vi.hoisted(() => ({ loading: false, network: "test" }))
vi.mock("../../hooks/useMarkets", () => ({
  useMarkets: () => ({ isLoading: state.loading, markets: [
    { name: "BTC/USD", address: "btc-usd", indexTokenAddress: "btc" },
    { name: "ETH/USD", address: "eth-usd", indexTokenAddress: "eth" },
    { name: "SOL/USD", address: "sol-usd", indexTokenAddress: "sol" },
  ] }),
}))
vi.mock("../../hooks/useTokenPrices", () => ({ useTokenPrices: () => ({ getMidPrice: () => 0 }) }))
vi.mock("../../hooks/usePriceDelta24h", () => ({ usePriceDelta24h: () => ({}) }))
vi.mock("../../lib/query-keys", () => ({ activeQueryNetwork: () => state.network }))
afterEach(() => { cleanup(); localStorage.clear(); state.loading = false; state.network = "test" })

it("saves a keyboard-highlighted market and remembers selections across mounts", async () => {
  const user = userEvent.setup()
  const select = vi.fn()
  const view = render(<MarketSelector onSelect={select} symbol={undefined} />)
  await user.click(screen.getByRole("button", { name: "Select Market" }))
  screen.getByRole("combobox").focus()
  await user.keyboard("{ArrowDown}")
  await user.click(screen.getByRole("button", { name: "Add ETH/USD to watchlist" }))
  await user.click(screen.getByRole("button", { name: "Watchlist" }))
  expect(screen.getAllByRole("option")).toHaveLength(1)
  await user.keyboard("{Enter}")
  expect(select).toHaveBeenCalledWith("eth")
  view.unmount()
  render(<MarketSelector onSelect={select} symbol={undefined} />)
  await user.click(screen.getByRole("button", { name: "Select Market" }))
  await user.click(screen.getByRole("button", { name: "Recent markets" }))
  expect(screen.getByRole("option", { name: /ETH/ })).toBeVisible()
  await user.click(screen.getByRole("button", { name: "Remove ETH/USD from watchlist" }))
  await user.click(screen.getByRole("button", { name: "Watchlist" }))
  expect(screen.getByText("Your watchlist is empty")).toBeVisible()
})

it("allows disconnected browsing and announces loading", async () => {
  state.loading = true
  render(<MarketSelector onSelect={vi.fn()} symbol={undefined} />)
  await userEvent.click(screen.getByRole("button", { name: "Select Market" }))
  expect(screen.getByRole("status")).toHaveTextContent("Loading markets")
  expect(screen.getByText(/Wallet disconnected/)).toBeVisible()
})

it("reorders watchlist markets with the keyboard and persists each network order", async () => {
  const user = userEvent.setup()
  localStorage.setItem("so4-market-lists-v2:test", JSON.stringify({
    version: 2,
    recent: ["eth"],
    watchlist: ["btc", "eth", "sol"],
  }))

  const view = render(<MarketSelector onSelect={vi.fn()} symbol="sol" />)
  await user.click(screen.getByRole("button", { name: "SOL/USD" }))
  await user.click(screen.getByRole("button", { name: "Watchlist" }))
  screen.getByRole("combobox").focus()
  await user.keyboard("{End}")

  expect(screen.getByRole("button", { name: "Move SOL/USD down" })).toBeDisabled()
  const moveUp = screen.getByRole("button", { name: "Move SOL/USD up" })
  moveUp.focus()
  await user.keyboard("{Enter}")
  await user.keyboard("{Enter}")

  const optionNames = () => screen.getAllByRole("option")
    .map((option) => option.firstElementChild?.textContent)
  expect(optionNames()).toEqual(["SOL/USD", "BTC/USD", "ETH/USD"])
  expect(screen.getByRole("button", { name: "Move SOL/USD up" })).toBeDisabled()
  expect(screen.getByRole("button", { name: "Move SOL/USD down" })).toHaveFocus()

  view.unmount()
  render(<MarketSelector onSelect={vi.fn()} symbol="sol" />)
  await user.click(screen.getByRole("button", { name: "SOL/USD" }))
  await user.click(screen.getByRole("button", { name: "Watchlist" }))
  expect(optionNames()).toEqual(["SOL/USD", "BTC/USD", "ETH/USD"])
  expect(localStorage.getItem("so4-market-lists-v2:test")).toContain('"recent":["eth"]')

  cleanup()
  state.network = "other"
  localStorage.setItem("so4-market-lists-v2:other", JSON.stringify({
    version: 2,
    recent: [],
    watchlist: ["eth", "btc"],
  }))
  render(<MarketSelector onSelect={vi.fn()} symbol={undefined} />)
  await user.click(screen.getByRole("button", { name: "Select Market" }))
  await user.click(screen.getByRole("button", { name: "Watchlist" }))
  expect(optionNames()).toEqual(["ETH/USD", "BTC/USD"])
})
