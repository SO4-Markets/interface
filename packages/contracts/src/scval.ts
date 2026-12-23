import { xdr } from "@stellar/stellar-sdk/minimal"

const I128_MIN = -(1n << 127n)
const I128_MAX = (1n << 127n) - 1n
const UINT64_MASK = (1n << 64n) - 1n

export function i128ToScVal(value: bigint): xdr.ScVal {
  if (value < I128_MIN || value > I128_MAX) {
    throw new RangeError("i128 value is outside the signed 128-bit range")
  }

  const unsigned = ((1n << 128n) + value) & ((1n << 128n) - 1n)
  const low = unsigned & UINT64_MASK
  let high = unsigned >> 64n
  if (high >= 1n << 63n) high -= 1n << 64n

  return xdr.ScVal.scvI128(
    new xdr.Int128Parts({
      lo: xdr.Uint64.fromString(low.toString()),
      hi: xdr.Int64.fromString(high.toString()),
    }),
  )
}
