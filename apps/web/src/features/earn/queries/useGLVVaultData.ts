import { queryOptions, useQuery } from "@tanstack/react-query"
import { GLV_VAULTS } from "../data/pools"
import { useConnectedAccount } from "./useGMPoolData"
import type { GlvVault } from "../data/pools"
import { isFeatureEnabled } from "@/app/config/features"
import { getTokenClient } from "@/lib/contracts"
import { getGlvInfo } from "@/lib/glv-router-client"
import { fromSorobanAmount } from "@/shared/lib/bignum"
import { queryKeys } from "@/shared/lib/query-keys"

const USD_DECIMALS = 30

export type GLVVaultData = {
  /** Vault value in USD (GlvInfo.totalDeposits, a USD 1e30 value). */
  tvlUsd: number
  /** The connected wallet's GLV token balance (base units). */
  userGlvBalance: bigint
}

/** Whether a vault has anything live to read: its token and the GLV router. */
export function isGlvVaultDeployed(vault: GlvVault): boolean {
  return !!vault.address && isFeatureEnabled("glv")
}

/** Query options for one GLV vault's live TVL and wallet balance. */
export function glvVaultDataQuery(vault: GlvVault, account: string | null) {
  const glvAddress = vault.address
  return queryOptions({
    // Keyed by the vault address so the GLV router's post-transaction
    // invalidation (glv-router-client.ts) refreshes this query.
    queryKey: queryKeys.earn.glvVaultData(glvAddress ?? vault.id, account),
    queryFn: async (): Promise<GLVVaultData> => {
      if (!glvAddress) throw new Error(`GLV vault ${vault.id} is not deployed`)

      const [info, balance] = await Promise.all([
        getGlvInfo(glvAddress),
        account
          ? getTokenClient(glvAddress, account).balance(account).catch(() => 0n)
          : Promise.resolve(0n),
      ])

      return {
        tvlUsd: fromSorobanAmount(info.totalDeposits, USD_DECIMALS),
        userGlvBalance: balance,
      }
    },
    enabled: isGlvVaultDeployed(vault),
    staleTime: 30_000,
    refetchInterval: 30_000,
  })
}

/** Live TVL and wallet balance for one GLV vault, by vault id. */
export function useGLVVaultData(vaultId: string) {
  const account = useConnectedAccount()
  const vault = GLV_VAULTS.find((entry) => entry.id === vaultId) ?? {
    id: vaultId,
    address: null,
    name: "GLV",
    displayPair: "",
    underlyingPools: [],
  }
  return useQuery(glvVaultDataQuery(vault, account))
}
