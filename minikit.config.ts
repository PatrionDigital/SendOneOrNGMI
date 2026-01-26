const ROOT_URL =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
  "http://localhost:3000";

/**
 * MiniApp configuration object. Must follow the mini app manifest specification.
 *
 * @see {@link https://docs.base.org/mini-apps/features/manifest}
 */
export const minikitConfig = {
  accountAssociation: {
    header: "eyJmaWQiOjEzODM3LCJ0eXBlIjoiY3VzdG9keSIsImtleSI6IjB4RTA3ZDcxMDBkYzIwOGY0NWJCN0UzMmQ0MWFmNTc3MGQxNzRlNkYwYiJ9",
    payload: "eyJkb21haW4iOiJzZW5kLW9uZS1vci1uZ21pLnZlcmNlbC5hcHAifQ",
    signature: "MHg5OTgzYzE5NGRmYTA0NDJiNDJkMThkYTBiZGE3Y2YxZDM0NTA3NzcyN2UzOWIwYTJjOTkyNjNhYzI1ZmI2NTVmMjQ4Nzc5NjY0MWQzZjlhNjdmYWIzZDUzYjZkNjNkMDYwYmU2ZGEzMmRhNGU4MDRjNDY5MjVhN2RmYzIzNzI3NDFj",
  },
  baseBuilder: {
    ownerAddress: "",
  },
  miniapp: {
    version: "1",
    name: "Send One or NGMI",
    subtitle: "Last 100 win everything",
    description:
      "A game-theoretic experiment where the last 100 people to send 1 USDC split the entire pot when a 42-minute countdown expires.",
    screenshotUrls: [],
    iconUrl: `${ROOT_URL}/icon.png`,
    splashImageUrl: `${ROOT_URL}/splash.png`,
    splashBackgroundColor: "#000000",
    homeUrl: ROOT_URL,
    webhookUrl: `${ROOT_URL}/api/webhook`,
    primaryCategory: "games",
    tags: ["game", "crypto", "base", "miniapp"],
    heroImageUrl: `${ROOT_URL}/og.png`,
    tagline: "Send One or NGMI",
    ogTitle: "Send One or NGMI",
    ogDescription:
      "Last 100 win everything. 42-minute countdown. Will you make it?",
    ogImageUrl: `${ROOT_URL}/og.png`,
  },
} as const;
