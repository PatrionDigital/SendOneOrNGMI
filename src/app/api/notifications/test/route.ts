import { NextRequest, NextResponse } from 'next/server';
import { redis, isRedisConfigured } from '@/lib/redis';
import { sendNotificationToAll, getAllSubscribers, getNotificationToken } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const APP_URL = process.env.NEXT_PUBLIC_URL || 'https://send-one-or-ngmi.vercel.app';

/**
 * API endpoint to manually send a test notification
 *
 * GET /api/notifications/test - List all subscribers with token details
 * POST /api/notifications/test - Send test notification to all subscribers
 */
export async function GET(request: NextRequest) {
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
    const subscribers = await getAllSubscribers();

    // Get token details for each subscriber
    const subscribersWithDetails = await Promise.all(
      subscribers.map(async (s) => {
        const token = await getNotificationToken(s.fid, s.appFid);
        return {
          fid: s.fid,
          appFid: s.appFid,
          hasToken: !!token,
          tokenUrl: token?.url ? token.url.substring(0, 50) + '...' : null,
        };
      })
    );

    return NextResponse.json({
      success: true,
      subscriberCount: subscribers.length,
      subscribers: subscribersWithDetails,
    });
  } catch (error) {
    return NextResponse.json({
      error: 'Failed to get subscribers',
      details: String(error),
    }, { status: 500 });
  }
}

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
    // Get optional custom message from request body
    let title = 'Test Notification';
    let body = 'This is a test notification from Send $1 or NGMI!';

    try {
      const json = await request.json();
      if (json.title) title = json.title;
      if (json.body) body = json.body;
    } catch {
      // Use defaults if no body provided
    }

    // Get subscribers and their tokens for debugging
    const subscribers = await getAllSubscribers();
    const debugInfo: Array<{fid: number; appFid: number; response?: unknown; error?: string}> = [];

    for (const { fid, appFid } of subscribers) {
      const token = await getNotificationToken(fid, appFid);
      if (token) {
        try {
          const response = await fetch(token.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              notificationId: `test-${Date.now()}-${fid}`,
              title,
              body,
              targetUrl: APP_URL,
              tokens: [token.token],
            }),
          });
          const result = await response.json();
          debugInfo.push({ fid, appFid, response: result });
        } catch (err) {
          debugInfo.push({ fid, appFid, error: String(err) });
        }
      }
    }

    return NextResponse.json({
      success: true,
      title,
      body,
      subscriberCount: subscribers.length,
      debugInfo,
    });
  } catch (error) {
    console.error('Test notification error:', error);
    return NextResponse.json({
      error: 'Failed to send test notification',
      details: String(error),
    }, { status: 500 });
  }
}
