import { useCallback, useRef, useState } from "react"
import { toast } from "@workspace/ui/components/toast"
import { useQueryClient } from "@tanstack/react-query"
import { FAUCET_TOKENS } from "../data/tokens"
import type { FaucetTokenConfig } from "../data/tokens"
import { createFaucetClient } from "../lib/clients"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import { walletKit } from "@/features/wallet/lib/wallet-kit"
import { sendAndPoll } from "@/lib/tx-builder"
import { explorerTxUrl } from "@/app/config/network"
import { queryKeys } from "@/shared/lib/query-keys"
import { parseSorobanError } from "@/lib/contracts"
import { externalLinkProps } from "@/shared/lib/external-link"

function collectErrorStrings(error: unknown, seen = new Set<unknown>()): Array<string> {
  if (error === null || error === undefined || seen.has(error)) return []
  if (typeof error === "string") return [error]
  if (typeof error === "number" || typeof error === "boolean") return [String(error)]
  if (typeof error !== "object") return []

  seen.add(error)
  const parts: Array<string> = []
  const record = error as Record<string, unknown>

  if (error instanceof Error && error.message) {
    parts.push(error.message)
  }
  for (const key of ["message", "error", "details", "reason"]) {
    const val = record[key]
    if (typeof val === "string") parts.push(val)
    else if (val && typeof val === "object") parts.push(...collectErrorStrings(val, seen))
  }
  if ("cause" in record && record.cause !== undefined) {
    parts.push(...collectErrorStrings(record.cause, seen))
  }
  if ("simulation" in record && record.simulation !== undefined) {
    parts.push(...collectErrorStrings(record.simulation, seen))
  }
  if ("simulationResponse" in record && record.simulationResponse !== undefined) {
    parts.push(...collectErrorStrings(record.simulationResponse, seen))
  }

  return parts
}

function hasClaimTooSoonCode(error: unknown, seen = new Set<unknown>()): boolean {
  if (!error || typeof error !== "object" || seen.has(error)) return false
  seen.add(error)
  const record = error as Record<string, unknown>
  for (const key of ["code", "errorCode", "contractError"]) {
    if (record[key] === 6 || record[key] === "6") return true
  }
  for (const key of ["cause", "error", "simulation", "simulationResponse"]) {
    if (key in record && hasClaimTooSoonCode(record[key], seen)) return true
  }
  return false
}

export function isClaimTooSoonError(error: unknown): boolean {
  if (hasClaimTooSoonCode(error)) return true
  const combined = [String(error), ...collectErrorStrings(error)].join(" ")
  const lower = combined.toLowerCase()
  return (
    lower.includes("claimtoosoon") ||
    lower.includes("claim_too_soon") ||
    // contract error code 6 may appear as '#6' or 'Error(Contract, #6)'
    /error\(contract,\s*#?6\)/i.test(combined)
  )
}

export function formatClaimError(error: unknown, tokens: Array<FaucetTokenConfig>): string {
  if (isClaimTooSoonError(error)) {
    if (tokens.length === 1) {
      return `Cooldown active for ${tokens[0].symbol} — please wait before claiming again.`
    }
    if (tokens.length > 1) {
      const symbols = tokens.map((token) => token.symbol).join(", ")
      return `Cooldown active for ${symbols} — please wait before claiming again.`
    }
    return "Cooldown active — please wait before claiming again."
  }
  return parseSorobanError(error)
}

export function useClaim() {
  const address = useWalletStore((state) => state.address)
  const isConnected = useWalletStore((state) => state.status === "connected")
  const queryClient = useQueryClient()
  const [pendingTokens, setPendingTokens] = useState<Set<string>>(new Set())
  const [isBulkPending, setIsBulkPending] = useState(false)
  const isClaimingRef = useRef(false)

  const claimOne = useCallback(
    async (tokenId: string) => {
      if (!address || !isConnected) return
      if (isClaimingRef.current) return

      isClaimingRef.current = true
      setPendingTokens((prev) => {
        const next = new Set(prev)
        next.add(tokenId)
        return next
      })

      const toastId = toast.loading("Claiming test token…")

      try {
        const faucet = createFaucetClient(address)
        const tx = await faucet.claim_many({
          account: address,
          tokens: [tokenId],
        })

        const unsignedXdr = tx.toXDR()
        const { signedTxXdr } = await walletKit.signTransaction(unsignedXdr)
        const signedXdr = signedTxXdr
        const { hash } = await sendAndPoll(signedXdr)

        // Refresh balances after a successful claim
        await queryClient.invalidateQueries({ queryKey: queryKeys.faucet.data(address) })

        toast.success("Test token claimed!", {
          id: toastId,
          description: (
            <a
              href={explorerTxUrl(hash)}
              {...externalLinkProps}
              className="text-xs text-primary hover:underline"
            >
              View transaction →
            </a>
          ),
        })
      } catch (error) {
        const affected = FAUCET_TOKENS.filter((t) => t.contractId === tokenId)
        toast.error(formatClaimError(error, affected), { id: toastId })
      } finally {
        setPendingTokens((prev) => {
          const next = new Set(prev)
          next.delete(tokenId)
          return next
        })
        isClaimingRef.current = false
      }
    },
    [address, isConnected, queryClient],
  )

  const claimAll = useCallback(
    async () => {
      if (!address || !isConnected) return
      if (isClaimingRef.current) return

      isClaimingRef.current = true
      setIsBulkPending(true)

      const tokenIds = FAUCET_TOKENS.map((t) => t.contractId)
      const toastId = toast.loading("Claiming test tokens…")

      try {
        const faucet = createFaucetClient(address)
        const tx = await faucet.claim_many({
          account: address,
          tokens: tokenIds,
        })

        const unsignedXdr = tx.toXDR()
        const { signedTxXdr } = await walletKit.signTransaction(unsignedXdr)
        const signedXdr = signedTxXdr
        const { hash } = await sendAndPoll(signedXdr)

        // Refresh balances after a successful claim
        await queryClient.invalidateQueries({ queryKey: queryKeys.faucet.data(address) })

        toast.success("Test tokens claimed!", {
          id: toastId,
          description: (
            <a
              href={explorerTxUrl(hash)}
              {...externalLinkProps}
              className="text-xs text-primary hover:underline"
            >
              View transaction →
            </a>
          ),
        })
      } catch (error) {
        toast.error(formatClaimError(error, FAUCET_TOKENS), { id: toastId })
      } finally {
        setIsBulkPending(false)
        isClaimingRef.current = false
      }
    },
    [address, isConnected, queryClient],
  )

  return { claimOne, claimAll, pendingTokens, isBulkPending }
}
