"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, createConfig, custom, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { baseSepolia } from "wagmi/chains";
import { createTestWalletProvider } from "./testWallet";
import { IS_STATIC } from "@/static/flag";
import { staticRpc } from "@/static/rpc-bridge";

// Browser-extension wallets only (MetaMask, Coinbase Wallet extension, Rabby…) — no WalletConnect project id
// needed. Mobile wallets use the QR code (EIP-681) path instead.
// NEXT_PUBLIC_DEV_TEST_WALLET=1 adds a clearly labelled dev-only test wallet (see api/dev/test-wallet).
// The static build offers only the built-in wallet, and reads go to the in-browser chain.
const devTestWallet = IS_STATIC || (process.env.NEXT_PUBLIC_DEV_TEST_WALLET === "1" && process.env.NODE_ENV !== "production");

const config = createConfig({
  chains: [baseSepolia],
  connectors: [
    ...(IS_STATIC ? [] : [injected()]),
    ...(devTestWallet
      ? [injected({ target: () => ({ id: "devTestWallet", name: "Test wallet (dev)", provider: createTestWalletProvider() as never }) })]
      : []),
  ],
  transports: { [baseSepolia.id]: IS_STATIC ? custom({ request: staticRpc }) : http() },
  ssr: true,
  multiInjectedProviderDiscovery: false,
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
