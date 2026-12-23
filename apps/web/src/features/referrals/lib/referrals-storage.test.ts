import { afterEach, describe, expect, it, vi } from "vitest"
import {
  readStoredReferralCode,
  saveReferralCode,
} from "../../../../../packages/contracts/src/soroban/referral-code"
import {
  hasCompletedReferralPrompt,
  markReferralPromptComplete,
  readStoredAffiliateCode,
} from "./referrals"

describe("referral storage fallback when localStorage is blocked (issue 1204)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("handles throwing localStorage.getItem and setItem without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError")
    })

    expect(() => saveReferralCode("valid_code")).not.toThrow()
    expect(readStoredReferralCode()).toBe("VALID_CODE")

    const accountA = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
    expect(hasCompletedReferralPrompt(accountA)).toBe(false)
    expect(() => markReferralPromptComplete(accountA)).not.toThrow()
    expect(hasCompletedReferralPrompt(accountA)).toBe(true)
    expect(readStoredAffiliateCode(accountA)).toBeNull()
  })

  it("ignores invalid referral codes when saving or reading", () => {
    saveReferralCode("ab") // too short (< 3)
    saveReferralCode("bad!code") // invalid chars
    expect(readStoredReferralCode()).not.toBe("AB")
    expect(readStoredReferralCode()).not.toBe("BAD!CODE")
  })
})
