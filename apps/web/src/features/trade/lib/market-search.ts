type MarketSearchOpener = () => void

let opener: MarketSearchOpener | null = null

export function registerMarketSearchOpener(next: MarketSearchOpener): () => void {
  opener = next
  return () => {
    if (opener === next) opener = null
  }
}

export function openMarketSearch(): void {
  opener?.()
}
