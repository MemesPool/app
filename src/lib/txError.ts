// Turns wallet, RPC and contract reverts into one short readable line.
import { BaseError, decodeErrorResult, type Hex } from "viem";
import { feeTierHookAbi } from "./abi/feeTierHook";
import { positionManagerAbi } from "./abi/positionManager";

const ERROR_ABI = [...positionManagerAbi.filter((x) => x.type === "error"), ...feeTierHookAbi.filter((x) => x.type === "error")];

const FRIENDLY: Record<string, string> = {
  OpeningPaused: "Opening new pools is paused right now.",
  DynamicFeeNotAllowed: "Only fixed fee tiers are allowed.",
  FeeOutOfRange: "That fee tier is outside the allowed range.",
  FeeNotOnGrid: "Pick a fee tier in 0.1% steps.",
  TickSpacingMismatch: "Pool settings do not match the fee tier.",
  NoPairAsset: "Pair must be HYPE, KNTQ or MONTRA.",
  TokenNotEligible: "This token cannot get a pool yet.",
  PoolAlreadyRegistered: "This pool already exists.",
  PoolAlreadyInitialized: "This pool already exists.",
  MaximumAmountExceeded: "The pool price moved. Refresh and try again.",
  MinimumAmountInsufficient: "The pool price moved. Refresh and try again.",
  DeadlinePassed: "The transaction expired. Try again.",
  NotApproved: "This wallet does not own the position.",
  InsufficientAllowance: "Token approval is too low. Approve again.",
  AllowanceExpired: "Token approval expired. Approve again.",
  InsufficientBalance: "Not enough balance.",
  DeltaNotNegative: "Settlement failed. Refresh and try again.",
  DeltaNotPositive: "Settlement failed. Refresh and try again.",
  CurrencyNotSettled: "Settlement failed. Refresh and try again.",
  PoolNotInitialized: "This pool does not exist yet.",
  TransferFromFailed: "Token transfer failed. Check your balance and approval.",
  ERC20TransferFailed: "Token transfer failed. Check your balance and approval.",
  NativeTransferFailed: "HYPE transfer failed.",
};

function decodeData(data: Hex, depth = 0): string | null {
  if (!data || data === "0x" || depth > 3) return null;
  try {
    const d = decodeErrorResult({ abi: ERROR_ABI, data });
    if (d.errorName === "WrappedError" && d.args) {
      const reason = d.args[2] as Hex;
      return decodeData(reason, depth + 1) ?? "A contract check failed.";
    }
    if ((d.errorName as string) === "Error" && d.args) return String((d.args as readonly unknown[])[0]);
    return FRIENDLY[d.errorName] ?? d.errorName;
  } catch {
    return null;
  }
}

/** Finds revert data anywhere in a viem error chain. */
function findRevertData(err: unknown): Hex | null {
  let cur: unknown = err;
  for (let i = 0; i < 8 && cur; i++) {
    const o = cur as { data?: unknown; cause?: unknown };
    if (typeof o.data === "string" && o.data.startsWith("0x") && o.data.length >= 10) return o.data as Hex;
    if (o.data && typeof o.data === "object" && typeof (o.data as { data?: unknown }).data === "string") return (o.data as { data: Hex }).data;
    cur = o.cause;
  }
  return null;
}

export function decodeTxError(err: unknown): string {
  const data = findRevertData(err);
  const decoded = data ? decodeData(data) : null;
  if (decoded) return decoded;
  if (err instanceof BaseError) {
    const rejected = err.walk((e) => (e as { name?: string }).name === "UserRejectedRequestError");
    if (rejected || /user rejected|user denied/i.test(err.message)) return "You rejected the request in your wallet.";
    if (/insufficient funds/i.test(err.message)) return "Not enough HYPE for this transaction and gas.";
    const reverted = err.walk((e) => (e as { name?: string }).name === "ContractFunctionRevertedError") as { reason?: string; data?: { errorName?: string } } | null;
    if (reverted?.data?.errorName) return FRIENDLY[reverted.data.errorName] ?? reverted.data.errorName;
    if (reverted?.reason) return reverted.reason;
    return err.shortMessage || err.message.split("\n")[0];
  }
  if (err instanceof Error) {
    if (/user rejected|user denied/i.test(err.message)) return "You rejected the request in your wallet.";
    return err.message.split("\n")[0];
  }
  return "Something went wrong.";
}
