---
type: fixed
area: trade
pr: 1171
breaking: false
---

The order book and trades panel now share their first snapshot instead of each fetching it, so mounting several readers together issues a single request, an illiquid market no longer refetches an empty trades tape, and a reconnect always shows the freshest book.
