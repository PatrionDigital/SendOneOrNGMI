'use client';

import { useState, useEffect } from 'react';

interface FarcasterUser {
  fid: number;
  username: string;
  display_name: string;
  pfp_url: string;
}

interface FarcasterProfilesCache {
  [address: string]: FarcasterUser | null;
}

// Global cache to avoid refetching
const profileCache: FarcasterProfilesCache = {};

/**
 * Hook to fetch Farcaster profiles by Ethereum addresses
 * Uses Neynar API to look up users by their verified addresses
 */
export function useFarcasterProfiles(addresses: readonly `0x${string}`[]) {
  const [profiles, setProfiles] = useState<FarcasterProfilesCache>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchProfiles = async () => {
      // Filter out zero addresses and already cached addresses
      const addressesToFetch = addresses.filter(
        (addr) =>
          addr !== '0x0000000000000000000000000000000000000000' &&
          profileCache[addr.toLowerCase()] === undefined
      );

      if (addressesToFetch.length === 0) {
        // Return cached profiles
        const cached: FarcasterProfilesCache = {};
        addresses.forEach((addr) => {
          const lower = addr.toLowerCase();
          if (profileCache[lower] !== undefined) {
            cached[lower] = profileCache[lower];
          }
        });
        setProfiles(cached);
        return;
      }

      setIsLoading(true);

      try {
        // Batch fetch in chunks of 100 (Neynar limit)
        const chunks: `0x${string}`[][] = [];
        for (let i = 0; i < addressesToFetch.length; i += 100) {
          chunks.push(addressesToFetch.slice(i, i + 100));
        }

        for (const chunk of chunks) {
          const addressList = chunk.map((a) => a.toLowerCase()).join(',');

          const response = await fetch(
            `/api/farcaster/profiles?addresses=${encodeURIComponent(addressList)}`
          );

          if (response.ok) {
            const data = await response.json();

            // Cache the results
            chunk.forEach((addr) => {
              const lower = addr.toLowerCase();
              const user = data[lower];
              profileCache[lower] = user || null;
            });
          } else {
            // Mark as null (not found) to avoid refetching
            chunk.forEach((addr) => {
              profileCache[addr.toLowerCase()] = null;
            });
          }
        }
      } catch (error) {
        console.error('Error fetching Farcaster profiles:', error);
        // Mark as null to avoid refetching on error
        addressesToFetch.forEach((addr) => {
          profileCache[addr.toLowerCase()] = null;
        });
      } finally {
        setIsLoading(false);

        // Build final profiles object from cache
        const result: FarcasterProfilesCache = {};
        addresses.forEach((addr) => {
          const lower = addr.toLowerCase();
          if (profileCache[lower] !== undefined) {
            result[lower] = profileCache[lower];
          }
        });
        setProfiles(result);
      }
    };

    fetchProfiles();
  }, [addresses.join(',')]); // Dependency on joined addresses string

  return { profiles, isLoading };
}
