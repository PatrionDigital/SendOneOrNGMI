'use client';

import { motion } from 'framer-motion';
import { QUEUE_SIZE, formatUSDC } from '@/lib/contract';

interface PotStatsProps {
  potValue: bigint;
  totalEntries: bigint;
}

/**
 * Displays pot statistics including total value, entries, and estimated payout
 * @param potValue - Total pot value in USDC (6 decimals)
 * @param totalEntries - Total number of entries
 * @param estimatedPayout - Estimated payout per winner in USDC (6 decimals)
 */
export function PotStats({ potValue, totalEntries }: PotStatsProps) {
  const potUsd = potValue ? formatUSDC(potValue) : '0.00';
  const entriesNum = totalEntries ? Number(totalEntries) : 0;

  // Calculate payout based on actual participants (capped at 100)
  // This gives a more meaningful estimate when there are fewer than 100 entries
  const activeWinners = Math.min(entriesNum, QUEUE_SIZE) || 1;
  const effectivePayout = potValue ? potValue / BigInt(activeWinners) : BigInt(0);
  const payoutUsd = formatUSDC(effectivePayout);
  const isFullQueue = entriesNum >= QUEUE_SIZE;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {/* Total Pot */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-br from-green-900/30 to-green-950/50 border border-green-500/30 rounded-xl p-6 text-center"
        >
          <p className="text-gray-400 text-sm uppercase tracking-wider mb-2">
            💰 Total Pot
          </p>
          <p className="text-3xl sm:text-4xl font-black text-green-400 font-mono">
            ${potUsd}
          </p>
          <p className="text-gray-500 text-sm mt-1">USDC</p>
        </motion.div>

        {/* Total Entries */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-gray-900/50 to-gray-950/50 border border-gray-700/50 rounded-xl p-6 text-center"
        >
          <p className="text-gray-400 text-sm uppercase tracking-wider mb-2">
            📈 Total Entries
          </p>
          <p className="text-3xl sm:text-4xl font-black text-white font-mono">
            {entriesNum.toLocaleString()}
          </p>
          <p className="text-gray-500 text-sm mt-1">
            Last {QUEUE_SIZE} win
          </p>
        </motion.div>

        {/* Payout Per Winner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-br from-yellow-900/20 to-yellow-950/30 border border-yellow-500/30 rounded-xl p-6 text-center"
        >
          <p className="text-gray-400 text-sm uppercase tracking-wider mb-2">
            🏆 Payout Per Winner
          </p>
          <p className="text-3xl sm:text-4xl font-black text-yellow-400 font-mono">
            ${payoutUsd}
          </p>
          <p className="text-gray-500 text-sm mt-1">
            {isFullQueue ? 'USDC each' : `split among ${activeWinners}`}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
