import { useEffect, useState } from "react"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { LoadingButton } from "@workspace/ui/components/loading-button"
import { vestEsSO4 } from "../../lib/earn"

export type VestingDialogProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  account: string
  availableBalance: number
}

export function VestingDialog({
  isOpen,
  onOpenChange,
  account,
  availableBalance,
}: VestingDialogProps) {
  const [amount, setAmount] = useState("")
  const [reviewing, setReviewing] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setAmount(Number.isFinite(availableBalance) ? String(availableBalance) : "")
      setReviewing(false)
    }
  }, [availableBalance, isOpen])

  const parsedAmount = Number(amount)
  const validAmount =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= availableBalance

  const submit = async () => {
    if (!validAmount) return
    setPending(true)
    try {
      await vestEsSO4(account, parsedAmount)
      onOpenChange(false)
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{reviewing ? "Review vesting" : "Vest esSO4"}</DialogTitle>
        </DialogHeader>
        {reviewing ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Vest {amount} esSO4 over 12 months?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewing(false)} disabled={pending}>
                Back
              </Button>
              <LoadingButton isLoading={pending} loadingText="Confirming..." onClick={() => void submit()} disabled={!validAmount}>
                Confirm vest
              </LoadingButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="vesting-amount" className="text-sm font-medium">
                Amount
              </label>
              <Input
                id="vesting-amount"
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Available: {availableBalance} esSO4
              </p>
            </div>
            {!validAmount && amount !== "" && (
              <p role="alert" className="text-xs text-destructive">
                Enter an amount greater than zero and no more than the available balance.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={() => setReviewing(true)} disabled={!validAmount}>Review</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
