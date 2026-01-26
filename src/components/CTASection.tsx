'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  Transaction,
  TransactionButton,
  TransactionStatus,
  TransactionStatusLabel,
  TransactionStatusAction,
} from '@coinbase/onchainkit/transaction';
import { Wallet, ConnectWallet } from '@coinbase/onchainkit/wallet';
import { useAccount } from 'wagmi';
import { encodeFunctionData } from 'viem';
import Confetti from 'react-confetti';
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  USDC_ADDRESS,
  ERC20_ABI,
  ENTRY_FEE_USDC,
} from '@/lib/contract';

interface CTASectionProps {
  gameEnded?: boolean;
}

/**
 * Main call-to-action section with the "Send $1" button
 * Uses OnchainKit Transaction component with paymaster for gasless transactions
 */
export function CTASection({ gameEnded = false }: CTASectionProps) {
  const { address, isConnected } = useAccount();
  const [showConfetti, setShowConfetti] = useState(false);
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 });
  const [isMounted, setIsMounted] = useState(false);

  // Set mounted state and get window size after hydration
  useEffect(() => {
    setIsMounted(true);
    setWindowSize({ width: window.innerWidth, height: window.innerHeight });
  }, []);

  // Batch transaction: 1) Approve USDC, 2) Call sendOne
  // Using 'calls' format with encoded function data for proper batching
  const calls = useMemo(() => [
    {
      // Step 1: Approve contract to spend 1 USDC
      to: USDC_ADDRESS,
      data: encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACT_ADDRESS, ENTRY_FEE_USDC],
      }),
    },
    {
      // Step 2: Enter the game (transfers 1 USDC to contract)
      to: CONTRACT_ADDRESS,
      data: encodeFunctionData({
        abi: CONTRACT_ABI,
        functionName: 'sendOne',
        args: [],
      }),
    },
  ], []);

  const handleSuccess = useCallback(() => {
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 5000);
  }, []);

  const handleError = useCallback((error: { code: string; error: string; message: string }) => {
    console.error('Transaction error:', error.message);
  }, []);

  return (
    <div className="container mx-auto px-4 py-12 sm:py-16 text-center">
      {/* Confetti on success */}
      {showConfetti && (
        <Confetti
          width={windowSize.width}
          height={windowSize.height}
          recycle={false}
          numberOfPieces={500}
          colors={['#10B981', '#059669', '#047857', '#34D399', '#6EE7B7']}
        />
      )}

      {/* Headline */}
      <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white mb-4 leading-tight">
        LAST 100 PEOPLE
        <br />
        <span className="text-green-400">WIN EVERYTHING</span>
      </h2>

      {/* Subheadline */}
      <p className="text-lg sm:text-xl text-gray-400 mb-8 sm:mb-12 max-w-2xl mx-auto">
        Send exactly 1 USDC. Every transaction resets the 42-minute countdown.
        <br className="hidden sm:block" />
        <span className="text-green-400 font-semibold">No gas fees. No downloads. Pure chaos.</span>
      </p>

      {/* CTA Button - only render wallet-dependent UI after mount to avoid hydration mismatch */}
      {!isMounted ? (
        <button
          disabled
          className="!bg-green-500 !text-black !text-xl sm:!text-2xl !py-5 sm:!py-6 !px-10 sm:!px-12 !font-black !rounded-xl opacity-50"
        >
          Loading...
        </button>
      ) : !isConnected ? (
        <Wallet>
          <ConnectWallet className="!bg-green-500 !text-black hover:!bg-green-400 !text-xl sm:!text-2xl !py-5 sm:!py-6 !px-10 sm:!px-12 !font-black !rounded-xl transform hover:scale-105 transition-all shadow-xl shadow-green-500/30">
            <span className="flex items-center gap-2">
              🔗 CONNECT TO PLAY
            </span>
          </ConnectWallet>
        </Wallet>
      ) : gameEnded ? (
        <button
          disabled
          className="!bg-gray-600 !text-gray-400 !text-2xl sm:!text-3xl !py-6 sm:!py-8 !px-12 sm:!px-16 !font-black !rounded-xl cursor-not-allowed opacity-50"
        >
          GAME ENDED
        </button>
      ) : (
        <Transaction
          chainId={84532} // Base Sepolia testnet
          calls={calls}
          isSponsored
          onSuccess={handleSuccess}
          onError={handleError}
        >
          <TransactionButton
            className="!bg-green-500 !text-black hover:!bg-green-400 !text-2xl sm:!text-3xl !py-6 sm:!py-8 !px-12 sm:!px-16 !font-black !rounded-xl transform hover:scale-105 transition-all shadow-2xl shadow-green-500/50"
            text="SEND $1 OR NGMI 🚀"
          />
          <TransactionStatus>
            <TransactionStatusLabel />
            <TransactionStatusAction />
          </TransactionStatus>
        </Transaction>
      )}

      {/* Gas sponsorship notice */}
      <p className="mt-6 text-gray-500 text-sm flex items-center justify-center gap-2">
        <span className="inline-block w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        Gas sponsored by Base Paymaster • No fees • Instant
      </p>

      {/* Connected address indicator */}
      {isMounted && isConnected && address && (
        <p className="mt-4 text-gray-600 text-xs font-mono">
          Connected: {address.slice(0, 6)}...{address.slice(-4)}
        </p>
      )}
    </div>
  );
}
