# Project Guidelines - Send $1 or NGMI

## Overview

This document provides architectural guidelines, coding standards, and implementation patterns for the "Send $1 or NGMI" Mini-App project.

---

## Architecture Principles

### 1. Mini-App First Design

This is a **Mini-App** designed to run inside Farcaster clients (Warpcast, Base App). All design decisions must consider the iframe context:

- **No localStorage/sessionStorage** - These APIs are blocked in Mini-App iframes
- **No HTML `<form>` tags** - Blocked in iframe context; use `onClick` handlers instead
- **Frame lifecycle** - Must call `setFrameReady()` to signal the app has loaded
- **Mobile-first** - Primary usage is on mobile within Farcaster apps

### 2. Security Model

**Trust Hierarchy:**
1. User context (`context.user.fid`, etc.) is **NOT authenticated** - use only for UX
2. For actual auth, use `useAuthenticate()` which provides cryptographic proof
3. Paymaster URL must be proxied server-side to hide credentials

**Contract Security:**
- ReentrancyGuard on all state-changing functions
- Batch payout pattern (no individual withdrawals during game)
- Owner pause mechanism for emergencies only

### 3. Gas Sponsorship Strategy

All user transactions should be gasless via Base Paymaster:

```typescript
// Transaction pattern with gas sponsorship
<Transaction
  contracts={contracts}
  capabilities={{
    paymasterService: {
      url: '/api/paymaster', // Proxy, never expose raw URL
    },
  }}
>
  <TransactionButton text="SEND $1 OR NGMI" />
</Transaction>
```

---

## Directory Structure

```
SendOneOrNGMI/
├── contracts/                 # Solidity smart contract
│   ├── SendOneOrNGMI.sol     # Main game contract
│   ├── script/               # Deployment scripts
│   └── test/                 # Foundry tests
├── src/
│   ├── app/                  # Next.js App Router
│   │   ├── api/              # API routes
│   │   │   ├── paymaster/    # Paymaster proxy (CRITICAL)
│   │   │   └── webhook/      # Farcaster webhooks
│   │   ├── .well-known/      # Farcaster manifest
│   │   ├── layout.tsx        # Root layout with providers
│   │   └── page.tsx          # Main game page
│   ├── components/           # React components
│   ├── lib/                  # Utilities, contract config
│   └── providers/            # Context providers
├── public/                   # Static assets
├── tests/                    # Frontend tests (Vitest)
└── docs/spec/                # This documentation
```

---

## Coding Standards

### TypeScript

- **Strict mode** enabled in `tsconfig.json`
- Use explicit return types on exported functions
- Prefer `const` assertions for constants
- Use `as const` for literal types

```typescript
// Good
export const QUEUE_SIZE = 100 as const;
export function getTimeRemaining(): number { ... }

// Avoid
export var queueSize = 100;
export function getTimeRemaining() { ... }
```

### React Patterns

#### 1. Component Files
- One component per file
- Export from `components/index.ts` barrel file
- Use PascalCase for component files

#### 2. Hooks Usage
```typescript
// Contract reads - always use refetchInterval for real-time data
const { data: timeRemaining } = useReadContract({
  address: CONTRACT_ADDRESS,
  abi: CONTRACT_ABI,
  functionName: 'getTimeRemaining',
  query: { refetchInterval: 1000 }, // 1 second for countdown
});

// Less urgent data can use 5000ms
const { data: potValue } = useReadContract({
  // ...
  query: { refetchInterval: 5000 },
});
```

#### 3. Safe Data Handling
Always provide safe defaults for contract data:

```typescript
const safeTimeRemaining = Number(timeRemaining ?? 0);
const safePotValue = potValue ?? BigInt(0);
const safeQueue: readonly `0x${string}`[] = Array.isArray(queue) ? queue : [];
```

### Solidity Standards

- Solidity 0.8.20 (matches OpenZeppelin)
- Use NatSpec comments for all public functions
- Events for all state changes
- Constants in SCREAMING_SNAKE_CASE

```solidity
/// @notice Send exactly 0.001 ETH to enter the game
/// @dev Adds sender to circular queue and resets 42-minute countdown
function sendOne() external payable nonReentrant {
    // Implementation
}
```

---

## State Management

### Contract State (Source of Truth)

| State Variable | Type | Update Frequency | Polling Interval |
|----------------|------|------------------|------------------|
| `gameEndTime` | uint256 | On each entry | 1000ms |
| `totalPotValue` | uint256 | On each entry | 5000ms |
| `winnerQueue` | address[100] | On each entry | 5000ms |
| `gameActive` | bool | On end/pause | 5000ms |
| `gameEnded` | bool | On endGame() | 5000ms |

### Frontend State (Derived)

| Derived Value | Source | Computation |
|---------------|--------|-------------|
| `timeRemaining` | `gameEndTime` | `gameEndTime - block.timestamp` |
| `estimatedPayout` | `totalPotValue` | `totalPotValue / 100` |
| `isUrgent` | `timeRemaining` | `timeRemaining < 600` |
| `isCritical` | `timeRemaining` | `timeRemaining < 120` |

---

## Platform Detection

Always detect platform for UX customization:

```typescript
const { context } = useMiniKit();

// Platform Client FIDs
const isBaseApp = context?.client?.clientFid === 309857;
const isFarcaster = context?.client?.clientFid === 1;
const isWarpcast = context?.client?.clientFid === 9152;

// User context (UX only - NOT for auth!)
const userFid = context?.user?.fid;
const username = context?.user?.username;
const pfpUrl = context?.user?.pfpUrl;
```

---

## Testing Strategy

### Smart Contract (Foundry)

Run all tests:
```bash
forge test -vvv
```

Key test scenarios:
1. Entry mechanics (`test_SendOne_*`)
2. Countdown reset behavior
3. Circular queue wraparound
4. End game + batch payout
5. Access control (pause/unpause)
6. Edge cases (zero balance, game ended)

### Frontend (Vitest)

Run tests:
```bash
npm run test
npm run test:ui  # With UI
```

Test priorities:
1. Component rendering
2. Contract hook integration (mocked)
3. Platform detection
4. Error states

---

## Error Handling

### Contract Errors

Use descriptive revert strings:

```solidity
require(gameActive, "Game not active");
require(!gameEnded, "Game has ended");
require(msg.value == ENTRY_FEE, "Must send exactly 0.001 ETH");
require(block.timestamp < gameEndTime, "Game has ended");
```

### Frontend Error States

Always handle loading and error states:

```typescript
if (!CONTRACT_ADDRESS) {
  return <div>Contract not configured</div>;
}

// Show skeleton while loading
if (isLoading) {
  return <Skeleton />;
}
```

---

## Deployment Workflow

### Smart Contract

1. **Testnet (Base Sepolia)**
   ```bash
   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
     --rpc-url $BASE_SEPOLIA_RPC_URL \
     --private-key $PRIVATE_KEY \
     --broadcast --verify
   ```

2. **Mainnet (Base)**
   ```bash
   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
     --rpc-url $BASE_RPC_URL \
     --private-key $PRIVATE_KEY \
     --broadcast --verify
   ```

### Frontend

1. Deploy to Vercel
2. Set environment variables
3. Generate Farcaster manifest: `npx create-onchain --manifest`
4. Test at https://warpcast.com/~/developers/mini-apps/manifest

---

## Key Files Reference

| Purpose | File |
|---------|------|
| Contract ABI/Address | `src/lib/contract.ts` |
| Provider Setup | `src/providers/MiniKitProvider.tsx` |
| Main Page Logic | `src/app/page.tsx` |
| Paymaster Proxy | `src/app/api/paymaster/route.ts` |
| Farcaster Manifest | `src/app/.well-known/farcaster.json/route.ts` |
| Contract Source | `contracts/SendOneOrNGMI.sol` |
| Contract Tests | `contracts/test/SendOneOrNGMI.t.sol` |

---

## Performance Considerations

1. **Polling intervals** - Balance between real-time feel and RPC costs
2. **Component memoization** - Use `React.memo` for list items in LiveQueue
3. **Image optimization** - Use Next.js `<Image>` for assets
4. **Bundle size** - Import only needed OnchainKit components

---

## Common Pitfalls

1. ❌ Using `localStorage` in Mini-App context
2. ❌ Exposing Paymaster URL on frontend
3. ❌ Using `context.user.fid` for authentication
4. ❌ Forgetting to call `setFrameReady()`
5. ❌ Using `<form>` tags (blocked in iframe)
6. ❌ Not handling BigInt → number conversions
7. ❌ Missing refetchInterval on contract reads
