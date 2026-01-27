'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface DisclaimerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Modal overlay displaying legal disclaimer
 */
export function DisclaimerModal({ isOpen, onClose }: DisclaimerModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 max-w-lg mx-auto bg-gray-900 border border-gray-700 rounded-2xl p-6 z-50 max-h-[80vh] overflow-y-auto"
          >
            {/* Close button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>

            {/* Content */}
            <h2 className="text-xl font-bold text-white mb-4">Disclaimer</h2>

            <div className="text-gray-300 text-sm space-y-4">
              <p>
                <strong className="text-white">Use at Your Own Risk.</strong> This application is provided "as is" without warranties of any kind. By using this app, you acknowledge and accept full responsibility for any and all risks associated with your participation.
              </p>

              <p>
                <strong className="text-white">No Financial Advice.</strong> Nothing in this application constitutes financial, investment, legal, or tax advice. You are solely responsible for evaluating the risks and merits of any transaction.
              </p>

              <p>
                <strong className="text-white">Smart Contract Risk.</strong> Blockchain transactions are irreversible. Smart contracts may contain bugs or vulnerabilities. You may lose some or all of your funds.
              </p>

              <p>
                <strong className="text-white">Regulatory Compliance.</strong> You are responsible for ensuring your use of this application complies with all applicable laws and regulations in your jurisdiction.
              </p>

              <p className="text-gray-500 text-xs pt-2 border-t border-gray-700">
                By continuing to use this application, you agree to these terms and accept all associated risks.
              </p>
            </div>

            <button
              onClick={onClose}
              className="mt-6 w-full py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors"
            >
              I Understand
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
