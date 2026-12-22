---
type: fixed
area: trade
pr: 1170
breaking: false
---

The order book and trades tape now keep refreshing when the live market feed slows down: the REST polling fallback waits for each cycle to settle before starting the next, cancels requests that hang, and discards late responses so recovered live data is never overwritten.
