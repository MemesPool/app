import { useCallback } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain, type Connector } from "wagmi";
import { elysium } from "@/lib/chain";
import type { Address } from "viem";

export interface WalletState {
  address: Address | undefined;
  isConnected: boolean;
  wrongChain: boolean;
  isConnecting: boolean;
  connectors: readonly Connector[];
  connect: (connector: Connector) => void;
  disconnect: () => void;
  switchToElysium: () => void;
  isSwitching: boolean;
  error: Error | null;
}

/** Wallets to offer: discovered EIP-6963 wallets first; the generic injected entry only if nothing was discovered. */
function usableConnectors(all: readonly Connector[]): readonly Connector[] {
  const discovered = all.filter((c) => c.type === "injected" && c.id !== "injected");
  const others = all.filter((c) => c.type !== "injected");
  // The generic entry only works when the page has an injected provider.
  const hasInjected = typeof window !== "undefined" && "ethereum" in window && Boolean((window as { ethereum?: unknown }).ethereum);
  const generic = hasInjected ? all.filter((c) => c.id === "injected") : [];
  return [...(discovered.length > 0 ? discovered : generic), ...others];
}

export function useWallet(): WalletState {
  const { address, isConnected, chainId, isConnecting, isReconnecting } = useAccount();
  const { connectors, connect: wagmiConnect, error: connectError, isPending } = useConnect();
  const { disconnect: wagmiDisconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching, error: switchError } = useSwitchChain();

  const connect = useCallback((connector: Connector) => wagmiConnect({ connector, chainId: elysium.id }), [wagmiConnect]);
  const disconnect = useCallback(() => wagmiDisconnect(), [wagmiDisconnect]);
  const switchToElysium = useCallback(() => switchChain({ chainId: elysium.id }), [switchChain]);

  return {
    address,
    isConnected,
    wrongChain: isConnected && chainId !== elysium.id,
    isConnecting: isPending || isConnecting || isReconnecting,
    connectors: usableConnectors(connectors),
    connect,
    disconnect,
    switchToElysium,
    isSwitching,
    error: connectError ?? switchError ?? null,
  };
}
