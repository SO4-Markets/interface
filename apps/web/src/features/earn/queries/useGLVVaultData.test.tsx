import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useGLVVaultData } from "./useGLVVaultData"
import type * as ContractsModule from "@/app/config/contracts"
import { useWalletStore } from "@/features/wallet/store/wallet-store"

const ACCOUNT = "GB6YQTHA5COVDNKLV6B4ISXYE6A2ZY5ENBZJTQVI7RI4KOCC6JFZ6C7E"
const GLV_ADDRESS = "CGLVTOKENADDRESS"

// The real deployment config, with a GLV router the tests can switch on and off.
const contracts = vi.hoisted((): { CONTRACTS: Record<string, unknown> } => ({ CONTRACTS: { glvRouter: "" } }))
vi.mock("@/app/config/contracts", async (importOriginal) => {
  const actual = await importOriginal<typeof ContractsModule>()
  Object.assign(contracts.CONTRACTS, actual.CONTRACTS, { glvRouter: "CGLVROUTER" })
  return contracts
})

const getGlvInfo = vi.hoisted(() => vi.fn())
vi.mock("@/lib/glv-router-client", () => ({ getGlvInfo }))

const balance = vi.hoisted(() => vi.fn())
vi.mock("@/lib/contracts", () => ({
  getTokenClient: () => ({ balance }),
  syntheticsReaderClient: {},
}))

vi.mock("../data/pools", () => ({
  GM_POOLS: [],
  GLV_VAULTS: [
    { id: "glv-live", address: "CGLVTOKENADDRESS", name: "GLV", displayPair: "BTC-USDC", underlyingPools: [] },
    { id: "glv-undeployed", address: null, name: "GLV", displayPair: "XLM-USDC", underlyingPools: [] },
  ],
}))

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  contracts.CONTRACTS.glvRouter = "CGLVROUTER"
  useWalletStore.setState({
    address: null,
    walletId: null,
    status: "disconnected",
    network: "testnet",
    pendingTransactionXdr: null,
  })
})

describe("useGLVVaultData (issue 1114)", () => {
  it("reads nothing and invents nothing for a vault that is not deployed", () => {
    const { result } = renderHook(() => useGLVVaultData("glv-undeployed"), { wrapper: createWrapper() })

    expect(result.current.fetchStatus).toBe("idle")
    expect(result.current.data).toBeUndefined()
    expect(getGlvInfo).not.toHaveBeenCalled()
  })

  it("reads nothing while the GLV router is not deployed", () => {
    contracts.CONTRACTS.glvRouter = ""

    const { result } = renderHook(() => useGLVVaultData("glv-live"), { wrapper: createWrapper() })

    expect(result.current.fetchStatus).toBe("idle")
    expect(getGlvInfo).not.toHaveBeenCalled()
  })

  it("reads TVL from the GLV router's USD 1e30 total deposits", async () => {
    getGlvInfo.mockResolvedValue({ totalDeposits: 2_500_000n * 10n ** 30n })

    const { result } = renderHook(() => useGLVVaultData("glv-live"), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(getGlvInfo).toHaveBeenCalledWith(GLV_ADDRESS)
    expect(result.current.data).toEqual({ tvlUsd: 2_500_000, userGlvBalance: 0n })
    expect(balance).not.toHaveBeenCalled()
  })

  it("reads the connected wallet's real GLV token balance", async () => {
    useWalletStore.setState({ address: ACCOUNT, status: "connected" })
    getGlvInfo.mockResolvedValue({ totalDeposits: 10n ** 30n })
    balance.mockResolvedValue(42_000_000n)

    const { result } = renderHook(() => useGLVVaultData("glv-live"), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(balance).toHaveBeenCalledWith(ACCOUNT)
    expect(result.current.data?.userGlvBalance).toBe(42_000_000n)
  })

  it("keeps the TVL when only the balance read fails", async () => {
    useWalletStore.setState({ address: ACCOUNT, status: "connected" })
    getGlvInfo.mockResolvedValue({ totalDeposits: 10n ** 30n })
    balance.mockRejectedValue(new Error("rpc down"))

    const { result } = renderHook(() => useGLVVaultData("glv-live"), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ tvlUsd: 1, userGlvBalance: 0n })
  })

  it("surfaces a failed vault read as an error instead of a fallback number", async () => {
    getGlvInfo.mockRejectedValue(new Error("simulation failed"))

    const { result } = renderHook(() => useGLVVaultData("glv-live"), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.data).toBeUndefined()
  })
})
