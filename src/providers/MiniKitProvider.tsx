'use client';

import { MiniKitProvider } from '@coinbase/onchainkit/minikit';
import { OnchainKitProvider } from '@coinbase/onchainkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider, createConfig, http, useConnect, useAccount } from 'wagmi';
import { baseSepolia } from 'wagmi/chains';
import { coinbaseWallet } from 'wagmi/connectors';
import { farcasterMiniApp } from '@farcaster/miniapp-wagmi-connector';
import { sdk } from '@farcaster/miniapp-sdk';
import { ReactNode, useState, useEffect } from 'react';

/**
 * Wagmi configuration for Base chain
 * Includes both Farcaster miniapp connector (for miniapps) and Coinbase Wallet (fallback)
 */
const wagmiConfig = createConfig({
  // Only Base Sepolia for testnet
  chains: [baseSepolia],
  connectors: [
    // Farcaster miniapp connector - auto-connects in miniapp context
    farcasterMiniApp(),
    // Coinbase Wallet fallback for web access
    coinbaseWallet({
      appName: 'Send $1 or NGMI',
      preference: 'smartWalletOnly',
    }),
  ],
  transports: {
    [baseSepolia.id]: http(),
  },
});

/**
 * Auto-connect component that connects wallet automatically in miniapp context
 */
function AutoConnect() {
  const { connect, connectors } = useConnect();
  const { isConnected } = useAccount();
  const [hasAttemptedConnect, setHasAttemptedConnect] = useState(false);

  useEffect(() => {
    // Only attempt once and only if not already connected
    if (hasAttemptedConnect || isConnected) return;

    const autoConnect = async () => {
      try {
        // Check if we're in a miniapp context
        const isInMiniApp = await sdk.isInMiniApp();

        if (isInMiniApp) {
          // Find the Farcaster miniapp connector (id is 'farcaster')
          const farcasterConnector = connectors.find(
            (c) => c.id === 'farcaster' || c.name === 'Farcaster'
          );

          if (farcasterConnector) {
            console.log('Auto-connecting via Farcaster miniapp connector...');
            connect({ connector: farcasterConnector });
          }
        }
      } catch (error) {
        console.log('Auto-connect check failed:', error);
      } finally {
        setHasAttemptedConnect(true);
      }
    };

    autoConnect();
  }, [connect, connectors, isConnected, hasAttemptedConnect]);

  return null;
}

/**
 * Props for the providers wrapper
 */
interface ProvidersProps {
  children: ReactNode;
}

/**
 * Combined providers for MiniKit, OnchainKit, Wagmi, and React Query
 * @param children - Child components to wrap
 */
export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <OnchainKitProvider
          apiKey={process.env.NEXT_PUBLIC_ONCHAINKIT_API_KEY}
          chain={baseSepolia}
          config={{
            appearance: {
              mode: 'auto',
              theme: 'default',
              name: 'Send $1 or NGMI',
              logo: process.env.NEXT_PUBLIC_ICON_URL,
            },
          }}
        >
          <MiniKitProvider enabled={true}>
            <AutoConnect />
            {children}
          </MiniKitProvider>
        </OnchainKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
