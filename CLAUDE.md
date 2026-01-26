# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Send $1 or NGMI is a viral Mini-App for Base App and Farcaster. It's a game-theoretic experiment where the last 100 people to send $1 (0.001 ETH) split the entire pot when a 42-minute countdown expires. Every transaction resets the timer.

## Common Commands

### Frontend (Next.js)
```bash
npm run dev          # Start development server at localhost:3000
npm run build        # Production build
npm run lint         # Run ESLint
npm run test         # Run Vitest tests
npm run test:ui      # Run Vitest with UI
```

### Smart Contract (Foundry)
```bash
forge build                              # Compile contracts
forge test                               # Run all tests
forge test -vvv                          # Run tests with verbose output
forge test --match-test test_SendOne     # Run specific test
forge test --gas-report                  # Run tests with gas reporting
```

### Contract Deployment
```bash
# Load env vars first: source .env
forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
  --rpc-url $BASE_SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY \
  --broadcast --verify
```

## Architecture

### Smart Contract (`contracts/SendOneOrNGMI.sol`)
- Solidity 0.8.20 with OpenZeppelin ReentrancyGuard and Ownable
- Constants: ENTRY_FEE (0.001 ETH), QUEUE_SIZE (100), COUNTDOWN_DURATION (42 min)
- Circular buffer (`winnerQueue[100]`) stores last 100 entrants
- `sendOne()` is the main entry point (payable, resets timer)
- `endGame()` callable by anyone after countdown expires
- `batchPayout()` distributes pot to all 100 winners in single tx

### Frontend (`src/`)
- Next.js 14 App Router with TypeScript
- `providers/MiniKitProvider.tsx`: Wraps app with Wagmi, React Query, and OnchainKit MiniKit
- `lib/contract.ts`: Contract ABI and constants (ENTRY_FEE_ETH, QUEUE_SIZE, etc.)
- `components/`: UI components (CountdownTimer, PotStats, CTASection, LiveQueue, etc.)
- `app/api/paymaster/route.ts`: Paymaster proxy endpoint
- `app/api/webhook/route.ts`: Farcaster frame webhooks

### Key Integration Points
- Uses OnchainKit's `MiniKitProvider` with `setFrameReady()` for Mini-App lifecycle
- Smart Wallet only (no EOA) via `preference: 'smartWalletOnly'`
- Gasless transactions via CDP Paymaster configured in MiniKitProvider
- Contract data polling via `useReadContract` with refetchInterval

### Platform Detection
```typescript
const isBaseApp = context?.client?.clientFid === 309857;
const isFarcaster = context?.client?.clientFid === 1 || context?.client?.clientFid === 9152;
```

## Environment Variables

Required variables (see `.env.example`):
- `NEXT_PUBLIC_ONCHAINKIT_API_KEY`: CDP API key
- `NEXT_PUBLIC_CONTRACT_ADDRESS`: Deployed contract address
- `NEXT_PUBLIC_PAYMASTER_URL`: CDP Paymaster endpoint

## Test Structure

- Frontend tests: `tests/` directory, run with Vitest
- Contract tests: `contracts/test/SendOneOrNGMI.t.sol`, run with Forge
