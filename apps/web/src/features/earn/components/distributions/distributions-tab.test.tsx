import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { HttpResponse, http } from "msw"
import { server } from "../../../../../test/msw/server"
import { DistributionsTab } from "./distributions-tab"
import type { IndexerConfig } from "@/app/config/indexer"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

const INDEXER_URL = "https://indexer.test/graphql"
const ACCOUNT = "GB6YQTHA5COVDNKLV6B4ISXYE6A2ZY5ENBZJTQVI7RI4KOCC6JFZ6C7E"

const indexer = vi.hoisted((): IndexerConfig => ({
  enabled: true,
  graphqlUrl: "https://indexer.test/graphql",
  network: "testnet",
}))

vi.mock("@/app/config/indexer", () => ({ INDEXER_CONFIG: indexer }))

const claimRewards = vi.hoisted(() => vi.fn())
vi.mock("../../lib/earn", () => ({ claimRewards }))

type GraphQLRequest = {
  query: string
  variables: { account: string; first: number; offset: number; epoch?: number }
}

function distribution(epoch: number, status = "DISTRIBUTED") {
  return {
    id: `${ACCOUNT}-${epoch}`,
    account: ACCOUNT,
    epoch,
    amount: "1250000000",
    // 125.5 USD at 1e30
    amountUsd: (1255n * 10n ** 29n).toString(),
    status,
    ledger: 1000 + epoch,
    timestamp: "2026-06-15T00:00:00.000Z",
    transactionHash: `tx${epoch}abcdefghij`,
    token: { address: "CUSDC", symbol: "TUSDC", decimals: 7 },
  }
}

/** Serve `nodes(variables)` for the distributions query and record each request. */
function serveDistributions(nodes: (request: GraphQLRequest) => Array<ReturnType<typeof distribution>>) {
  const requests: Array<GraphQLRequest> = []
  server.use(
    http.post(INDEXER_URL, async ({ request }) => {
      const body = (await request.json()) as GraphQLRequest
      requests.push(body)
      return HttpResponse.json({ data: { rewardDistributions: { nodes: nodes(body) } } })
    }),
  )
  return requests
}

function renderTab() {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  })
  return render(
    <QueryClientProvider client={client}>
      <DistributionsTab />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  indexer.enabled = true
  indexer.graphqlUrl = INDEXER_URL
  useWalletStore.setState({ address: ACCOUNT, status: "connected" })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  useWalletStore.setState({ address: null, status: "disconnected" })
})

describe("DistributionsTab", () => {
  it("asks for a wallet when none is connected and makes no request", () => {
    useWalletStore.setState({ address: null, status: "disconnected" })
    const requests = serveDistributions(() => [])

    renderTab()

    expect(screen.getByText("Connect your wallet")).toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })

  it("explains that history is unavailable when no indexer is configured", () => {
    indexer.enabled = false
    indexer.graphqlUrl = null
    const requests = serveDistributions(() => [])

    renderTab()

    expect(screen.getByText("Distribution history unavailable")).toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })

  it("shows a loading state, then the connected account's distributions", async () => {
    const requests = serveDistributions(() => [distribution(12, "CLAIMABLE"), distribution(11)])

    renderTab()

    expect(screen.getByRole("status")).toHaveTextContent("Loading distribution history…")
    expect(await screen.findByText("12")).toBeInTheDocument()
    expect(screen.getByText("11")).toBeInTheDocument()
    expect(screen.getAllByText("$125.50")).toHaveLength(2)
    expect(screen.getByRole("button", { name: "Claim" })).toBeInTheDocument()
    expect(screen.getByText("Distributed")).toBeInTheDocument()

    expect(requests[0].variables).toEqual({ account: ACCOUNT, first: 11, offset: 0 })
    expect(requests[0].query).not.toContain("$epoch")
    // Only one page: no pager.
    expect(screen.queryByRole("navigation", { name: "Distribution history pages" })).toBeNull()
  })

  it("shows the empty state when the account has no distributions", async () => {
    serveDistributions(() => [])

    renderTab()

    expect(await screen.findByText("No distributions yet")).toBeInTheDocument()
  })

  it("pages forward and back with offset pagination", async () => {
    const user = userEvent.setup()
    // Page 0 has a full page plus the look-ahead row; page 1 has the remainder.
    const requests = serveDistributions(({ variables }) =>
      variables.offset === 0
        ? Array.from({ length: 11 }, (_, i) => distribution(30 - i))
        : [distribution(5), distribution(4)],
    )

    renderTab()

    expect(await screen.findByText("30")).toBeInTheDocument()
    // The look-ahead row is not rendered.
    expect(screen.queryByText("20")).toBeNull()
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "Next" }))

    expect(await screen.findByText("5")).toBeInTheDocument()
    expect(screen.getByText("Page 2")).toBeInTheDocument()
    expect(requests.at(-1)?.variables).toEqual({ account: ACCOUNT, first: 11, offset: 10 })
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "Previous" }))
    expect(await screen.findByText("30")).toBeInTheDocument()
    expect(screen.getByText("Page 1")).toBeInTheDocument()
  })

  it("filters by epoch and resets to the first page", async () => {
    const user = userEvent.setup()
    const requests = serveDistributions(({ variables }) =>
      variables.epoch === 7 ? [distribution(7)] : variables.epoch === 99 ? [] : [distribution(12)],
    )

    renderTab()
    expect(await screen.findByText("12")).toBeInTheDocument()

    await user.type(screen.getByLabelText("Epoch"), "7")

    expect(await screen.findByText("7")).toBeInTheDocument()
    const filtered = requests.at(-1)
    expect(filtered?.variables).toEqual({ account: ACCOUNT, epoch: 7, first: 11, offset: 0 })
    expect(filtered?.query).toContain("epoch: { equalTo: $epoch }")

    await user.clear(screen.getByLabelText("Epoch"))
    await user.type(screen.getByLabelText("Epoch"), "99")
    expect(await screen.findByText("No distributions in epoch 99")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Clear" }))
    expect(await screen.findByText("12")).toBeInTheDocument()
  })

  it("shows an error with a working retry", async () => {
    const user = userEvent.setup()
    let fail = true
    server.use(
      http.post(INDEXER_URL, () =>
        fail
          ? HttpResponse.json({ errors: [{ message: "indexer offline" }] })
          : HttpResponse.json({ data: { rewardDistributions: { nodes: [distribution(3)] } } }),
      ),
    )

    renderTab()

    expect(await screen.findByText("Could not load distribution history")).toBeInTheDocument()
    expect(screen.getByText(/indexer offline/)).toBeInTheDocument()

    fail = false
    await user.click(screen.getByRole("button", { name: "Try again" }))

    await waitFor(() => expect(screen.getByText("3")).toBeInTheDocument())
  })

  it("claims rewards for the connected account from a claimable row", async () => {
    const user = userEvent.setup()
    serveDistributions(() => [distribution(12, "CLAIMABLE")])

    renderTab()
    await user.click(await screen.findByRole("button", { name: "Claim" }))

    expect(claimRewards).toHaveBeenCalledWith(ACCOUNT)
  })
})
