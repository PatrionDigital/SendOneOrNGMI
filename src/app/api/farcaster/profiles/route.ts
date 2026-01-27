import { NextRequest, NextResponse } from 'next/server';

const NEYNAR_API_KEY = process.env.NEYNAR_API_KEY;

interface NeynarUser {
  fid: number;
  username: string;
  display_name: string;
  pfp_url: string;
  verified_addresses: {
    eth_addresses: string[];
  };
}

// Neynar API wraps the response in a property
interface NeynarApiResponse {
  [address: string]: NeynarUser[];
}

/**
 * API route to fetch Farcaster profiles by Ethereum addresses
 * Uses Neynar API to look up users by their verified addresses
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const addresses = searchParams.get('addresses');

  if (!addresses) {
    return NextResponse.json({ error: 'Missing addresses parameter' }, { status: 400 });
  }

  // If no API key, return empty (graceful degradation)
  if (!NEYNAR_API_KEY) {
    console.warn('NEYNAR_API_KEY not configured - Farcaster profiles disabled');
    return NextResponse.json({});
  }

  try {
    const response = await fetch(
      `https://api.neynar.com/v2/farcaster/user/bulk-by-address?addresses=${encodeURIComponent(addresses)}`,
      {
        headers: {
          accept: 'application/json',
          'x-api-key': NEYNAR_API_KEY,
        },
        next: { revalidate: 300 }, // Cache for 5 minutes
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Neynar API error:', response.status, errorText);
      return NextResponse.json({});
    }

    const rawData = await response.json();

    // Neynar returns { [address]: [users] } directly at the root level
    const data: NeynarApiResponse = rawData;

    // Transform to simpler format: { address: { fid, username, display_name, pfp_url } }
    const result: Record<string, { fid: number; username: string; display_name: string; pfp_url: string } | null> = {};

    for (const [address, users] of Object.entries(data)) {
      if (Array.isArray(users) && users.length > 0) {
        const user = users[0]; // Take first user if multiple
        result[address.toLowerCase()] = {
          fid: user.fid,
          username: user.username,
          display_name: user.display_name,
          pfp_url: user.pfp_url,
        };
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching Farcaster profiles:', error);
    return NextResponse.json({});
  }
}
