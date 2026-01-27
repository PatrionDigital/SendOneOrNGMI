'use client';

import { useComposeCast } from '@coinbase/onchainkit/minikit';

const APP_URL = process.env.NEXT_PUBLIC_URL || 'https://send-one-or-ngmi.vercel.app';

interface ShareButtonProps {
  position?: number;
  url?: string;
}

/**
 * Share button that opens Farcaster cast composer
 * Uses the app URL which will show the miniapp embed with og.png image
 * @param position - User's queue position (required to enable sharing)
 * @param url - Optional custom URL to embed (defaults to APP_URL)
 */
export function ShareButton({ position, url }: ShareButtonProps) {
  const { composeCast } = useComposeCast();

  const isDisabled = !position || position === 0;

  const handleShare = () => {
    if (isDisabled) return;

    // The app URL will display the miniapp embed card with og.png
    const text = `I'm #${position} in "Send $1 or NGMI" 🎰\n\nLast 100 entries split the pot when the 42-min timer hits zero.\n\nWill I make it? 👀`;

    composeCast({
      text,
      embeds: [url || APP_URL],
    });
  };

  return (
    <button
      onClick={handleShare}
      disabled={isDisabled}
      className={`
        flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-base
        transition-all duration-200
        ${
          isDisabled
            ? 'bg-gray-800 text-gray-500 cursor-not-allowed opacity-50'
            : 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40'
        }
      `}
    >
      <svg
        className="w-5 h-5"
        fill="currentColor"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z" />
      </svg>
      Share on Farcaster
    </button>
  );
}
