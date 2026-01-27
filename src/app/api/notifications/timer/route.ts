import { NextRequest, NextResponse } from 'next/server';
import { createPublicClient, http } from 'viem';
import { baseSepolia } from 'viem/chains';
import { redis, isRedisConfigured } from '@/lib/redis';
import { sendNotificationToAll } from '@/lib/notifications';
import { CONTRACT_ADDRESS, CONTRACT_ABI } from '@/lib/contract';

export const dynamic = 'force-dynamic';

const APP_URL = process.env.NEXT_PUBLIC_URL || 'https://send-one-or-ngmi.vercel.app';

// Notification thresholds in seconds
const NOTIFICATION_THRESHOLDS = [
  { seconds: 600, label: '10 minutes', key: '10min' },
  { seconds: 300, label: '5 minutes', key: '5min' },
  { seconds: 120, label: '2 minutes', key: '2min' },
];

// Create a public client for reading contract state
const publicClient = createPublicClient({
  chain: baseSepolia,
  transport: http(),
});

/**
 * API endpoint to check timer and send notifications
 * Should be called by a cron job every minute
 *
 * GET /api/notifications/timer - Check and send notifications
 * POST /api/notifications/timer - Same as GET (for cron compatibility)
 */
async function handleTimerNotifications(request: NextRequest) {
  // Verify cron secret if configured
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  if (!isRedisConfigured()) {
    return NextResponse.json({
      error: 'Redis not configured',
      message: 'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN',
    }, { status: 500 });
  }

  try {
    // Get current game state from contract
    const [timeRemaining, gameEnded, gameEndTime] = await Promise.all([
      publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'getTimeRemaining',
      }),
      publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'gameEnded',
      }),
      publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'gameEndTime',
      }),
    ]);

    const remainingSeconds = Number(timeRemaining);
    const currentGameEndTime = Number(gameEndTime);

    console.log(`Timer check: ${remainingSeconds}s remaining, gameEnded: ${gameEnded}`);

    // Don't send notifications if game has ended
    if (gameEnded) {
      return NextResponse.json({
        success: true,
        message: 'Game has ended - no notifications sent',
        timeRemaining: remainingSeconds,
      });
    }

    // Check each threshold
    const notifications: string[] = [];

    for (const threshold of NOTIFICATION_THRESHOLDS) {
      // Check if we're within the threshold window (threshold to threshold-60 seconds)
      if (remainingSeconds <= threshold.seconds && remainingSeconds > threshold.seconds - 60) {
        // Create a unique key for this notification based on game end time
        const notificationKey = `timer_notification:${currentGameEndTime}:${threshold.key}`;

        // Check if we've already sent this notification
        const alreadySent = await redis.get(notificationKey);

        if (!alreadySent) {
          // Send notification
          const title = `${threshold.label} left!`;
          const body = remainingSeconds <= 120
            ? `NGMI ALERT! Only ${threshold.label} until the game ends!`
            : `Only ${threshold.label} left! Send $1 to stay in the game.`;

          const result = await sendNotificationToAll(title, body, APP_URL);

          // Mark as sent (expire after 1 hour to clean up old keys)
          await redis.set(notificationKey, 'sent', { ex: 3600 });

          notifications.push(`Sent ${threshold.label} notification: ${result.sent} success, ${result.failed} failed`);
          console.log(`Sent ${threshold.label} notification: ${result.sent} success, ${result.failed} failed`);
        } else {
          notifications.push(`${threshold.label} notification already sent`);
        }
      }
    }

    return NextResponse.json({
      success: true,
      timeRemaining: remainingSeconds,
      gameEnded,
      notifications,
    });
  } catch (error) {
    console.error('Timer notification error:', error);
    return NextResponse.json({
      error: 'Failed to check timer',
      details: String(error),
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return handleTimerNotifications(request);
}

export async function POST(request: NextRequest) {
  return handleTimerNotifications(request);
}
