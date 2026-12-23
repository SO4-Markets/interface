---
type: fixed
area: wallet
pr: 1259
breaking: false
---

Transaction confirmation polling now respects deadlines and caller cancellation, and retry backoff cleans up settled waits and rejects invalid budgets.
