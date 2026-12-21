// #1171: the initial REST snapshots are shared, not duplicated, across readers.
//
// Both the order-book panel and the freshness hook subscribe to the book, and
// either can mount while a snapshot is still loading. The trades path used to
// judge "already loaded" by the current array length, so an empty (illiquid)
// tape was refetched on every subscription.
//
// These tests drive the real subscription through a fake WebSocket and a
// stubbed `fetch` (no network): the socket is not opened unless a test needs it,
// and `fetch` returns held promises so the mount/coalesce timing is explicit.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { marketSubscriptionManager } from "./market-data-stream"

const SYMBOL = "COALESCETEST"

class FakeWebSocket {
  static OPEN = 1
  static instances: Array<FakeWebSocket> = []
  readyState = 1
  onopen: (() => void) | null = null
  onmessage: ((evt: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: (() => void) | null = null
  sent: Array<string> = []

  constructor(public url: string) {
    FakeWebSocket.instances.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {
    this.readyState = 3
  }
  // Test helpers
  open() {
    this.onopen?.()
  }
  frame(payload: unknown) {
    this.onmessage?.({ data: JSON.stringify(payload) })
  }
}

type Deferred = { promise: Promise<unknown>; resolve: (value: unknown) => void }

function deferred(): Deferred {
  let resolve: (value: unknown) => void = () => {}
  const promise = new Promise<unknown>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body })
const snapshot = (lastUpdateId: number, bid: string, ask: string) => ({
  lastUpdateId,
  bids: [[bid, "1"]],
  asks: [[ask, "1"]],
})
const trade = (id: number) => ({
  id,
  price: "100.00",
  qty: "1.0",
  time: 1_700_000_000_000,
  isBuyerMaker: false,
})
const deltaFrame = (u: number) => ({ e: "depthUpdate", E: Date.now(), u, b: [["99.00", "2"]], a: [] })

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const countCalls = (calls: Array<string>, needle: string) =>
  calls.filter((u) => u.includes(needle)).length

let unsubs: Array<() => void> = []

beforeEach(() => {
  FakeWebSocket.instances = []
  vi.stubGlobal("WebSocket", FakeWebSocket)
})

afterEach(() => {
  for (const unsub of unsubs) unsub()
  unsubs = []
  marketSubscriptionManager.removeInstance(SYMBOL)
  vi.unstubAllGlobals()
})

describe("#1171: initial snapshots are shared across subscribers", () => {
  it("issues one depth and one trades request when readers mount before the fetch resolves", async () => {
    const calls: Array<string> = []
    const depthRes = deferred()
    const tradesRes = deferred()
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        calls.push(String(url))
        if (String(url).includes("/api/v3/depth")) return depthRes.promise
        if (String(url).includes("/api/v3/trades")) return tradesRes.promise
        return Promise.reject(new Error(`unexpected fetch ${url}`))
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    // Two depth readers — the order-book panel and the freshness hook — plus a
    // trades reader, all mounting before any fetch has resolved.
    unsubs.push(shared.subscribeBook(() => {}))
    unsubs.push(shared.subscribeBook(() => {}))
    unsubs.push(shared.subscribeTrades(() => {}))

    expect(countCalls(calls, "/api/v3/depth")).toBe(1)
    expect(countCalls(calls, "/api/v3/trades")).toBe(1)

    depthRes.resolve(ok(snapshot(100, "99.00", "101.00")))
    tradesRes.resolve(ok([trade(1)]))
    await vi.waitFor(() => expect(shared.getBookState().bids.length).toBeGreaterThan(0))
    await vi.waitFor(() => expect(shared.getTradesResult().trades.length).toBeGreaterThan(0))

    // Joining an in-flight request does not start a second one.
    expect(countCalls(calls, "/api/v3/depth")).toBe(1)
    expect(countCalls(calls, "/api/v3/trades")).toBe(1)
  })

  it("does not refetch an empty trades tape on a later subscriber", async () => {
    const calls: Array<string> = []
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        calls.push(String(url))
        return Promise.resolve(ok(url.includes("/api/v3/trades") ? [] : snapshot(100, "99.00", "101.00")))
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeTrades(() => {}))
    await vi.waitFor(() => expect(countCalls(calls, "/api/v3/trades")).toBe(1))
    // The snapshot is applied and marked loaded even though the tape is empty.
    await flush()

    unsubs.push(shared.subscribeTrades(() => {}))
    await flush()

    // An illiquid, empty tape is loaded — not "not yet loaded" — so no refetch.
    expect(countCalls(calls, "/api/v3/trades")).toBe(1)
  })

  it("cleans up one reader without disturbing the other", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(ok(snapshot(100, "99.00", "101.00")))),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    let bookA = 0
    let bookB = 0
    const unsubA = shared.subscribeBook(() => {
      bookA++
    })
    const unsubB = shared.subscribeBook(() => {
      bookB++
    })
    unsubs.push(unsubA, unsubB)
    await vi.waitFor(() => expect(shared.getBookState().bids.length).toBeGreaterThan(0))

    const ws = FakeWebSocket.instances.at(-1)!
    const aBefore = bookA
    const bBefore = bookB

    // Unmounting one reader leaves the other (and the shared stream) alive.
    unsubA()
    expect(shared.totalConsumers()).toBe(1)

    ws.frame(deltaFrame(101))
    expect(bookB).toBeGreaterThan(bBefore)
    expect(bookA).toBe(aBefore)
  })

  it("releases the in-flight marker after a failure so the next subscriber retries once", async () => {
    let depthIndex = 0
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (!String(url).includes("/api/v3/depth")) {
          return Promise.reject(new Error(`unexpected fetch ${url}`))
        }
        depthIndex++
        if (depthIndex === 1) {
          return Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
        }
        return Promise.resolve(ok(snapshot(100, "99.00", "101.00")))
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeBook(() => {}))
    await vi.waitFor(() => expect(shared.getBookState().status).toBe("error"))
    expect(depthIndex).toBe(1)

    // The failed request released its marker, so a later reader retries — and
    // only once.
    unsubs.push(shared.subscribeBook(() => {}))
    await vi.waitFor(() => expect(shared.getBookState().bids.length).toBeGreaterThan(0))
    expect(depthIndex).toBe(2)
  })

  it("lets an explicit resync supersede an older in-flight snapshot", async () => {
    const first = deferred()
    let depthIndex = 0
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (!String(url).includes("/api/v3/depth")) {
          return Promise.reject(new Error(`unexpected fetch ${url}`))
        }
        depthIndex++
        if (depthIndex === 1) return first.promise
        return Promise.resolve(ok(snapshot(500, "55.00", "56.00")))
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeBook(() => {}))
    expect(depthIndex).toBe(1)

    // The socket opens: the reconnect resync supersedes the pending snapshot.
    const ws = FakeWebSocket.instances.at(-1)!
    ws.open()
    await vi.waitFor(() => expect(shared.getBookState().bids[0]?.price).toBe(55))
    expect(depthIndex).toBe(2)

    // The superseded response finally lands — it must not overwrite the newer book.
    first.resolve(ok(snapshot(1, "777.00", "778.00")))
    await flush()
    expect(shared.getBookState().bids[0]?.price).toBe(55)
  })
})
