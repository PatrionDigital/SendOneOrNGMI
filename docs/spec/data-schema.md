# Data Schema - Send $1 or NGMI

## Overview

This document defines all data structures, contract state, TypeScript types, and data flow for the "Send $1 or NGMI" application.

---

## Smart Contract Schema

### Constants

| Constant | Type | Value | Description |
|----------|------|-------|-------------|
| `ENTRY_FEE` | uint256 | 1_000_000 | Cost to enter (1 USDC with 6 decimals) |
| `QUEUE_SIZE` | uint256 | 100 | Number of winners |
| `COUNTDOWN_DURATION` | uint256 | 2520 (42 min) | Timer duration in seconds |

### State Variables

```solidity
// Token
IERC20 public immutable usdcToken;    // USDC token contract

// Core game state
address[100] public winnerQueue;      // Circular buffer of last 100 entrants
uint256 public queueIndex;            // Current position in circular buffer (0-99)
uint256 public totalEntries;          // Lifetime total entries (never resets)
uint256 public gameEndTime;           // Unix timestamp when game ends
uint256 public totalPotValue;         // Total USDC in pot (6 decimals)
bool public gameActive;               // Whether new entries are accepted
bool public gameEnded;                // Whether game has been ended + payout ready

// User tracking
mapping(address => uint256) public userEntries;   // Total entries per user
mapping(address => uint256) public userPosition;  // Last entry position
```

### Data Structures

#### Winner Queue (Circular Buffer)

```
Index:  [0] [1] [2] ... [98] [99]
        ↑                    
        queueIndex (wraps around)

Example after 103 entries:
- queueIndex = 3
- winnerQueue[0..2] = entries 101, 102, 103
- winnerQueue[3..99] = entries 4-100
```

### Events

```solidity
event EntryAdded(
    address indexed user,   // Who entered
    uint256 position,       // Their total entry number (1-based)
    uint256 newCountdown,   // New gameEndTime after reset
    uint256 potValue        // Current pot value
);

event GameEnded(
    address[100] winners,   // All 100 winner addresses
    uint256 payoutPerWinner,// Amount each receives
    uint256 timestamp       // When game ended
);

event CountdownReset(
    uint256 newEndTime      // New gameEndTime
);

event BatchPayoutExecuted(
    uint256 totalPaid,      // Total ETH distributed
    uint256 timestamp       // When payout executed
);
```

---

## TypeScript Types

### Contract Types

```typescript
// src/lib/contract.ts

export const CONTRACT_ADDRESS = process.env
  .NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;

// Constants (match contract)
export const ENTRY_FEE = 1_000_000n; // 1 USDC (6 decimals)
export const QUEUE_SIZE = 100;
export const COUNTDOWN_DURATION_SECONDS = 2520; // 42 minutes
```

### Component Props

```typescript
// CountdownTimer
interface CountdownTimerProps {
  timeRemaining: number; // Seconds until game ends
}

// PotStats
interface PotStatsProps {
  potValue: bigint;          // Total pot in wei
  totalEntries: bigint;      // Lifetime entries
  estimatedPayout: bigint;   // Per-winner payout in wei
}

// LiveQueue
interface LiveQueueProps {
  queue: readonly `0x${string}`[];  // Array of 100 addresses
  currentUser?: `0x${string}`;      // Connected wallet address
}

// CTASection
interface CTASectionProps {
  disabled?: boolean;        // Disable button
  gameActive: boolean;       // Whether game accepts entries
}

// BatchPayoutButton
interface BatchPayoutButtonProps {
  // No props - reads contract state directly
}

// EndGameButton
interface EndGameButtonProps {
  canEndGame: boolean;       // Whether timer has expired
}

// GameEndedBanner
interface GameEndedBannerProps {
  // No props - pure display component
}
```

### Hook Return Types

```typescript
// Contract read results
type TimeRemainingResult = bigint | undefined;
type PotValueResult = bigint | undefined;
type QueueResult = readonly `0x${string}`[] | undefined;
type BooleanResult = boolean | undefined;

// User stats from getUserStats()
interface UserStats {
  entries: bigint;    // Total times user has entered
  position: bigint;   // Last entry position number
  inQueue: boolean;   // Whether user is in current winner queue
}
```

### Platform Context Types

```typescript
// From useMiniKit()
interface MiniKitContext {
  client: {
    clientFid: string;  // '309857' (Base App), '1' or '9152' (Farcaster)
    added: boolean;     // Whether user has saved the Mini-App
  };
  user: {
    fid: number;        // Farcaster ID (DO NOT USE FOR AUTH)
    username: string;   // @username
    pfpUrl: string;     // Profile picture URL
  };
  location: 'cast' | 'launcher' | 'notification';
}
```

---

## Data Flow

### Entry Flow

```
User clicks "SEND $1" button
        ↓
<Transaction> component triggers sendOne()
        ↓
Paymaster proxy forwards to CDP
        ↓
Gas-sponsored transaction executes
        ↓
Contract: sendOne() executes
        ├─ Validates: gameActive, !gameEnded, msg.value == 0.001 ETH
        ├─ Updates winnerQueue[queueIndex]
        ├─ Increments queueIndex (mod 100)
        ├─ Increments totalEntries
        ├─ Updates totalPotValue += msg.value
        ├─ Resets gameEndTime = now + 42 min
        └─ Emits EntryAdded, CountdownReset events
        ↓
Frontend: useReadContract refetches data
        ↓
UI updates: timer resets, pot increases, queue updates
```

### End Game Flow

```
Timer expires (gameEndTime <= block.timestamp)
        ↓
canEndGame() returns true
        ↓
UI shows EndGameButton
        ↓
Anyone clicks "END GAME"
        ↓
Contract: endGame() executes
        ├─ Sets gameActive = false
        ├─ Sets gameEnded = true
        └─ Emits GameEnded event
        ↓
UI shows BatchPayoutButton
        ↓
Anyone clicks "PAY ALL WINNERS"
        ↓
Contract: batchPayout() executes
        ├─ Calculates amountPerWinner = totalPotValue / 100
        ├─ Loops through winnerQueue[0..99]
        ├─ Transfers amountPerWinner to each address
        ├─ Sets totalPotValue = 0
        └─ Emits BatchPayoutExecuted event
```

---

## Contract Function Signatures

### Write Functions

```solidity
// Enter the game (requires USDC approval)
function sendOne() external nonReentrant

// End game after timer expires
function endGame() external nonReentrant

// Distribute pot to all winners
function batchPayout() external nonReentrant

// Restart game - anyone can call after payout, pays 1 USDC, becomes first player
function restartGame() external nonReentrant

// Admin: restart without fee (emergency use)
function ownerRestartGame() external onlyOwner

// Admin: pause game
function pause() external onlyOwner

// Admin: unpause and reset timer
function unpause() external onlyOwner
```

### View Functions

```solidity
// Get seconds until game ends
function getTimeRemaining() external view returns (uint256)

// Get all 100 queue addresses
function getCurrentQueuePositions() external view returns (address[100] memory)

// Get user's entry stats
function getUserStats(address user) external view returns (
    uint256 entries,
    uint256 position,
    bool inQueue
)

// Check if game can be ended
function canEndGame() external view returns (bool)

// Get estimated payout per winner
function getEstimatedPayout() external view returns (uint256)
```

---

## API Schemas

### Paymaster Proxy

**Request (POST /api/paymaster)**
```json
{
  "jsonrpc": "2.0",
  "method": "pm_getPaymasterStubData",
  "params": [...],
  "id": 1
}
```

**Response**
```json
{
  "jsonrpc": "2.0",
  "result": {
    "paymasterAndData": "0x...",
    "preVerificationGas": "0x...",
    "verificationGasLimit": "0x...",
    "callGasLimit": "0x..."
  },
  "id": 1
}
```

### Farcaster Manifest

**GET /.well-known/farcaster.json**
```json
{
  "accountAssociation": {
    "header": "...",
    "payload": "...",
    "signature": "..."
  },
  "frame": {
    "version": "1",
    "name": "Send $1 or NGMI",
    "subtitle": "The Beautiful Ponzi",
    "description": "Last 100 people to send $1 split the pot...",
    "iconUrl": "https://your-app.vercel.app/icon.png",
    "splashImageUrl": "https://your-app.vercel.app/splash.png",
    "splashBackgroundColor": "#000000",
    "homeUrl": "https://your-app.vercel.app",
    "webhookUrl": "https://your-app.vercel.app/api/webhook",
    "primaryCategory": "social",
    "categories": ["social", "gaming", "defi"],
    "screenshotUrls": [
      "https://your-app.vercel.app/screenshots/1.png",
      "https://your-app.vercel.app/screenshots/2.png"
    ]
  }
}
```

---

## Environment Variables Schema

```bash
# Required - Coinbase Developer Platform
NEXT_PUBLIC_ONCHAINKIT_API_KEY=   # Public API key for OnchainKit

# Required - Contract
NEXT_PUBLIC_CONTRACT_ADDRESS=     # Deployed contract address (0x...)

# Required - Paymaster (server-side only)
CDP_PAYMASTER_URL=                # Full Paymaster RPC URL (keep secret!)

# Required - Farcaster Manifest (generated)
FARCASTER_HEADER=                 # Account association header
FARCASTER_PAYLOAD=                # Account association payload
FARCASTER_SIGNATURE=              # Account association signature

# Required - URLs
NEXT_PUBLIC_URL=                  # Production URL (https://...)
NEXT_PUBLIC_ICON_URL=             # App icon URL

# Optional - Feature flags
NEXT_PUBLIC_TESTNET=true          # Whether using testnet
```

---

## Data Validation Rules

### Entry Validation (Contract)

| Check | Condition | Revert Message |
|-------|-----------|----------------|
| Game active | `gameActive == true` | "Game not active" |
| Not ended | `gameEnded == false` | "Game has ended" |
| USDC approved | User must approve contract for 1 USDC | ERC20 revert |
| USDC balance | User must have 1 USDC | ERC20 revert |
| Timer not expired | `block.timestamp < gameEndTime` | "Game has ended" |

### End Game Validation

| Check | Condition | Revert Message |
|-------|-----------|----------------|
| Timer expired | `block.timestamp >= gameEndTime` | "Game not ended yet" |
| Still active | `gameActive == true` | "Game already ended" |
| Not ended | `gameEnded == false` | "Game already ended" |

### Payout Validation

| Check | Condition | Revert Message |
|-------|-----------|----------------|
| Game ended | `gameEnded == true` | "Game not ended yet" |
| Has funds | `totalPotValue > 0` | "No funds to distribute" |

### Restart Validation (restartGame)

| Check | Condition | Revert Message |
|-------|-----------|----------------|
| Game ended | `gameEnded == true` | "Game not ended yet" |
| Pot empty | `totalPotValue == 0` | "Payout not complete" |
| USDC approved | Caller must approve 1 USDC | ERC20 revert |
| USDC balance | Caller must have 1 USDC | ERC20 revert |

### Restart Validation (ownerRestartGame)

| Check | Condition | Revert Message |
|-------|-----------|----------------|
| Owner only | `msg.sender == owner` | OwnableUnauthorizedAccount |
| Game ended | `gameEnded == true` | "Game not ended yet" |
| Pot empty | `totalPotValue == 0` | "Payout not complete" |

---

## Derived Calculations

### Frontend Computations

```typescript
// Time display
const minutes = Math.floor(timeRemaining / 60);
const seconds = timeRemaining % 60;
const formatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

// Urgency states
const isUrgent = timeRemaining < 600;   // < 10 minutes
const isCritical = timeRemaining < 120; // < 2 minutes

// USDC formatting (6 decimals)
const potInUsdc = Number(potValue) / 1e6;
const payoutInUsdc = Number(estimatedPayout) / 1e6;

// User position in queue (1-based display)
const displayPosition = queue.length - index;
```

### Contract Computations

```solidity
// Payout per winner
uint256 amountPerWinner = totalPotValue / QUEUE_SIZE;

// Time remaining
uint256 remaining = gameEndTime > block.timestamp 
    ? gameEndTime - block.timestamp 
    : 0;

// Queue position (circular)
uint256 nextIndex = (queueIndex + 1) % QUEUE_SIZE;
```
