import { xdr } from "@stellar/stellar-sdk/minimal"

const CODE_LENGTH = 32
const SUPPORTED_CODE_LENGTH = { min: 3, max: 20 } as const

export function normalizeReferralCode(code: string): string {
  const normalized = code.normalize("NFC").toUpperCase().trim()
  if (normalized.length < SUPPORTED_CODE_LENGTH.min) {
    throw new Error("Referral code must contain at least 3 characters")
  }
  if (normalized.length > SUPPORTED_CODE_LENGTH.max) {
    throw new Error("Referral code must contain at most 20 characters")
  }
  if (!/^[A-Z0-9_]+$/.test(normalized)) {
    throw new Error("Referral codes may only contain letters, numbers, and underscores")
  }
  return normalized
}

export function referralCodeToScVal(code: string): xdr.ScVal {
  const normalized = normalizeReferralCode(code)
  const encoded = Buffer.from(normalized, "utf8")
  if (encoded.length > CODE_LENGTH) {
    throw new Error("Normalized referral code exceeds the 32-byte contract buffer")
  }
  const bytes = Buffer.alloc(CODE_LENGTH, 0)
  encoded.copy(bytes)
  return xdr.ScVal.scvBytes(bytes)
}

export function scValToReferralCode(value: unknown): string | null {
  if (!value) return null

  if (value instanceof Uint8Array) {
    const text = Buffer.from(value).toString("utf8").replace(/\0+$/g, "").trim()
    return text.length > 0 ? text : null
  }

  if (typeof value === "string") {
    const trimmed = value.replace(/\0+$/g, "").trim()
    return trimmed.length > 0 ? trimmed : null
  }

  if (typeof value === "object" && value !== null && "code" in value) {
    return scValToReferralCode((value as { code: unknown }).code)
  }

  return null
}

export const AFFILIATE_CODE_STORAGE_KEY = "so4-affiliate-code"
export const REFERRAL_PROMPT_STORAGE_KEY = "so4-referral-prompt-done"
export const REFERRAL_CODE_STORAGE_KEY = "so4-referral-code"

export function affiliateCodeStorageKey(account: string): string {
  return `${AFFILIATE_CODE_STORAGE_KEY}:${account}`
}

export function saveReferralCode(code: string): void {
  if (typeof window === "undefined") return
  localStorage.setItem(REFERRAL_CODE_STORAGE_KEY, code.toUpperCase().trim())
}

export function readStoredReferralCode(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(REFERRAL_CODE_STORAGE_KEY)
}

export function referralPromptStorageKey(account: string): string {
  return `${REFERRAL_PROMPT_STORAGE_KEY}:${account}`
}
