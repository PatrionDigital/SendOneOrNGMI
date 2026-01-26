'use client';

import { useState, useCallback, useEffect } from 'react';
import { Wallet, ConnectWallet } from '@coinbase/onchainkit/wallet';
import { useAccount, useSendCalls, useCallsStatus } from 'wagmi';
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
 * Uses wagmi useSendCalls for EIP-5792 batch transactions (Farcaster compatible)
 */
export function CTASection({ gameEnded = false }: CTASectionProps) {
  const { address, isConnected } = useAccount();
  const [showConfetti, setShowConfetti] = useState(false);
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 });
  const [isMounted, setIsMounted] = useState(false);
  const [callsId, setCallsId] = useState<string | undefined>();

  // Set mounted state and get window size after hydration
  useEffect(() => {
    setIsMounted(true);
    setWindowSize({ width: window.innerWidth, height: window.innerHeight });
  }, []);

  // useSendCalls for EIP-5792 batch transactions
  const { sendCalls, isPending: isSending, error: sendError } = useSendCalls();

  // Track transaction status
  const { data: callsStatus } = useCallsStatus({
    id: callsId as string,
    query: {
      enabled: !!callsId,
      refetchInterval: (data) =>
        data.state.data?.status === 'success' ? false : 1000,
    },
  });

  // Handle successful transaction
  useEffect(() => {
    if (callsStatus?.status === 'success') {
      setShowConfetti(true);
      setTimeout(() => {
        setShowConfetti(false);
        setCallsId(undefined);
      }, 5000);
    }
  }, [callsStatus?.status]);

  const handleSendOne = useCallback(() => {
    sendCalls(
      {
        calls: [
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
        ],
      },
      {
        onSuccess: (data) => {
          setCallsId(data.id);
        },
        onError: (error) => {
          console.error('Transaction error:', error);
        },
      }
    );
  }, [sendCalls]);

  const isLoading = isSending || (!!callsId && callsStatus?.status === 'pending');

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
          className="bg-green-500 text-black text-xl sm:text-2xl py-5 sm:py-6 px-10 sm:px-12 font-black rounded-xl opacity-50"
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
          className="bg-gray-600 text-gray-400 text-2xl sm:text-3xl py-6 sm:py-8 px-12 sm:px-16 font-black rounded-xl cursor-not-allowed opacity-50"
        >
          GAME ENDED
        </button>
      ) : (
        <button
          onClick={handleSendOne}
          disabled={!!isLoading}
          className="bg-green-500 text-black hover:bg-green-400 text-2xl sm:text-3xl py-6 sm:py-8 px-12 sm:px-16 font-black rounded-xl transform hover:scale-105 transition-all shadow-2xl shadow-green-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
        >
          {isLoading ? (
            <span className="flex items-center gap-3">
              <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              CONFIRMING...
            </span>
          ) : (
            'SEND $1 OR NGMI 🚀'
          )}
        </button>
      )}

      {/* Error message */}
      {sendError && (
        <p className="mt-4 text-red-400 text-sm">
          Error: {sendError.message.slice(0, 100)}
        </p>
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
