import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, forwardRef } from "react"
import { registerMarketSearchOpener } from "../../lib/market-search"
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover"
import { activeQueryNetwork } from "../../lib/query-keys"
import { useTokenPrices } from "../../hooks/useTokenPrices"
import { usePriceDelta24h } from "../../hooks/usePriceDelta24h"
import { useMarkets } from "../../hooks/useMarkets"
import { readMarketLists, saveMarketLists } from "./market-lists"
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from "react"
import type { Market } from "../../hooks/useMarkets"
import { useWalletStore } from "@/features/wallet/store/wallet-store"
import { formatUsd } from "@/shared/lib/format"

type Props = {
  symbol: string | undefined
  onSelect: (indexTokenAddress: string) => void
}

export type MarketSelectorHandle = {
  open: () => void
}

function MarketRow({
  market,
  isActive,
  onSelect,
  id,
}: {
  market: Market
  isActive: boolean
  onSelect: () => void
  id: string
}) {
  const { getMidPrice } = useTokenPrices()
  const { data: delta } = usePriceDelta24h(market.indexTokenAddress)
  const price = getMidPrice(market.indexTokenAddress)
  const isPositive = (delta?.deltaPercentage ?? 0) > 0
  const isNegative = (delta?.deltaPercentage ?? 0) < 0

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLLIElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      onSelect()
    }
  }

  return (
    <li
      id={id}
      role="option"
      aria-selected={isActive}
      tabIndex={-1}
      className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-sm px-3 py-2 text-start text-sm transition-colors ${
        isActive ? "bg-accent/60" : "hover:bg-accent"
      }`}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      onMouseDown={(event) => event.preventDefault()}
    >
      <span
        title={market.name}
        className={`truncate font-medium ${isActive ? "text-foreground" : "text-foreground/80"}`}
      >
        {market.name}
      </span>
      <div className="flex items-center gap-3 text-right">
        <span className="font-mono text-xs text-foreground">
          {price > 0 ? formatUsd(price, { decimals: 4 }) : "—"}
        </span>
        <span
          className={`w-16 font-mono text-xs ${
            isPositive
              ? "text-long"
              : isNegative
                ? "text-short"
                : "text-muted-foreground"
          }`}
        >
          {delta?.deltaPercentageStr ?? "—"}
        </span>
      </div>
    </li>
  )
}

export const MarketSelector = forwardRef<MarketSelectorHandle, Props>(function MarketSelector({ symbol, onSelect }, ref) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const network = activeQueryNetwork()
  const [lists, setLists] = useState(() => readMarketLists(network))
  const [section, setSection] = useState<"All markets" | "Watchlist" | "Recent markets">("All markets")
  const [reorderFocus, setReorderFocus] = useState<"up" | "down" | null>(null)
  const connected = useWalletStore((state) => Boolean(state.address))
  function updateLists(next: typeof lists) {
    setLists(next)
    saveMarketLists(network, next)
  }
  const inputRef = useRef<HTMLInputElement>(null)
  const moveUpRef = useRef<HTMLButtonElement>(null)
  const moveDownRef = useRef<HTMLButtonElement>(null)
  const comboboxId = useId()
  const listboxId = `${comboboxId}-listbox`

  // The popover returns focus to its trigger on close.
  function closeAndRestoreFocus() {
    setOpen(false)
    setSearch("")
  }

  const { markets, isLoading, isError } = useMarkets()

  const activeMarket = markets.find((m) => m.indexTokenAddress === symbol)

  const orderedMarkets = useMemo(() => {
    const ids = section === "Watchlist" ? lists.watchlist : lists.recent
    const source = section === "All markets" ? markets :
      ids.flatMap((id) => markets.filter((market) => market.indexTokenAddress === id))
    const term = search.trim().toLowerCase()
    return source.filter((market) => !market.isDisabled &&
      (market.name.toLowerCase().includes(term) || market.indexTokenAddress.toLowerCase().includes(term)))
  }, [lists, markets, search, section])
  const highlighted = orderedMarkets.at(activeIndex)
  const watched = highlighted && lists.watchlist.includes(highlighted.indexTokenAddress)
  const watchlistIndex = highlighted
    ? lists.watchlist.indexOf(highlighted.indexTokenAddress)
    : -1

  const moveWatchlist = (delta: number) => {
    const id = highlighted?.indexTokenAddress
    const index = id ? lists.watchlist.indexOf(id) : -1
    const nextIndex = index + delta
    if (index < 0 || nextIndex < 0 || nextIndex >= lists.watchlist.length) return

    const watchlist = [...lists.watchlist]
    ;[watchlist[index], watchlist[nextIndex]] = [watchlist[nextIndex], watchlist[index]]
    updateLists({ ...lists, watchlist })

    const term = search.trim().toLowerCase()
    const visibleMarkets = watchlist.flatMap((marketId) => {
      const market = markets.find((item) => item.indexTokenAddress === marketId)
      return market && !market.isDisabled &&
        (market.name.toLowerCase().includes(term) || market.indexTokenAddress.toLowerCase().includes(term))
        ? [market]
        : []
    })
    setActiveIndex(visibleMarkets.findIndex((market) => market.indexTokenAddress === id))
    setReorderFocus(nextIndex === 0 ? "down" : nextIndex === watchlist.length - 1 ? "up" : delta < 0 ? "up" : "down")
  }

  useEffect(() => {
    if (!reorderFocus) return
    const target = reorderFocus === "up" ? moveUpRef.current : moveDownRef.current
    target?.focus()
    setReorderFocus(null)
  }, [lists.watchlist, reorderFocus])

  const selectMarket = (market: Market) => {
    updateLists({ ...lists, recent: [market.indexTokenAddress, ...lists.recent.filter((id) => id !== market.indexTokenAddress)].slice(0, 5) })
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (
      typeof document !== "undefined" &&
      "startViewTransition" in document &&
      !prefersReduced
    ) {
      document.startViewTransition(() => {
        onSelect(market.indexTokenAddress)
        closeAndRestoreFocus()
      })
    } else {
      onSelect(market.indexTokenAddress)
      closeAndRestoreFocus()
    }
  }

  const moveActive = (delta: number) => {
    if (orderedMarkets.length === 0) return
    setActiveIndex((current) => {
      const next = current + delta
      return Math.max(0, Math.min(next, orderedMarkets.length - 1))
    })
  }

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      moveActive(1)
    }

    if (event.key === "ArrowUp") {
      event.preventDefault()
      moveActive(-1)
    }

    if (event.key === "Home") {
      event.preventDefault()
      setActiveIndex(0)
    }

    if (event.key === "End") {
      event.preventDefault()
      setActiveIndex(orderedMarkets.length - 1)
    }

    if (event.key === "Enter") {
      event.preventDefault()
      const market = orderedMarkets.at(activeIndex)
      if (market) selectMarket(market)
    }
  }

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) setActiveIndex(Math.max(0, orderedMarkets.findIndex((market) => market.indexTokenAddress === symbol)))
    if (!next) setSearch("")
  }

  const openPicker = () => {
    handleOpenChange(true)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  useImperativeHandle(ref, () => ({ open: openPicker }))

  const openPickerRef = useRef(openPicker)
  openPickerRef.current = openPicker
  useEffect(() => registerMarketSearchOpener(() => openPickerRef.current()), [])

  const handleClear = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    onSelect("")
    setSearch("")
    setOpen(false)
  }

  return (
    <div className="relative inline-flex items-center gap-2">
     <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        data-tour-target="market-selector"
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        className="flex items-center gap-1.5 rounded-sm border border-border bg-background px-2 py-1 transition-colors duration-fast ease-spring-snappy hover:bg-accent"
      >
        <span
          data-slot="market-name"
          style={{ viewTransitionName: "market-selector-name" }}
          className="text-sm font-semibold text-foreground transition-[transform,opacity] duration-base ease-spring-smooth motion-reduce:transition-none"
        >
          {(activeMarket?.name ?? symbol) || "Select Market"}
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-muted-foreground transition-transform duration-fast ease-spring-snappy motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        initialFocus={inputRef}
        className="w-72 p-0"
      >
          <div className="p-2">
            <label
              htmlFor={`${comboboxId}-input`}
              className="sr-only"
              id={`${comboboxId}-label`}
            >
              Search markets
            </label>
            <input
              ref={inputRef}
              id={`${comboboxId}-input`}
              role="combobox"
              aria-labelledby={`${comboboxId}-label`}
              aria-expanded={open}
              aria-controls={listboxId}
              aria-activedescendant={
                orderedMarkets[activeIndex]?.address
                  ? `${comboboxId}-option-${orderedMarkets[activeIndex]?.address}`
                  : undefined
              }
              aria-autocomplete="list"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setActiveIndex(0) }}
              onKeyDown={handleInputKeyDown}
              placeholder="Search markets..."
              className="w-full rounded-sm bg-background px-2.5 py-1.5 text-xs text-foreground ring-1 ring-border outline-none placeholder:text-muted-foreground focus:ring-primary"
            />
          </div>
          <div role="group" aria-label="Market lists" className="flex flex-wrap gap-2 px-2">
            {(["All markets", "Watchlist", "Recent markets"] as const).map((name) =>
              <button type="button" key={name} aria-pressed={section === name} onClick={() => {
                setSection(name)
                setActiveIndex(0)
                inputRef.current?.focus()
              }}>{name}</button>)}
          </div>
          {!connected && <p className="px-2 text-xs text-muted-foreground">Wallet disconnected. Lists are saved on this device.</p>}
          {isLoading && <p role="status">Loading markets…</p>}
          {isError && <p role="status">Market updates unavailable.</p>}
          <ul
            className="max-h-72 overflow-y-auto overscroll-contain px-1 pb-1"
            role="listbox"
            id={listboxId}
            aria-labelledby={`${comboboxId}-label`}
          >
            {orderedMarkets.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                {search || section === "All markets" ? "No markets found" : section === "Watchlist" ? "Your watchlist is empty" : "No recent markets"}
              </li>
            ) : (
              orderedMarkets.map((market, index) => (
                <MarketRow
                  key={market.address}
                  id={`${comboboxId}-option-${market.address}`}
                  market={market}
                  isActive={index === activeIndex}
                  onSelect={() => selectMarket(market)}
                />
              ))
            )}
          </ul>
          {highlighted && <div className="flex items-center gap-1 px-3 py-2">
            {section === "Watchlist" && <>
              <button
                ref={moveUpRef}
                type="button"
                aria-label={`Move ${highlighted.name} up`}
                disabled={watchlistIndex <= 0}
                onClick={() => moveWatchlist(-1)}
                className="rounded-sm border border-border px-2 py-1 text-xs transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                Move up
              </button>
              <button
                ref={moveDownRef}
                type="button"
                aria-label={`Move ${highlighted.name} down`}
                disabled={watchlistIndex < 0 || watchlistIndex >= lists.watchlist.length - 1}
                onClick={() => moveWatchlist(1)}
                className="rounded-sm border border-border px-2 py-1 text-xs transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                Move down
              </button>
            </>}
            <button type="button" className="px-2 py-1 text-xs" onClick={() => {
              const id = highlighted.indexTokenAddress
              updateLists({ ...lists, watchlist: watched ? lists.watchlist.filter((value) => value !== id) : [...lists.watchlist, id] })
              setActiveIndex(0)
            }}>{watched ? "Remove " + highlighted.name + " from watchlist" : "Add " + highlighted.name + " to watchlist"}</button>
          </div>}
      </PopoverContent>
     </Popover>
      {symbol && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear selected market"
          className="rounded-sm border border-border bg-background px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent"
        >
          ×
        </button>
      )}
    </div>
  )
})
