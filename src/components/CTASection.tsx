'use client';

import { useState, useCallback, useEffect } from 'react';
import { Wallet, ConnectWallet } from '@coinbase/onchainkit/wallet';
import { useAccount, useReadContract, useSendCalls, useCallsStatus } from 'wagmi';
import { encodeFunctionData } from 'viem';
import Confetti from 'react-confetti';
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  USDC_ADDRESS,
  ERC20_ABI,
  ENTRY_FEE_USDC,
  BASE_CHAIN_ID,
} from '@/lib/contract';

interface CTASectionProps {
  gameEnded?: boolean;
  payoutComplete?: boolean; // true when totalPotValue == 0 after game ended
}

/**
 * Main call-to-action section with the "Send $1" button
 * Uses EIP-5792 wallet_sendCalls for batched approve + entry in single confirmation
 */
export function CTASection({ gameEnded = false, payoutComplete = false }: CTASectionProps) {
  const { address, isConnected } = useAccount();
  const [showConfetti, setShowConfetti] = useState(false);
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 });
  const [isMounted, setIsMounted] = useState(false);
  const [txStatus, setTxStatus] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingCallsId, setPendingCallsId] = useState<string | null>(null);

  // Set mounted state and get window size after hydration
  useEffect(() => {
    setIsMounted(true);
    setWindowSize({ width: window.innerWidth, height: window.innerHeight });
  }, []);

  // Read user's USDC balance
  const { data: usdcBalance, refetch: refetchBalance } = useReadContract({
    address: USDC_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: BASE_CHAIN_ID,
    query: {
      enabled: !!address,
    },
  });

  // Read current allowance for the game contract
  const { data: currentAllowance, refetch: refetchAllowance } = useReadContract({
    address: USDC_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: address ? [address, CONTRACT_ADDRESS] : undefined,
    chainId: BASE_CHAIN_ID,
    query: {
      enabled: !!address,
    },
  });

  // EIP-5792 batch transaction hook
  const { sendCalls, data: callsId, isPending: isSendingCalls, error: sendCallsError } = useSendCalls();

  // Track batch transaction status
  const { data: callsStatus } = useCallsStatus({
    id: pendingCallsId || '',
    query: {
      enabled: !!pendingCallsId,
      refetchInterval: 1000, // Poll every second
    },
  });

  // Handle calls status changes
  useEffect(() => {
    if (!pendingCallsId || !callsStatus) return;

    // Status codes: 'pending' | 'success' | 'failure'
    if (callsStatus.status === 'success') {
      // Success!
      setTxStatus('');
      setIsProcessing(false);
      setPendingCallsId(null);
      setShowConfetti(true);
      refetchBalance();
      refetchAllowance();
      setTimeout(() => setShowConfetti(false), 5000);
    } else if (callsStatus.status === 'failure') {
      // Transaction failed
      setError('Transaction failed');
      setIsProcessing(false);
      setTxStatus('');
      setPendingCallsId(null);
    }
  }, [callsStatus, pendingCallsId, refetchBalance, refetchAllowance]);

  // Handle callsId when returned from sendCalls
  useEffect(() => {
    if (callsId?.id) {
      setPendingCallsId(callsId.id);
      setTxStatus('Confirming transaction...');
    }
  }, [callsId]);

  // Handle sendCalls errors
  useEffect(() => {
    if (sendCallsError) {
      console.error('Send calls error:', sendCallsError);
      setError(sendCallsError.message || 'Transaction failed');
      setIsProcessing(false);
      setTxStatus('');
      setPendingCallsId(null);
    }
  }, [sendCallsError]);

  // Check if user has enough USDC (1 USDC = 1000000 units with 6 decimals)
  const hasEnoughUSDC = usdcBalance !== undefined && BigInt(usdcBalance as bigint) >= ENTRY_FEE_USDC;
  const formattedBalance = usdcBalance !== undefined
    ? (Number(usdcBalance as bigint) / 1_000_000).toFixed(2)
    : '0.00';

  // Build batch calls for approve + action
  const buildCalls = useCallback((actionFunctionName: 'sendOne' | 'restartGame') => {
    const allowance = currentAllowance as bigint | undefined;
    const needsApproval = !allowance || allowance < ENTRY_FEE_USDC;

    const calls: { to: `0x${string}`; data: `0x${string}` }[] = [];

    // Add approve call if needed
    if (needsApproval) {
      const approveData = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACT_ADDRESS, ENTRY_FEE_USDC],
      });
      calls.push({ to: USDC_ADDRESS, data: approveData });
    }

    // Add the main action call
    const actionData = encodeFunctionData({
      abi: CONTRACT_ABI,
      functionName: actionFunctionName,
    });
    calls.push({ to: CONTRACT_ADDRESS, data: actionData });

    return calls;
  }, [currentAllowance]);

  const handleSendOne = useCallback(async () => {
    setIsProcessing(true);
    setError(null);
    setPendingCallsId(null);

    // Check balance before attempting transaction
    if (!hasEnoughUSDC) {
      setError(`Insufficient USDC balance. You need 1 USDC but have ${formattedBalance} USDC.`);
      setIsProcessing(false);
      return;
    }

    try {
      const calls = buildCalls('sendOne');
      const needsApproval = calls.length > 1;

      setTxStatus(needsApproval ? 'Approve & enter in wallet...' : 'Confirm entry in wallet...');

      sendCalls({
        calls,
        chainId: BASE_CHAIN_ID,
      });
    } catch (err: unknown) {
      console.error('Transaction error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Transaction failed';
      setError(errorMessage);
      setIsProcessing(false);
      setTxStatus('');
    }
  }, [hasEnoughUSDC, formattedBalance, buildCalls, sendCalls]);

  // Handler for restarting the game (pays 1 USDC, becomes first player)
  const handleRestartGame = useCallback(async () => {
    setIsProcessing(true);
    setError(null);
    setPendingCallsId(null);

    // Check balance before attempting transaction
    if (!hasEnoughUSDC) {
      setError(`Insufficient USDC balance. You need 1 USDC but have ${formattedBalance} USDC.`);
      setIsProcessing(false);
      return;
    }

    try {
      const calls = buildCalls('restartGame');
      const needsApproval = calls.length > 1;

      setTxStatus(needsApproval ? 'Approve & start game...' : 'Starting new game...');

      sendCalls({
        calls,
        chainId: BASE_CHAIN_ID,
      });
    } catch (err: unknown) {
      console.error('Restart game error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to restart game';
      setError(errorMessage);
      setIsProcessing(false);
      setTxStatus('');
    }
  }, [hasEnoughUSDC, formattedBalance, buildCalls, sendCalls]);

  const getButtonText = () => {
    if (txStatus) return txStatus.toUpperCase();
    if (gameEnded && payoutComplete) return 'START NEW GAME 🎮';
    return 'SEND $1 OR NGMI 🚀';
  };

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
      ) : gameEnded && !payoutComplete ? (
        <button
          disabled
          className="bg-gray-600 text-gray-400 text-2xl sm:text-3xl py-6 sm:py-8 px-12 sm:px-16 font-black rounded-xl cursor-not-allowed opacity-50"
        >
          AWAITING PAYOUT
        </button>
      ) : (
        <button
          onClick={gameEnded && payoutComplete ? handleRestartGame : handleSendOne}
          disabled={isProcessing || isSendingCalls}
          className={`${gameEnded && payoutComplete ? 'bg-blue-500 hover:bg-blue-400 shadow-blue-500/50' : 'bg-green-500 hover:bg-green-400 shadow-green-500/50'} text-black text-2xl sm:text-3xl py-6 sm:py-8 px-12 sm:px-16 font-black rounded-xl transform hover:scale-105 transition-all shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none`}
        >
          {isProcessing || isSendingCalls ? (
            <span className="flex items-center justify-center gap-3">
              <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              {getButtonText()}
            </span>
          ) : (
            getButtonText()
          )}
        </button>
      )}

      {/* Error message */}
      {error && (
        <p className="mt-4 text-red-400 text-sm">
          Error: {error.slice(0, 100)}
        </p>
      )}

      {/* Gas sponsorship notice */}
      <p className="mt-6 text-gray-500 text-sm flex items-center justify-center gap-2">
        <span className="inline-block w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        Gas sponsored by Base Paymaster • No fees • Instant
      </p>

      {/* Connected address and balance indicator */}
      {isMounted && isConnected && address && (
        <div className="mt-4 space-y-1">
          <p className="text-gray-600 text-xs font-mono">
            Connected: {address.slice(0, 6)}...{address.slice(-4)}
          </p>
          <p className={`text-xs font-mono ${hasEnoughUSDC ? 'text-green-500' : 'text-yellow-500'}`}>
            Balance: {formattedBalance} USDC {!hasEnoughUSDC && '(need 1 USDC to play)'}
          </p>
        </div>
      )}
    </div>
  );
}
