import { redis, isRedisConfigured } from './redis';

/**
 * Notification token details stored per user
 */
export interface NotificationDetails {
  url: string;
  token: string;
}

/**
 * Storage key format: notification:{fid}:{appFid}
 */
function getStorageKey(fid: number, appFid: number): string {
  return `notification:${fid}:${appFid}`;
}

/**
 * Store notification token for a user
 */
export async function saveNotificationToken(
  fid: number,
  appFid: number,
  details: NotificationDetails
): Promise<void> {
  if (!isRedisConfigured()) {
    console.warn('Redis not configured - notification token not saved');
    return;
  }

  const key = getStorageKey(fid, appFid);
  await redis.set(key, JSON.stringify(details));

  // Also add to the set of all notification subscribers
  await redis.sadd('notification:subscribers', `${fid}:${appFid}`);

  console.log(`Saved notification token for fid:${fid} appFid:${appFid}`);
}

/**
 * Delete notification token for a user
 */
export async function deleteNotificationToken(
  fid: number,
  appFid: number
): Promise<void> {
  if (!isRedisConfigured()) {
    console.warn('Redis not configured - notification token not deleted');
    return;
  }

  const key = getStorageKey(fid, appFid);
  await redis.del(key);
  await redis.srem('notification:subscribers', `${fid}:${appFid}`);

  console.log(`Deleted notification token for fid:${fid} appFid:${appFid}`);
}

/**
 * Get notification token for a user
 */
export async function getNotificationToken(
  fid: number,
  appFid: number
): Promise<NotificationDetails | null> {
  if (!isRedisConfigured()) {
    return null;
  }

  const key = getStorageKey(fid, appFid);
  const data = await redis.get<string>(key);

  if (!data) return null;

  return typeof data === 'string' ? JSON.parse(data) : data;
}

/**
 * Get all notification subscribers
 * Returns array of {fid, appFid} pairs
 */
export async function getAllSubscribers(): Promise<Array<{ fid: number; appFid: number }>> {
  if (!isRedisConfigured()) {
    return [];
  }

  const members = await redis.smembers('notification:subscribers');

  return members.map((member) => {
    const [fid, appFid] = member.split(':').map(Number);
    return { fid, appFid };
  });
}

/**
 * Send a notification to a specific user
 */
export async function sendNotification(
  fid: number,
  appFid: number,
  title: string,
  body: string,
  targetUrl: string
): Promise<{ success: boolean; error?: string }> {
  const details = await getNotificationToken(fid, appFid);

  if (!details) {
    return { success: false, error: 'No notification token found' };
  }

  try {
    const response = await fetch(details.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        notificationId: `timer-${Date.now()}-${fid}`,
        title,
        body,
        targetUrl,
        tokens: [details.token],
      }),
    });

    const responseData = await response.json();
    // Handle nested result format from Farcaster API
    const result = responseData.result || responseData;

    // Check for invalid tokens and clean them up
    if (result.invalidTokens?.includes(details.token)) {
      await deleteNotificationToken(fid, appFid);
      return { success: false, error: 'Token invalid - removed' };
    }

    if (result.successfulTokens?.includes(details.token)) {
      return { success: true };
    }

    if (result.rateLimitedTokens?.includes(details.token)) {
      return { success: false, error: 'Rate limited' };
    }

    return { success: false, error: 'Unknown response' };
  } catch (error) {
    console.error('Failed to send notification:', error);
    return { success: false, error: String(error) };
  }
}

/**
 * Send notification to all subscribers
 */
export async function sendNotificationToAll(
  title: string,
  body: string,
  targetUrl: string
): Promise<{ sent: number; failed: number }> {
  const subscribers = await getAllSubscribers();

  let sent = 0;
  let failed = 0;

  // Batch notifications by URL to reduce API calls
  const tokensByUrl = new Map<string, Array<{ fid: number; appFid: number; token: string }>>();

  for (const { fid, appFid } of subscribers) {
    const details = await getNotificationToken(fid, appFid);
    if (details) {
      const existing = tokensByUrl.get(details.url) || [];
      existing.push({ fid, appFid, token: details.token });
      tokensByUrl.set(details.url, existing);
    }
  }

  // Send batched notifications (max 100 tokens per request)
  for (const [url, tokens] of tokensByUrl) {
    // Batch in groups of 100
    for (let i = 0; i < tokens.length; i += 100) {
      const batch = tokens.slice(i, i + 100);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            notificationId: `timer-broadcast-${Date.now()}`,
            title,
            body,
            targetUrl,
            tokens: batch.map(t => t.token),
          }),
        });

        const responseData = await response.json();
        // Handle nested result format from Farcaster API
        const result = responseData.result || responseData;

        sent += result.successfulTokens?.length || 0;
        failed += (result.invalidTokens?.length || 0) + (result.rateLimitedTokens?.length || 0);

        // Clean up invalid tokens
        if (result.invalidTokens?.length > 0) {
          for (const invalidToken of result.invalidTokens) {
            const tokenInfo = batch.find(t => t.token === invalidToken);
            if (tokenInfo) {
              await deleteNotificationToken(tokenInfo.fid, tokenInfo.appFid);
            }
          }
        }
      } catch (error) {
        console.error('Batch notification failed:', error);
        failed += batch.length;
      }
    }
  }

  console.log(`Sent notifications: ${sent} success, ${failed} failed`);
  return { sent, failed };
}
