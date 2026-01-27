'use client';

// Force dynamic rendering - this page uses client-side hooks (wagmi, MiniKit)
// that cannot be prerendered during static generation
export const dynamic = 'force-dynamic';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useMiniKit } from '@coinbase/onchainkit/minikit';
import { useAccount, useReadContract } from 'wagmi';
import {
  CountdownTimer,
  PotStats,
  CTASection,
  LiveQueue,
  BatchPayoutButton,
  EndGameButton,
  GameEndedBanner,
  ShareButton,
  AddAppModal,
  DisclaimerModal,
} from '@/components';
import { CONTRACT_ADDRESS, CONTRACT_ABI, BASE_CHAIN_ID, QUEUE_SIZE } from '@/lib/contract';
import { sdk } from '@farcaster/miniapp-sdk';

interface LastGameStats {
  potValue: string;
  payoutPerWinner: string;
  winnerCount: number;
  endedAt: number;
}

/**
 * Main page component for Send $1 or NGMI Mini-App
 * Handles game state, countdown, and user interactions
 */
export default function HomePage() {
  const { setFrameReady, isFrameReady, context } = useMiniKit();
  const { address } = useAccount();

  // Track if component has mounted (prevents hydration mismatch)
  const [isMounted, setIsMounted] = useState(false);

  // Track if user has dismissed the add app modal this session
  const [hasClosedAddModal, setHasClosedAddModal] = useState(false);

  // Disclaimer modal state
  const [showDisclaimer, setShowDisclaimer] = useState(false);

  // Last game stats from Redis
  const [lastGameStats, setLastGameStats] = useState<LastGameStats | null>(null);
  const hasStoredStats = useRef(false);

  // Platform detection for UX customization
  const isBaseApp = context?.client?.clientFid === 309857;
  const isFarcaster =
    context?.client?.clientFid === 1 || context?.client?.clientFid === 9152;
  const isInMiniApp = isBaseApp || isFarcaster;

  // Check if app is added (for showing add app modal)
  const isAppAdded = context?.client?.added ?? false;

  // Show add app modal if: in miniapp context, app not added, user hasn't dismissed it
  const showAddAppModal = isMounted && isInMiniApp && !isAppAdded && !hasClosedAddModal;

  // Set mounted state after hydration
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Signal frame is ready (CRITICAL for Mini-Apps)
  useEffect(() => {
    if (!isFrameReady) {
      setFrameReady();
    }
  }, [isFrameReady, setFrameReady]);

  // Read contract time (sync every 10 seconds to correct drift)
  const { data: contractTimeRemaining } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getTimeRemaining',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 10000 },
  });

  // Local countdown state for smooth 1-second decrements
  const [localTimeRemaining, setLocalTimeRemaining] = useState<number | null>(null);

  // Sync local time with contract time when it changes
  useEffect(() => {
    if (contractTimeRemaining !== undefined) {
      setLocalTimeRemaining(Number(contractTimeRemaining));
    }
  }, [contractTimeRemaining]);

  // Decrement local timer every second
  useEffect(() => {
    if (localTimeRemaining === null || localTimeRemaining <= 0) return;

    const interval = setInterval(() => {
      setLocalTimeRemaining((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [localTimeRemaining]);

  const { data: queue } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getCurrentQueuePositions',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 5000 },
  });

  const { data: potValue } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'totalPotValue',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 5000 },
  });

  const { data: totalEntries } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'totalEntries',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 5000 },
  });

  const { data: estimatedPayout } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getEstimatedPayout',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 5000 },
  });

  const { data: canEndGame } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'canEndGame',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 5000 },
  });

  const { data: gameEnded } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'gameEnded',
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: 5000 },
  });

  // Safe defaults for contract data
  const safeTimeRemaining = localTimeRemaining ?? 0;
  const safePotValue = potValue ?? BigInt(0);
  const safeTotalEntries = totalEntries ?? BigInt(0);
  const safeEstimatedPayout = estimatedPayout ?? BigInt(0);
  const safeQueue: readonly `0x${string}`[] = Array.isArray(queue) ? queue : [];

  // Calculate winner count from queue
  const winnerCount = safeQueue.filter(
    (addr) => addr !== '0x0000000000000000000000000000000000000000'
  ).length;

  // Store last game stats to Redis
  const storeLastGameStats = useCallback(async (pot: bigint, payout: bigint, winners: number) => {
    try {
      const response = await fetch('/api/game/last-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          potValue: pot.toString(),
          payoutPerWinner: payout.toString(),
          winnerCount: winners,
        }),
      });
      if (response.ok) {
        console.log('Stored last game stats');
        const data = await response.json();
        setLastGameStats(data.stats);
      }
    } catch (error) {
      console.error('Failed to store last game stats:', error);
    }
  }, []);

  // Fetch last game stats from Redis
  const fetchLastGameStats = useCallback(async () => {
    try {
      const response = await fetch('/api/game/last-stats');
      if (response.ok) {
        const data = await response.json();
        if (data.stats) {
          setLastGameStats(data.stats);
        }
      }
    } catch (error) {
      console.error('Failed to fetch last game stats:', error);
    }
  }, []);

  // When game ends with pot > 0, store the stats
  useEffect(() => {
    if (gameEnded && safePotValue > BigInt(0) && !hasStoredStats.current) {
      hasStoredStats.current = true;
      storeLastGameStats(safePotValue, safeEstimatedPayout, winnerCount);
    }
    // Reset flag when game is active again
    if (!gameEnded) {
      hasStoredStats.current = false;
    }
  }, [gameEnded, safePotValue, safeEstimatedPayout, winnerCount, storeLastGameStats]);

  // Fetch last game stats when game ended and pot is 0 (payout complete)
  useEffect(() => {
    if (gameEnded && safePotValue === BigInt(0) && !lastGameStats) {
      fetchLastGameStats();
    }
  }, [gameEnded, safePotValue, lastGameStats, fetchLastGameStats]);

  // Determine which values to display in GameEndedBanner
  const displayPotValue = safePotValue > BigInt(0)
    ? safePotValue
    : lastGameStats
      ? BigInt(lastGameStats.potValue)
      : BigInt(0);

  const displayEstimatedPayout = safePotValue > BigInt(0)
    ? safeEstimatedPayout
    : lastGameStats
      ? BigInt(lastGameStats.payoutPerWinner)
      : BigInt(0);

  // Calculate user's position in queue (for share functionality)
  const userQueuePosition = address
    ? safeQueue
        .filter((addr) => addr !== '0x0000000000000000000000000000000000000000')
        .findIndex((addr) => addr.toLowerCase() === address.toLowerCase()) + 1
    : 0;
  const isInQueue = userQueuePosition > 0;

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Add App Modal - prompts users to add app for notifications */}
      <AddAppModal
        isOpen={showAddAppModal}
        onClose={() => setHasClosedAddModal(true)}
      />

      {/* Platform indicator (dev only) - only render after mount to avoid hydration mismatch */}
      {isMounted && process.env.NODE_ENV === 'development' && (
        <div className="fixed top-0 left-0 bg-purple-600 px-3 py-1 text-xs z-50 rounded-br-lg">
          {isBaseApp ? '🟦 Base App' : isFarcaster ? '🟪 Farcaster' : '🌐 Web'}
        </div>
      )}

      {/* Header */}
      <header className="container mx-auto px-4 py-6 text-center">
        <h1 className="text-3xl sm:text-4xl font-black text-green-400 tracking-tight">
          SEND $1 OR NGMI
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          42 minutes to chaos • The fastest ponzi on Base
        </p>
      </header>

      {/* Main content - only render after mount to prevent hydration mismatch */}
      {!isMounted ? (
        <div className="container mx-auto px-4 py-16 text-center">
          <div className="animate-pulse text-gray-500">Loading game state...</div>
        </div>
      ) : !gameEnded ? (
        <>
          {/* Active game UI */}
          <CountdownTimer timeRemaining={safeTimeRemaining} />

          <CTASection gameEnded={false} />

          <PotStats
            potValue={safePotValue}
            totalEntries={safeTotalEntries}
          />

          {/* Share button - shown when user is in the queue */}
          {isInQueue && (
            <div className="container mx-auto px-4 py-4 flex justify-center">
              <ShareButton position={userQueuePosition} />
            </div>
          )}

          <LiveQueue queue={safeQueue} />

          {/* Show end game button when timer expires */}
          {canEndGame && <EndGameButton />}
        </>
      ) : (
        <>
          {/* Game ended UI */}
          <GameEndedBanner
            potValue={displayPotValue}
            estimatedPayout={displayEstimatedPayout}
          />

          <CTASection gameEnded={true} payoutComplete={safePotValue === BigInt(0)} />

          <LiveQueue queue={safeQueue} />

          {/* Batch payout button - only show when pot still has funds */}
          {safePotValue > BigInt(0) && <BatchPayoutButton />}
        </>
      )}

      {/* Disclaimer Modal */}
      <DisclaimerModal
        isOpen={showDisclaimer}
        onClose={() => setShowDisclaimer(false)}
      />

      {/* Footer */}
      <footer className="container mx-auto px-4 py-8 text-center border-t border-gray-800 mt-12">
        <p className="text-gray-600 text-sm">
          Built for Base App & Farcaster • Gasless transactions powered by Base Paymaster
        </p>
        <button
          onClick={() => sdk.actions.openUrl(`https://basescan.org/address/${CONTRACT_ADDRESS}`)}
          className="text-gray-600 hover:text-green-400 text-xs mt-2 font-mono inline-block transition-colors"
        >
          Contract: {CONTRACT_ADDRESS.slice(0, 6)}...{CONTRACT_ADDRESS.slice(-4)}
        </button>
        <br />
        <button
          onClick={() => setShowDisclaimer(true)}
          className="text-gray-600 hover:text-gray-400 text-xs mt-2 underline underline-offset-2 transition-colors"
        >
          Use at your own risk. View disclaimer.
        </button>
        <p className="text-gray-700 text-xs mt-4 font-mono">
          v{process.env.NEXT_PUBLIC_APP_VERSION}-{process.env.NEXT_PUBLIC_GIT_HASH}
        </p>
      </footer>
    </div>
  );
}
