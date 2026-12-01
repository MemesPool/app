import { QueryClient } from "@tanstack/react-query";
import { createConfig, fallback, http } from "wagmi";
import { injected, walletConnect } from "wagmi/connectors";
import { elysium, WC_PROJECT_ID } from "./chain";

/** Injected wallets (EIP-6963 discovery lists MetaMask, Rabby and others). WalletConnect only with a project id. */
export const wagmiConfig = createConfig({
  chains: [elysium],
  connectors: [
    injected({ shimDisconnect: true }),
    ...(WC_PROJECT_ID ? [walletConnect({ projectId: WC_PROJECT_ID, showQrModal: true })] : []),
  ],
  multiInjectedProviderDiscovery: true,
  transports: { [elysium.id]: fallback([http(undefined, { batch: { wait: 16 } })]) },
  batch: { multicall: { wait: 16 } },
});

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false, retry: 1 } },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
