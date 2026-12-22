/**
 * apps/web/src/app/config/env.ts
 *
 * Single source of truth for every VITE_ environment variable.
 * Evaluated at module-load time — every missing or invalid var is reported
 * before any component renders, so mis-configured deployments fail loudly.
 *
 * Usage:
 *   import { ENV } from "@/app/config/env"
 *   console.log(ENV.NETWORK)                   // "testnet" | "mainnet"
 *   console.log(ENV.RPC_URL)                   // RPC URL endpoint
 */

import zod from "zod"
import type { infer as ZodInfer, input as ZodInput } from "zod"

const z = zod

// ─────────────────────────────────────────────────────────────────────────────
// Schema
// ─────────────────────────────────────────────────────────────────────────────

const rawEnvSchema = z.object({
  VITE_NETWORK: z.enum(["testnet", "mainnet"]),
  VITE_RPC_URL: z.string().min(1),
  VITE_HORIZON_URL: z.string().min(1),
  VITE_ORACLE_URL: z.string().default("https://arbitrum-api.gmxinfra.io"),
  VITE_PYTH_HERMES_URL: z.string().default("/api/pyth"),
  VITE_INDEXER_GRAPHQL_URL: z.string().default(""),
})

type RawEnvKey = keyof ZodInput<typeof rawEnvSchema>

const rawEnv: Record<RawEnvKey, string | undefined> = {
  VITE_NETWORK: import.meta.env.VITE_NETWORK,
  VITE_RPC_URL: import.meta.env.VITE_RPC_URL,
  VITE_HORIZON_URL: import.meta.env.VITE_HORIZON_URL,
  VITE_ORACLE_URL: import.meta.env.VITE_ORACLE_URL,
  VITE_PYTH_HERMES_URL: import.meta.env.VITE_PYTH_HERMES_URL,
  VITE_INDEXER_GRAPHQL_URL: import.meta.env.VITE_INDEXER_GRAPHQL_URL,
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type Network = ZodInfer<typeof rawEnvSchema>["VITE_NETWORK"]

export type Env = {
  NETWORK: Network
  RPC_URL: string
  HORIZON_URL: string
  ORACLE_URL: string
  PYTH_HERMES_URL: string
  INDEXER_GRAPHQL_URL?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// ENV — validated once at startup
// ─────────────────────────────────────────────────────────────────────────────

const parsed = rawEnvSchema.safeParse(rawEnv)

if (!parsed.success) {
  const missing = new Set<string>()
  const invalid: Array<string> = []

  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0])
    const value = rawEnv[key as RawEnvKey]
    if (!value) {
      missing.add(key)
    } else {
      invalid.push(`${key}: ${issue.message}`)
    }
  }

  const messages: Array<string> = []
  if (missing.size > 0) {
    const keys = [...missing]
    messages.push(
      keys.length === 1
        ? `Missing env var: ${keys[0]}`
        : `Missing env vars: ${keys.join(", ")}`,
    )
  }
  if (invalid.length > 0) {
    messages.push(`Invalid env vars: ${invalid.join("; ")}`)
  }

  throw new Error(messages.join(". "))
}

const env = parsed.data

export const ENV: Env = {
  NETWORK: env.VITE_NETWORK,
  RPC_URL: env.VITE_RPC_URL,
  HORIZON_URL: env.VITE_HORIZON_URL,
  ORACLE_URL: env.VITE_ORACLE_URL,
  PYTH_HERMES_URL: env.VITE_PYTH_HERMES_URL,
  INDEXER_GRAPHQL_URL: env.VITE_INDEXER_GRAPHQL_URL,
}
