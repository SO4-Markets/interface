---
type: fix
---

- **Earn (#1210)**: Verified `DiscoverTab` sorts by the same live `useEarnPoolMetrics` APY/TVL values displayed, keeping unknowns last with stable tie-breaking across All/GLV/GM filters.
- **Referrals (#1205)**: Normalized executed order statuses (case-insensitive), deduplicated order IDs, and propagated `hasIncompleteData` / `invalidOrderIds` on malformed `sizeDeltaUsd` values without discarding valid `BigInt` sums.
- **Referrals (#1204)**: Added `sessionStorage` and in-memory `Map` fallbacks with code revalidation when `localStorage` is blocked or throws quota errors.
- **Referrals (#1203)**: Scoped `ApplyReferralCodePrompt` transient state (`code`, `error`, `pending`, `dismissed`) to the active wallet and ignored late async completions from previous accounts.
