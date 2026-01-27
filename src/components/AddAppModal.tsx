'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sdk } from '@farcaster/miniapp-sdk';

interface AddAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Modal prompting users to add the app to Farcaster/Base App for notifications
 * Uses sdk.actions.addMiniApp() to trigger the add flow
 */
export function AddAppModal({ isOpen, onClose }: AddAppModalProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddApp = async () => {
    setIsAdding(true);
    setError(null);

    try {
      await sdk.actions.addMiniApp();
      // Success - close modal
      onClose();
    } catch (err: any) {
      console.error('Failed to add app:', err);
      if (err?.message?.includes('RejectedByUser')) {
        setError('You declined to add the app. Tap "Add App" to try again.');
      } else if (err?.message?.includes('InvalidDomainManifest')) {
        setError('App configuration error. Please try again later.');
      } else {
        setError('Failed to add app. Please try again.');
      }
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="bg-gray-900 border border-green-500/30 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl shadow-green-500/20"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Icon */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-500/20 mb-4">
                <svg
                  className="w-8 h-8 text-green-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
                Stay in the Game!
              </h2>

              <p className="text-gray-400 text-base sm:text-lg">
                Add the app to get notifications when you&apos;re about to be{' '}
                <span className="text-red-400 font-bold">NGMI</span>.
              </p>
            </div>

            {/* Benefits */}
            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-3 text-gray-300">
                <span className="text-green-400">✓</span>
                <span>Get notified when timer is running low</span>
              </div>
              <div className="flex items-center gap-3 text-gray-300">
                <span className="text-green-400">✓</span>
                <span>Know when you&apos;re about to be bumped</span>
              </div>
              <div className="flex items-center gap-3 text-gray-300">
                <span className="text-green-400">✓</span>
                <span>Never miss a winning moment</span>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <p className="text-red-400 text-sm text-center mb-4">{error}</p>
            )}

            {/* Buttons */}
            <div className="space-y-3">
              <button
                onClick={handleAddApp}
                disabled={isAdding}
                className="w-full bg-green-500 hover:bg-green-400 text-black font-black text-lg py-4 rounded-xl transition-all transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg shadow-green-500/30"
              >
                {isAdding ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5\" viewBox="0 0 24 24">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Adding...
                  </span>
                ) : (
                  'Add App'
                )}
              </button>

              <button
                onClick={onClose}
                className="w-full text-gray-400 hover:text-white font-medium py-3 transition-colors"
              >
                Maybe Later
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
