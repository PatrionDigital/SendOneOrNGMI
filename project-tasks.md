# Send $1 or NGMI - Project Tasks

## ✅ Completed Tasks

### 2024-11-25 - Initial Setup

- [x] Create project structure with Next.js 14
- [x] Set up TypeScript configuration
- [x] Configure Tailwind CSS
- [x] Create Solidity smart contract with:
  - 42-minute countdown (changed from 24 hours)
  - Batch payout for all 100 winners
  - ReentrancyGuard protection
  - Pausable functionality
- [x] Set up MiniKit provider
- [x] Create main UI components:
  - CountdownTimer (MM:SS format)
  - PotStats (pot value, entries, payout)
  - CTASection (Send $1 button)
  - LiveQueue (last 100 entries)
  - BatchPayoutButton
  - EndGameButton
  - GameEndedBanner
- [x] Create API routes:
  - Paymaster proxy (/api/paymaster)
  - Farcaster manifest (/.well-known/farcaster.json)
  - Webhook endpoint (/api/webhook)
- [x] Add environment configuration
- [x] Create documentation (README.md)

### Vercel Deployment

- [x] Deploy to Vercel
  - Project ID: `prj_xHsQNWUYOIg4b2keoDJWo3mX4A9V`
  - Production URL: `https://send-one-or-ngmi.vercel.app`

## 📋 Pending Tasks

### Smart Contract Deployment (PRIORITY 1)

- [ ] Verify Foundry is installed
- [ ] Deploy to Base Sepolia testnet
- [ ] Verify contract on Basescan
- [ ] Test all contract functions on testnet
- [ ] Update `src/lib/contract.ts` with deployed address
- [ ] Deploy to Base Mainnet (after testnet validation)
- [ ] Verify mainnet contract

### Coinbase Developer Platform Setup (PRIORITY 2)

- [ ] Create CDP account at developer.coinbase.com
- [ ] Get OnchainKit API key
- [ ] Configure Paymaster:
  - Add contract address to allowlist
  - Add sendOne() function
  - Set per-user limit: $0.10/day
  - Set global limit: $500/week
- [ ] Get Paymaster URL
- [ ] Update Vercel environment variables with CDP keys

### Farcaster Manifest (PRIORITY 3)

- [ ] Generate manifest signatures: `npx create-onchain --manifest`
- [ ] Update Vercel with manifest env vars (FARCASTER_HEADER, PAYLOAD, SIGNATURE)
- [ ] Test manifest validation at https://warpcast.com/~/developers/mini-apps/manifest

### App Assets (PRIORITY 4)

- [ ] Create icon.png (512x512) - app icon
- [ ] Create splash.png - loading splash screen
- [ ] Create og-image.png - Open Graph image for sharing
- [ ] Create screenshots for manifest (at least 2)
- [ ] Upload to /public directory
- [ ] Deploy updated assets to Vercel

### End-to-End Testing (PRIORITY 5)

- [ ] Test in local development
- [ ] Test in Warpcast dev tools
- [ ] Test in Base App
- [ ] Test wallet connection
- [ ] Test gasless transactions
- [ ] Test batch payout flow

### Enhancements (PRIORITY 6)

- [ ] Add share button for Farcaster (useComposeCast)
- [ ] Add transaction history view
- [ ] Add sound effects for urgency states
- [ ] Add unit tests for components

## 🔄 Discovered During Work

- Need to add unit tests for components
- Consider adding transaction history view
- May want to add share button for Farcaster
- Consider adding sound effects for urgency

## 📊 Deployment Info

| Environment | URL | Status |
|-------------|-----|--------|
| Production | https://send-one-or-ngmi.vercel.app | ✅ Deployed |
| Contract (Sepolia) | TBD | ⏳ Pending |
| Contract (Mainnet) | TBD | ⏳ Pending |
