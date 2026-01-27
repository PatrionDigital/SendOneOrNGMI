import { NextRequest, NextResponse } from 'next/server';
import {
  parseWebhookEvent,
  verifyAppKeyWithNeynar,
} from '@farcaster/miniapp-node';
import {
  saveNotificationToken,
  deleteNotificationToken,
} from '@/lib/notifications';

export const dynamic = 'force-dynamic';

/**
 * Webhook endpoint for Farcaster Mini-App events
 * Handles notification token management
 */
export async function POST(request: NextRequest) {
  try {
    const requestJson = await request.json();

    // Log raw webhook for debugging
    console.log('Webhook received:', JSON.stringify(requestJson, null, 2));

    // Parse and verify the webhook event
    let data;
    try {
      data = await parseWebhookEvent(requestJson, verifyAppKeyWithNeynar);
    } catch (parseError) {
      console.error('Failed to parse webhook event:', parseError);
      // Still return 200 to prevent retries for invalid events
      return NextResponse.json({ success: false, error: 'Invalid event' });
    }

    const { fid, appFid, event } = data;
    const eventType = event.event;
    console.log(`Webhook event: ${eventType} for fid:${fid} appFid:${appFid}`);

    // Handle different event types
    switch (eventType) {
      case 'miniapp_added':
      case 'notifications_enabled':
        // Store the notification token
        if (event.notificationDetails) {
          await saveNotificationToken(fid, appFid, {
            url: event.notificationDetails.url,
            token: event.notificationDetails.token,
          });
          console.log(`Saved notification token for fid:${fid}`);
        }
        break;

      case 'miniapp_removed':
      case 'notifications_disabled':
        // Remove the notification token
        await deleteNotificationToken(fid, appFid);
        console.log(`Removed notification token for fid:${fid}`);
        break;

      default:
        console.log('Unknown webhook event:', eventType);
    }

    // Must return 200 quickly to avoid timeout
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    // Return 200 anyway to prevent endless retries
    return NextResponse.json({ success: false, error: 'Internal error' });
  }
}

/**
 * Health check for webhook endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'Webhook endpoint is running',
  });
}
