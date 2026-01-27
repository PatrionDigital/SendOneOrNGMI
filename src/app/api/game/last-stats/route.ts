import { NextRequest, NextResponse } from 'next/server';
import { redis, isRedisConfigured } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const REDIS_KEY = 'last_game_stats';

export interface LastGameStats {
  potValue: string; // Stored as string to handle bigint serialization
  payoutPerWinner: string;
  winnerCount: number;
  endedAt: number; // Unix timestamp
}

/**
 * GET /api/game/last-stats
 * Retrieves the last game's stats from Redis
 */
export async function GET() {
  if (!isRedisConfigured()) {
    return NextResponse.json({
      error: 'Redis not configured',
    }, { status: 500 });
  }

  try {
    const stats = await redis.get<LastGameStats>(REDIS_KEY);

    if (!stats) {
      return NextResponse.json({
        stats: null,
        message: 'No previous game stats found',
      });
    }

    return NextResponse.json({
      stats,
    });
  } catch (error) {
    console.error('Error fetching last game stats:', error);
    return NextResponse.json({
      error: 'Failed to fetch stats',
      details: String(error),
    }, { status: 500 });
  }
}

/**
 * POST /api/game/last-stats
 * Stores the current game's stats when it ends
 * Body: { potValue: string, payoutPerWinner: string, winnerCount: number }
 */
/**
 * DELETE /api/game/last-stats
 * Clears the last game stats from Redis (for testing/dev purposes)
 */
export async function DELETE() {
  if (!isRedisConfigured()) {
    return NextResponse.json({
      error: 'Redis not configured',
    }, { status: 500 });
  }

  try {
    await redis.del(REDIS_KEY);
    console.log('Cleared last game stats');

    return NextResponse.json({
      success: true,
      message: 'Last game stats cleared',
    });
  } catch (error) {
    console.error('Error clearing last game stats:', error);
    return NextResponse.json({
      error: 'Failed to clear stats',
      details: String(error),
    }, { status: 500 });
  }
}

/**
 * POST /api/game/last-stats
 * Stores the current game's stats when it ends
 * Body: { potValue: string, payoutPerWinner: string, winnerCount: number }
 */
export async function POST(request: NextRequest) {
  if (!isRedisConfigured()) {
    return NextResponse.json({
      error: 'Redis not configured',
    }, { status: 500 });
  }

  try {
    const body = await request.json();
    const { potValue, payoutPerWinner, winnerCount } = body;

    // Validate required fields
    if (!potValue || !payoutPerWinner || winnerCount === undefined) {
      return NextResponse.json({
        error: 'Missing required fields: potValue, payoutPerWinner, winnerCount',
      }, { status: 400 });
    }

    // Validate values
    try {
      const pot = BigInt(potValue);
      const payout = BigInt(payoutPerWinner);
      if (pot < BigInt(0) || payout < BigInt(0)) {
        throw new Error('Values must be non-negative');
      }
    } catch {
      return NextResponse.json({
        error: 'Invalid potValue or payoutPerWinner - must be valid non-negative numbers',
      }, { status: 400 });
    }

    if (typeof winnerCount !== 'number' || winnerCount < 0 || winnerCount > 100) {
      return NextResponse.json({
        error: 'Invalid winnerCount - must be a number between 0 and 100',
      }, { status: 400 });
    }

    const stats: LastGameStats = {
      potValue: potValue.toString(),
      payoutPerWinner: payoutPerWinner.toString(),
      winnerCount,
      endedAt: Date.now(),
    };

    // Store in Redis (no expiration - we always want to show the last game)
    await redis.set(REDIS_KEY, stats);

    console.log('Stored last game stats:', stats);

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (error) {
    console.error('Error storing last game stats:', error);
    return NextResponse.json({
      error: 'Failed to store stats',
      details: String(error),
    }, { status: 500 });
  }
}
