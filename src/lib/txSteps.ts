// Builds and runs the wallet steps for a liquidity action: ERC20 -> Permit2 approval, Permit2 -> PositionManager
// allowance, then the PositionManager call. Every step is simulated before it is sent.
import { maxUint160, maxUint256, type Address, type Hex } from "viem";
import { call, readContract, sendTransaction, simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { erc20Abi } from "./abi/erc20";
import { permit2Abi } from "./abi/permit2";
import { elysium, NATIVE, PERMIT2, PERMIT2_EXPIRY_SECONDS, POSITION_MANAGER } from "./chain";
import type { PmCall } from "./actions";
import { wagmiConfig } from "./wagmi";

export interface PlannedStep {
  id: string;
  label: string;
  send: () => Promise<Hex>;
}

const chainId = elysium.id;

/** Approval steps still needed so the PositionManager can pull `amount` of `token` through Permit2. */
export async function approvalSteps(owner: Address, token: Address, symbol: string, amount: bigint): Promise<PlannedStep[]> {
  if (amount === 0n || token.toLowerCase() === NATIVE) return [];
  const steps: PlannedStep[] = [];
  const [erc20Allowance, p2] = await Promise.all([
    readContract(wagmiConfig, { chainId, address: token, abi: erc20Abi, functionName: "allowance", args: [owner, PERMIT2] }),
    readContract(wagmiConfig, { chainId, address: PERMIT2, abi: permit2Abi, functionName: "allowance", args: [owner, token, POSITION_MANAGER] }),
  ]);
  if (erc20Allowance < amount) {
    steps.push({
      id: `erc20-${token}`,
      label: `Approve ${symbol}`,
      send: async () => {
        const { request } = await simulateContract(wagmiConfig, { chainId, account: owner, address: token, abi: erc20Abi, functionName: "approve", args: [PERMIT2, maxUint256] });
        return writeContract(wagmiConfig, request);
      },
    });
  }
  const [p2Amount, p2Expiration] = p2;
  const now = Math.floor(Date.now() / 1000);
  if (p2Amount < amount || p2Expiration < now + 300) {
    steps.push({
      id: `permit2-${token}`,
      label: `Allow ${symbol} for pools`,
      send: async () => {
        const exp = Math.floor(Date.now() / 1000) + PERMIT2_EXPIRY_SECONDS;
        const amt = amount > maxUint160 ? maxUint160 : amount;
        const { request } = await simulateContract(wagmiConfig, { chainId, account: owner, address: PERMIT2, abi: permit2Abi, functionName: "approve", args: [token, POSITION_MANAGER, amt, exp] });
        return writeContract(wagmiConfig, request);
      },
    });
  }
  return steps;
}

/** The PositionManager step: eth_call simulation, then send. */
export function pmStep(id: string, label: string, owner: Address, build: () => PmCall): PlannedStep {
  return {
    id,
    label,
    send: async () => {
      const tx = build();
      await call(wagmiConfig, { chainId, account: owner, to: tx.to, data: tx.data, value: tx.value });
      return sendTransaction(wagmiConfig, { chainId, account: owner, to: tx.to, data: tx.data, value: tx.value });
    },
  };
}

export async function waitForSuccess(hash: Hex): Promise<void> {
  const r = await waitForTransactionReceipt(wagmiConfig, { chainId, hash });
  if (r.status !== "success") throw new Error("Transaction reverted on chain.");
}
