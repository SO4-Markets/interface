import { TransactionBuilder } from "@stellar/stellar-sdk/minimal"
import { GlvRouterClient, parseSorobanError } from "@workspace/contracts"
import type { Transaction } from "@stellar/stellar-sdk/minimal"
import type {
  GlvCreateDepositParams as GeneratedCreateDepositParams,
  GlvCreateWithdrawalParams as GeneratedCreateWithdrawalParams,
  GlvInfo,
} from "@workspace/contracts"

import { prepareAndSign } from "@/lib/soroban/tx-builder"
import { getQueryClient } from "@/app/providers/QueryProvider"
import { requireFeatureContract } from "@/app/config/features"
import { NETWORK } from "@/app/config/network"
import { queryKeys } from "@/shared/lib/query-keys"
import { submitTx } from "@/shared/hooks/useTxSubmit"
import { walletKit } from "@/features/wallet/lib/wallet-kit"

const CHAIN_ID = NETWORK.name

let glvClient: GlvRouterClient | null = null

function getGlvClient(): GlvRouterClient {
  glvClient ??= new GlvRouterClient({
    contractId: requireFeatureContract("glv"),
    networkPassphrase: NETWORK.networkPassphrase,
    rpcUrl: NETWORK.rpcUrl,
  })

  return glvClient
}

function parseTransactionXdr(xdr: string): Transaction {
  return TransactionBuilder.fromXDR(xdr, NETWORK.networkPassphrase) as Transaction
}

export type CreateDepositParams = GeneratedCreateDepositParams
export type CreateWithdrawalParams = GeneratedCreateWithdrawalParams

function isValidAccount(account: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(account)
}

export async function createDeposit(params: CreateDepositParams): Promise<string> {
  if (!isValidAccount(params.account)) {
    throw new Error("Connect your wallet before creating a GLV deposit.")
  }

  return submitTx(
    async () => {
      const tx = parseTransactionXdr(await getGlvClient().createDeposit(params))
      return prepareAndSign(tx, walletKit, NETWORK.networkPassphrase)
    },
    {
      loadingMessage: "Submitting GLV deposit...",
      successMessage: "GLV deposit submitted successfully.",
      successDescription: (hash) => `Tx: ${hash.slice(0, 8)}...`,
      onSuccess: () => {
        getQueryClient().invalidateQueries({ queryKey: queryKeys.wallet.tokenBalances(params.account, CHAIN_ID) })
        getQueryClient().invalidateQueries({ queryKey: queryKeys.wallet.tokenBalances(params.account) })
        getQueryClient().invalidateQueries({ queryKey: queryKeys.earn.glvVaultData(params.glvAddress, params.account) })
      },
      onError: parseSorobanError,
    },
  )
}

export async function createWithdrawal(params: CreateWithdrawalParams): Promise<string> {
  if (!isValidAccount(params.account)) {
    throw new Error("Connect your wallet before creating a GLV withdrawal.")
  }

  return submitTx(
    async () => {
      const tx = parseTransactionXdr(await getGlvClient().createWithdrawal(params))
      return prepareAndSign(tx, walletKit, NETWORK.networkPassphrase)
    },
    {
      loadingMessage: "Submitting GLV withdrawal...",
      successMessage: "GLV withdrawal submitted successfully.",
      successDescription: (hash) => `Tx: ${hash.slice(0, 8)}...`,
      onSuccess: () => {
        getQueryClient().invalidateQueries({ queryKey: queryKeys.wallet.tokenBalances(params.account, CHAIN_ID) })
        getQueryClient().invalidateQueries({ queryKey: queryKeys.wallet.tokenBalances(params.account) })
        getQueryClient().invalidateQueries({ queryKey: queryKeys.earn.glvVaultData(params.glvAddress, params.account) })
      },
      onError: parseSorobanError,
    },
  )
}

export async function getGlvInfo(glvAddress: string): Promise<GlvInfo> {
  return getGlvClient().getGlvInfo(glvAddress)
}
