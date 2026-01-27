import { NextRequest, NextResponse } from 'next/server';
import { isRedisConfigured } from '@/lib/redis';
import { sendNotificationToAll } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const APP_URL = process.env.NEXT_PUBLIC_URL || 'https://send-one-or-ngmi.vercel.app';

/**
 * API endpoint to send "new game started" notification
 *
 * POST /api/notifications/game-start - Send new game notification to all subscribers
 */
export async function POST(request: NextRequest) {
  // Verify secret if configured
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
    }, { status: 500 });
  }

  try {
    const title = 'New Game Started!';
    const body = 'Ready for an exercise in creative nihilism? 42 minutes on the clock. Will you make it?';

    const result = await sendNotificationToAll(title, body, APP_URL);

    return NextResponse.json({
      success: true,
      title,
      body,
      sent: result.sent,
      failed: result.failed,
    });
  } catch (error) {
    console.error('Game start notification error:', error);
    return NextResponse.json({
      error: 'Failed to send game start notification',
      details: String(error),
    }, { status: 500 });
  }
}
