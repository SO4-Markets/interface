// #1169: depth frames are validated row by row, and atomically, before either
// side of the book is touched. These tests drive the real subscription through
// a fake WebSocket (no network): the REST snapshot is a stubbed `fetch`.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  isValidDepthMsg,
  isValidDepthRow,
  marketSubscriptionManager,
} from "./market-data-stream"

const SYMBOL = "DEPTHVALIDATION"

class FakeWebSocket {
  static OPEN = 1
  static instances: Array<FakeWebSocket> = []
  readyState = 1
  onopen: (() => void) | null = null
  onmessage: ((evt: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: (() => void) | null = null
  constructor(public url: string) {
    FakeWebSocket.instances.push(this)
  }
  send() {}
  close() {
    this.readyState = 3
  }
  open() {
    this.onopen?.()
  }
  frame(payload: unknown) {
    this.onmessage?.({ data: JSON.stringify(payload) })
  }
}

const snapshotBody = (overrides: Record<string, unknown> = {}) => ({
  lastUpdateId: 100,
  bids: [["99.00", "1"], ["98.00", "2"]],
  asks: [["101.00", "1"], ["102.00", "2"]],
  ...overrides,
})

const stubSnapshot = (body: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, json: async () => body })),
  )

const delta = (u: number, b: Array<unknown>, a: Array<unknown>) => ({ e: "depthUpdate", u, b, a })

let unsubscribe: (() => void) | null = null

async function connectedFeed() {
  stubSnapshot(snapshotBody())
  const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
  unsubscribe = shared.subscribeBook(() => {})
  const ws = FakeWebSocket.instances.at(-1)!
  ws.open()
  await vi.waitFor(() => expect(shared.getBookState().bids.length).toBeGreaterThan(0))
  return { shared, ws }
}

const prices = (side: Array<{ price: number }>) => side.map((l) => l.price)

beforeEach(() => {
  FakeWebSocket.instances = []
  vi.stubGlobal("WebSocket", FakeWebSocket)
})

afterEach(() => {
  unsubscribe?.()
  unsubscribe = null
  marketSubscriptionManager.removeInstance(SYMBOL)
  vi.unstubAllGlobals()
})

describe("isValidDepthRow", () => {
  it.each([
    [["99.5", "1.25"]],
    [["0.0001", "0"]], // zero size deletes a level
    [["100", "0.00000000"]],
  ])("accepts %j", (row) => {
    expect(isValidDepthRow(row)).toBe(true)
  })

  it.each([
    [null],
    ["99,1"],
    [[]],
    [["99"]], // truncated
    [["99", "1", "x"]],
    [[99, "1"]], // number, not string
    [["99", 1]],
    [["0", "1"]], // price must be above zero
    [["-1", "1"]],
    [["99", "-1"]], // negative size
    [["NaN", "1"]],
    [["99", "NaN"]],
    [["Infinity", "1"]],
    [["99abc", "1"]], // trailing junk parseFloat would accept
    [["99", "1abc"]],
    [["1e3", "1"]],
    [[" 99", "1"]],
    [["", "1"]],
  ])("rejects %j", (row) => {
    expect(isValidDepthRow(row)).toBe(false)
  })
})

describe("isValidDepthMsg", () => {
  it("needs a finite revision and fully valid rows on both sides", () => {
    expect(isValidDepthMsg(delta(5, [["99", "1"]], [["101", "0"]]))).toBe(true)
    expect(isValidDepthMsg(delta(5, [["99", "1"]], [["101", "x"]]))).toBe(false)
    expect(isValidDepthMsg({ ...delta(5, [], []), u: Number.NaN })).toBe(false)
    expect(isValidDepthMsg({ b: [], a: [] })).toBe(false)
  })
})

describe("live depth handling", () => {
  it("rejects a frame with valid bids and a bad ask without changing either side", async () => {
    const { shared, ws } = await connectedFeed()
    const before = shared.getBookState()

    for (const badAsk of [["101.5"], ["101.5", "-2"], ["NaN", "1"], ["101.5", "1junk"]]) {
      ws.frame(delta(101, [["99.00", "7"]], [badAsk]))
    }

    const after = shared.getBookState()
    expect(prices(after.bids)).toEqual(prices(before.bids))
    expect(after.bids[0].size).toBe(before.bids[0].size)
    expect(prices(after.asks)).toEqual(prices(before.asks))
  })

  it("counts every rejected frame toward degraded health", async () => {
    const { shared, ws } = await connectedFeed()
    expect(shared.getFreshness().reason).not.toBe("malformed-updates")
    for (let i = 0; i < 3; i++) ws.frame(delta(101 + i, [["99.00", "7"]], [["bad", "1"]]))
    expect(shared.getFreshness()).toMatchObject({ state: "stale", reason: "malformed-updates" })
  })

  it("still applies the next valid frame, including a zero-size delete", async () => {
    const { shared, ws } = await connectedFeed()
    ws.frame(delta(101, [["99.00", "7"]], [["bad", "1"]])) // rejected whole
    ws.frame(delta(102, [["99.00", "0"]], [["101.00", "0"]])) // valid deletes
    const book = shared.getBookState()
    expect(prices(book.bids)).toEqual([98])
    expect(prices(book.asks)).toEqual([102])
  })
})

describe("snapshot validation", () => {
  it.each([
    null,
    snapshotBody({ lastUpdateId: "100" }),
    snapshotBody({ bids: null }),
  ])("rejects malformed snapshot payload %j", async (body) => {
    stubSnapshot(body)
    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubscribe = shared.subscribeBook(() => {})
    FakeWebSocket.instances.at(-1)!.open()
    await vi.waitFor(() => expect(shared.getBookState().status).toBe("error"))
    expect(shared.getBookState().bids).toEqual([])
    expect(shared.getBookState().asks).toEqual([])
  })

  it("rejects a snapshot with a bad row and leaves the book empty and counted", async () => {
    stubSnapshot(snapshotBody({ asks: [["101.00", "1"], ["102.00"]] }))
    const shared = marketSubscriptionManager.getOrCreate(SYMBOL)
    unsubscribe = shared.subscribeBook(() => {})
    FakeWebSocket.instances.at(-1)!.open()
    await vi.waitFor(() => expect(shared.getBookState().status).toBe("error"))
    expect(shared.getBookState().bids).toEqual([])
    expect(shared.getBookState().asks).toEqual([])
  })
})
