import {
  Address,
  Contract,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk/minimal"

import type { Transaction } from "@stellar/stellar-sdk/minimal"

import {
  createOrderArgs,
  createOrderParamsVal,
  cancelOrderArgs,
  claimFundingFeesArgs,
} from "../generated/exchange-router/src"

import type {
  CreateOrderParams,
  OrderKey,
} from "../generated/exchange-router/src"

import type { NetworkConfig } from "../types"

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type { CreateOrderParams, OrderKey }

export type CreateDepositParams = {
  caller: string
  market: string
  initialLongToken: string
  initialShortToken: string
  longTokenAmount: bigint
  shortTokenAmount: bigint
  minMarketTokens?: bigint
  executionFee?: bigint
}

export type CreateWithdrawalParams = {
  caller: string
  market: string
  marketTokenAmount: bigint
  minLongTokenAmount?: bigint
  minShortTokenAmount?: bigint
  executionFee?: bigint
}

type Config = NetworkConfig & {
  contractId: string
  orderVault?: string
}

type BatchOperation =
  | {
      type: "createOrder"
      params: CreateOrderParams
    }
  | {
      type: "cancelOrder"
      key: OrderKey
    }

type WithdrawalResult = {
  tx: Transaction
  expectedLongTokens: bigint | null
  expectedShortTokens: bigint | null
}

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const DEFAULT_EXECUTION_FEE = 3_000_000n
const DEFAULT_TRANSACTION_FEE = "100"
const DEFAULT_TRANSACTION_TIMEOUT = 180

// -----------------------------------------------------------------------------
// XDR Helpers
// -----------------------------------------------------------------------------

function toAddress(value: string): xdr.ScVal {
  return new Address(value).toScVal()
}

function toI128(value: bigint): xdr.ScVal {
  const lo = value & 0xFFFFFFFFFFFFFFFFn
  const hi = value >> 64n

  return xdr.ScVal.scvI128(
    new xdr.Int128Parts({
      lo: xdr.Uint64.fromString(lo.toString()),
      hi: xdr.Int64.fromString(hi.toString()),
    }),
  )
}

function toMap(
  entries: Array<[string, xdr.ScVal]>,
): xdr.ScVal {
  return xdr.ScVal.scvMap(
    entries.map(([key, val]) =>
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol(key),
        val,
      }),
    ),
  )
}

function routerAction(
  variant: string,
  payload: xdr.ScVal,
): xdr.ScVal {
  return xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol(variant),
    payload,
  ])
}

function decodeI128Return(
  value: xdr.ScVal,
): bigint | null {
  try {
    const parts = value.i128()

    if (!parts) return null

    const lo = BigInt(parts.lo().toString())
    const hi = BigInt(parts.hi().toString())

    return (hi << 64n) | lo
  } catch {
    return null
  }
}

// -----------------------------------------------------------------------------
// Parameter Serialization
// -----------------------------------------------------------------------------

function depositParamsMap(
  params: CreateDepositParams,
): xdr.ScVal {
  return toMap([
    [
      "execution_fee",
      toI128(params.executionFee ?? DEFAULT_EXECUTION_FEE),
    ],
    [
      "initial_long_token",
      toAddress(params.initialLongToken),
    ],
    [
      "initial_short_token",
      toAddress(params.initialShortToken),
    ],
    [
      "long_token_amount",
      toI128(params.longTokenAmount),
    ],
    [
      "market",
      toAddress(params.market),
    ],
    [
      "min_market_tokens",
      toI128(params.minMarketTokens ?? 0n),
    ],
    [
      "receiver",
      toAddress(params.caller),
    ],
    [
      "short_token_amount",
      toI128(params.shortTokenAmount),
    ],
  ])
}

function withdrawalParamsMap(
  params: CreateWithdrawalParams,
): xdr.ScVal {
  return toMap([
    [
      "execution_fee",
      toI128(params.executionFee ?? DEFAULT_EXECUTION_FEE),
    ],
    [
      "market",
      toAddress(params.market),
    ],
    [
      "market_token_amount",
      toI128(params.marketTokenAmount),
    ],
    [
      "min_long_token_amount",
      toI128(params.minLongTokenAmount ?? 0n),
    ],
    [
      "min_short_token_amount",
      toI128(params.minShortTokenAmount ?? 0n),
    ],
    [
      "receiver",
      toAddress(params.caller),
    ],
  ])
}

function sendTokensParamsMap(
  token: string,
  receiver: string,
  amount: bigint,
): xdr.ScVal {
  return toMap([
    ["amount", toI128(amount)],
    ["receiver", toAddress(receiver)],
    ["token", toAddress(token)],
  ])
}

// -----------------------------------------------------------------------------
// Order Helpers
// -----------------------------------------------------------------------------

function requiresCollateralTransfer(
  params: CreateOrderParams,
): boolean {
  if (params.collateralDeltaAmount <= 0n) {
    return false
  }

  return [
    "MarketIncrease",
    "LimitIncrease",
    "StopIncrease",
    "MarketSwap",
    "LimitSwap",
  ].includes(params.orderType)
}

// -----------------------------------------------------------------------------
// Exchange Router Client
// -----------------------------------------------------------------------------

export class ExchangeRouterClient {
  private readonly server: rpc.Server

  constructor(
    private readonly config: Config,
  ) {
    this.server = new rpc.Server(config.rpcUrl, {
      allowHttp: false,
    })
  }

  // ---------------------------------------------------------------------------
  // Shared Transaction Helpers
  // ---------------------------------------------------------------------------

  private createTransaction(
    account: Awaited<ReturnType<rpc.Server["getAccount"]>>,
    contract: Contract,
    methodName: string,
    args: xdr.ScVal[],
    timeout = DEFAULT_TRANSACTION_TIMEOUT,
  ): Transaction {
    return new TransactionBuilder(account, {
      fee: DEFAULT_TRANSACTION_FEE,
      networkPassphrase: this.config.networkPassphrase,
    })
      .addOperation(
        contract.call(methodName, ...args),
      )
      .setTimeout(timeout)
      .build()
  }

  private async simulateAndAssemble(
    tx: Transaction,
    methodName: string,
  ): Promise<Transaction> {
    const simulation = await this.server.simulateTransaction(tx)

    if (rpc.Api.isSimulationError(simulation)) {
      throw new Error(
        `${methodName} simulation failed: ${simulation.error}`,
      )
    }

    return rpc.assembleTransaction(tx, simulation).build()
  }

  private async buildAndSimulate(
    caller: string,
    callArgs: ReturnType<typeof createOrderArgs>,
    methodName: string,
  ): Promise<Transaction> {
    const account = await this.server.getAccount(caller)
    const contract = new Contract(this.config.contractId)

    const tx = this.createTransaction(
      account,
      contract,
      methodName,
      callArgs,
    )

    return this.simulateAndAssemble(tx, methodName)
  }

  private async buildMulticallTransaction(
    caller: string,
    actions: xdr.ScVal[],
  ): Promise<Transaction> {
    const account = await this.server.getAccount(caller)
    const contract = new Contract(this.config.contractId)

    const tx = this.createTransaction(
      account,
      contract,
      "multicall",
      [
        toAddress(caller),
        xdr.ScVal.scvVec(actions),
      ],
    )

    return this.simulateAndAssemble(tx, "multicall")
  }

  // ---------------------------------------------------------------------------
  // Router Actions
  // ---------------------------------------------------------------------------

  private sendTokensAction(
    token: string,
    amount: bigint,
  ): xdr.ScVal {
    const orderVault = this.config.orderVault

    if (!orderVault) {
      throw new Error(
        "Order vault contract is required to fund create_order multicalls.",
      )
    }

    return routerAction(
      "SendTokens",
      sendTokensParamsMap(
        token,
        orderVault,
        amount,
      ),
    )
  }

  private createOrderAction(
    params: CreateOrderParams,
  ): xdr.ScVal {
    return routerAction(
      "CreateOrder",
      createOrderParamsVal(params),
    )
  }

  private cancelOrderAction(
    caller: string,
    key: OrderKey,
  ): xdr.ScVal {
    return routerAction(
      "CancelOrder",
      cancelOrderArgs(caller, key)[1],
    )
  }

  // ---------------------------------------------------------------------------
  // Order Transactions
  // ---------------------------------------------------------------------------

  buildCreateOrderTransaction(
    caller: string,
    params: CreateOrderParams,
  ): Promise<Transaction> {
    if (requiresCollateralTransfer(params)) {
      return this.buildMulticallTransaction(
        caller,
        [
          this.sendTokensAction(
            params.initialCollateralToken,
            params.collateralDeltaAmount,
          ),
          this.createOrderAction(params),
        ],
      )
    }

    return this.buildAndSimulate(
      caller,
      createOrderArgs(caller, params),
      "create_order",
    )
  }

  buildCancelOrderTransaction(
    caller: string,
    orderKey: OrderKey,
  ): Promise<Transaction> {
    return this.buildAndSimulate(
      caller,
      cancelOrderArgs(caller, orderKey),
      "cancel_order",
    )
  }

  async buildBatchOrderTransaction(
    caller: string,
    operations: BatchOperation[],
  ): Promise<Transaction> {
    const actions: xdr.ScVal[] = []

    for (const operation of operations) {
      switch (operation.type) {
        case "createOrder": {
          const params = operation.params

          if (requiresCollateralTransfer(params)) {
            actions.push(
              this.sendTokensAction(
                params.initialCollateralToken,
                params.collateralDeltaAmount,
              ),
            )
          }

          actions.push(
            this.createOrderAction(params),
          )

          break
        }

        case "cancelOrder": {
          actions.push(
            this.cancelOrderAction(
              caller,
              operation.key,
            ),
          )

          break
        }
      }
    }

    return this.buildMulticallTransaction(
      caller,
      actions,
    )
  }

  // ---------------------------------------------------------------------------
  // Funding Fee Transactions
  // ---------------------------------------------------------------------------

  buildClaimFundingFeesTransaction(
    caller: string,
    markets: string[],
    tokens: string[],
  ): Promise<Transaction> {
    return this.buildAndSimulate(
      caller,
      claimFundingFeesArgs(
        caller,
        markets,
        tokens,
      ),
      "claim_funding_fees",
    )
  }

  // ---------------------------------------------------------------------------
  // Deposit Transactions
  // ---------------------------------------------------------------------------

  async buildCreateDepositTransaction(
    params: CreateDepositParams,
  ): Promise<{
    tx: Transaction
    expectedGm: bigint | null
  }> {
    const account = await this.server.getAccount(params.caller)
    const contract = new Contract(this.config.contractId)

    const tx = this.createTransaction(
      account,
      contract,
      "create_deposit",
      [
        toAddress(params.caller),
        depositParamsMap(params),
      ],
    )

    const simulation = await this.server.simulateTransaction(tx)

    if (rpc.Api.isSimulationError(simulation)) {
      throw new Error(
        `create_deposit simulation failed: ${simulation.error}`,
      )
    }

    let expectedGm: bigint | null = null

    try {
      const retval = (
        simulation as rpc.Api.SimulateTransactionSuccessResponse
      ).result?.retval

      if (retval) {
        expectedGm = decodeI128Return(retval)
      }
    } catch {
      // Return value decoding is best-effort.
    }

    return {
      tx: rpc.assembleTransaction(tx, simulation).build(),
      expectedGm,
    }
  }

  // ---------------------------------------------------------------------------
  // Withdrawal Transactions
  // ---------------------------------------------------------------------------

  async buildCreateWithdrawalTransaction(
    params: CreateWithdrawalParams,
  ): Promise<WithdrawalResult> {
    const account = await this.server.getAccount(params.caller)
    const contract = new Contract(this.config.contractId)

    const tx = this.createTransaction(
      account,
      contract,
      "create_withdrawal",
      [
        toAddress(params.caller),
        withdrawalParamsMap(params),
      ],
    )

    const simulation = await this.server.simulateTransaction(tx)

    if (rpc.Api.isSimulationError(simulation)) {
      throw new Error(
        `create_withdrawal simulation failed: ${simulation.error}`,
      )
    }

    let expectedLongTokens: bigint | null = null
    let expectedShortTokens: bigint | null = null

    try {
      const retval = (
        simulation as rpc.Api.SimulateTransactionSuccessResponse
      ).result?.retval

      if (retval) {
        const values = retval.vec() ?? []

        if (values[0]) {
          expectedLongTokens = decodeI128Return(values[0])
        }

        if (values[1]) {
          expectedShortTokens = decodeI128Return(values[1])
        }
      }
    } catch {
      // Return value decoding is best-effort.
    }

    return {
      tx: rpc.assembleTransaction(tx, simulation).build(),
      expectedLongTokens,
      expectedShortTokens,
    }
  }
}
