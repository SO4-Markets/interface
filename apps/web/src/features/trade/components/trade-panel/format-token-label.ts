import { getToken } from "../../data/tokens"
import { formatAddress } from "@/shared/lib/format"

export function formatTokenLabel(value: string): string {
  return getToken(value)?.symbol ?? formatAddress(value)
}
