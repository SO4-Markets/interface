// #1170: the REST polling fallback must not stack overlapping requests when the
// feed slows down. These tests drive the real subscription through a fake
// WebSocket and a stubbed `fetch` (no network): the socket never opens, so the
// connect timeout escalates the feed into polling.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  FALLBACK_POLL_INTERVAL_MS,
  FALLBACK_POLL_REQUEST_TIMEOUT_MS,
  WS_CONNECT_TIMEOUT_MS,
  marketSubscriptionManager,
} from "./market-data-stream"

const SYMBOL = "POLLINGTEST"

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
  // Test helper: simulate a successful connection (recovery).
  open() {
    this.onopen?.()
  }
}

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  })

const snapshot = (lastUpdateId: number, bid: string, ask: string) => ({
  lastUpdateId,
  bids: [[bid, "1"]],
  asks: [[ask, "1"]],
})

let unsubs: Array<() => void> = []

beforeEach(() => {
  FakeWebSocket.instances = []
  vi.stubGlobal("WebSocket", FakeWebSocket)
  vi.useFakeTimers()
})

afterEach(() => {
  for (const unsub of unsubs) unsub()
  unsubs = []
  marketSubscriptionManager.removeInstance(SYMBOL)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("#1170: polling does not overlap slow requests", () => {
  it("holds at most one request in flight per resource when a poll outlives two intervals", async () => {
    const calls: Array<string> = []
    const never = new Promise<Response>(() => {})
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        calls.push(String(url))
        return never
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeBook(() => {}))
    unsubs.push(shared.subscribeTrades(() => {}))

    // The socket never opens — the connect timeout escalates to polling.
    await vi.advanceTimersByTimeAsync(WS_CONNECT_TIMEOUT_MS)

    const count = (needle: string) => calls.filter((u) => u.includes(needle)).length
    // One initial snapshot per resource, plus exactly one polling request each.
    expect(count("/api/v3/depth")).toBe(2)
    expect(count("/api/v3/trades")).toBe(2)

    // Two whole intervals pass with both requests still unanswered...
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_INTERVAL_MS * 2)

    // ...and the next cycle has not been scheduled: no second poll against
    // either resource while the first is still in flight.
    expect(count("/api/v3/depth")).toBe(2)
    expect(count("/api/v3/trades")).toBe(2)
  })

  it("cancels a hung request after the bound so the fallback feed resumes", async () => {
    const signals: Array<AbortSignal> = []
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, opts?: { signal?: AbortSignal }) => {
        const signal = opts?.signal
        if (signal) signals.push(signal)
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          )
        })
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeBook(() => {}))
    await vi.advanceTimersByTimeAsync(WS_CONNECT_TIMEOUT_MS)

    const pollSignal = signals.at(-1)!
    expect(pollSignal.aborted).toBe(false)

    // The hung request is bounded: it is aborted once the timeout elapses.
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_REQUEST_TIMEOUT_MS + 1)
    expect(pollSignal.aborted).toBe(true)

    // The cycle settles on the abort and a fresh one is scheduled.
    const afterAbort = signals.length
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_INTERVAL_MS)
    expect(signals.length).toBeGreaterThan(afterAbort)
  })

  it("a late poll response cannot overwrite the book once the socket recovers", async () => {
    let depthIndex = 0
    let resolveLate: (res: Response) => void = () => {}
    const late = new Promise<Response>((resolve) => {
      resolveLate = resolve
    })

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (!String(url).includes("/api/v3/depth")) throw new Error(`unexpected fetch ${url}`)
        depthIndex++
        if (depthIndex === 1) return Promise.resolve(ok(snapshot(100, "99.00", "101.00")))
        if (depthIndex === 2) return late // the held polling request
        return Promise.resolve(ok(snapshot(500, "55.00", "56.00"))) // recovered refetch
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeBook(() => {}))
    await vi.advanceTimersByTimeAsync(0) // let the initial snapshot apply
    expect(shared.getBookState().bids[0]?.price).toBe(99)

    await vi.advanceTimersByTimeAsync(WS_CONNECT_TIMEOUT_MS) // polling: request #2 held
    expect(depthIndex).toBe(2)

    // The socket recovers: polling is aborted and a fresh snapshot is fetched.
    FakeWebSocket.instances.at(-1)!.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(depthIndex).toBe(3)
    expect(shared.getBookState().bids[0]?.price).toBe(55)

    // The old poll response finally lands — it must be ignored, not applied.
    resolveLate(ok(snapshot(1, "777.00", "778.00")))
    await vi.advanceTimersByTimeAsync(0)
    expect(shared.getBookState().bids[0]?.price).toBe(55)

    // And polling stays stopped after recovery.
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_INTERVAL_MS * 3)
    expect(depthIndex).toBe(3)
  })

  it("does no polling work after teardown and aborts the request in flight", async () => {
    const calls: Array<string> = []
    const signals: Array<AbortSignal> = []
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, opts?: { signal?: AbortSignal }) => {
        calls.push(String(url))
        const signal = opts?.signal
        if (signal) signals.push(signal)
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          )
        })
      }),
    )

    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubs.push(shared.subscribeBook(() => {}))
    await vi.advanceTimersByTimeAsync(WS_CONNECT_TIMEOUT_MS)

    const pollSignal = signals.at(-1)!
    const before = calls.length

    shared.destroy()

    expect(pollSignal.aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_INTERVAL_MS * 5)
    expect(calls.length).toBe(before)
  })
})
