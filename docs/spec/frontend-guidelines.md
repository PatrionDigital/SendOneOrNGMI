# Frontend Guidelines - Send $1 or NGMI

## Overview

This document provides UI/UX patterns, component guidelines, styling conventions, and implementation details for the frontend of the "Send $1 or NGMI" Mini-App.

---

## Design System

### Color Palette

| Token | Hex | Tailwind | Usage |
|-------|-----|----------|-------|
| Background | #000000 | `bg-black` | Main background |
| Primary | #10B981 | `text-green-500`, `bg-green-500` | CTAs, highlights, timer |
| Primary Hover | #059669 | `bg-green-600` | Button hover states |
| Accent | #047857 | `text-green-700` | Secondary highlights |
| Warning | #F97316 | `text-orange-400` | Urgent state (<10 min) |
| Critical | #EF4444 | `text-red-400`, `bg-red-500` | Critical state (<2 min) |
| Text Primary | #FFFFFF | `text-white` | Headlines, primary text |
| Text Secondary | #9CA3AF | `text-gray-400` | Body text, labels |
| Text Muted | #6B7280 | `text-gray-500` | Timestamps, hints |
| Border | rgba(16, 185, 129, 0.3) | `border-green-500/30` | Card borders |
| Surface | rgba(0, 0, 0, 0.5) | `bg-black/50` | Card backgrounds |

### Typography

| Element | Classes | Usage |
|---------|---------|-------|
| Hero Heading | `text-5xl sm:text-6xl font-black` | Main countdown, titles |
| Section Heading | `text-3xl font-black` | Section titles |
| Body | `text-lg text-gray-400` | Descriptions |
| Monospace | `font-mono tabular-nums` | Timer digits, addresses |
| Labels | `text-sm uppercase tracking-wider text-gray-500` | Units, labels |

### Spacing Scale

Use Tailwind's default spacing scale:
- `py-4` / `px-4` - Component padding
- `py-8` / `px-8` - Section padding  
- `py-12` / `py-16` - Major section spacing
- `gap-4` - Grid/flex gap
- `mb-4`, `mb-8` - Margin bottom for stacking

---

## Component Architecture

### File Structure

```
src/components/
├── CountdownTimer.tsx    # MM:SS timer with urgency states
├── PotStats.tsx          # Pot value, entries, payout display
├── CTASection.tsx        # Main "Send $1" button
├── LiveQueue.tsx         # List of last 100 entries
├── BatchPayoutButton.tsx # Trigger batch payout
├── EndGameButton.tsx     # End game when timer expires
├── GameEndedBanner.tsx   # "Game Ended" announcement
└── index.ts              # Barrel export
```

### Barrel Export Pattern

```typescript
// src/components/index.ts
export { CountdownTimer } from './CountdownTimer';
export { PotStats } from './PotStats';
export { CTASection } from './CTASection';
export { LiveQueue } from './LiveQueue';
export { BatchPayoutButton } from './BatchPayoutButton';
export { EndGameButton } from './EndGameButton';
export { GameEndedBanner } from './GameEndedBanner';
```

### Import Pattern

```typescript
// Good - use barrel import
import { CountdownTimer, PotStats, CTASection } from '@/components';

// Avoid - individual imports
import { CountdownTimer } from '@/components/CountdownTimer';
```

---

## Component Guidelines

### 1. CountdownTimer

**Purpose:** Display MM:SS countdown with visual urgency states

**States:**
| State | Condition | Visual |
|-------|-----------|--------|
| Normal | > 10 min | Green text |
| Urgent | < 10 min | Orange text + pulse |
| Critical | < 2 min | Red text + bounce |

**Implementation Pattern:**

```tsx
function CountdownTimer({ timeRemaining }: { timeRemaining: number }) {
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  
  const isUrgent = timeRemaining < 600;   // < 10 min
  const isCritical = timeRemaining < 120; // < 2 min
  
  const colorClass = isCritical 
    ? 'text-red-400' 
    : isUrgent 
    ? 'text-orange-400' 
    : 'text-green-400';
    
  const animationClass = isCritical 
    ? 'animate-bounce' 
    : isUrgent 
    ? 'animate-pulse' 
    : '';

  return (
    <div className={`text-8xl font-black font-mono tabular-nums ${colorClass} ${animationClass}`}>
      {minutes.toString().padStart(2, '0')}:{seconds.toString().padStart(2, '0')}
    </div>
  );
}
```

### 2. CTASection

**Purpose:** Main entry button with gas-sponsored transaction

**Key Requirements:**
- Use OnchainKit `<Transaction>` component
- Include confetti on success
- Show transaction status
- Disable when game not active

**Implementation Pattern:**

```tsx
import { Transaction, TransactionButton, TransactionStatus } from '@coinbase/onchainkit/transaction';
import { Wallet, ConnectWallet } from '@coinbase/onchainkit/wallet';
import Confetti from 'react-confetti';

function CTASection() {
  const { address } = useAccount();
  const [showConfetti, setShowConfetti] = useState(false);
  
  const contracts = [{
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'sendOne',
    args: [],
    value: parseEther('0.001'),
  }];
  
  return (
    <div className="text-center py-16">
      {showConfetti && <Confetti recycle={false} numberOfPieces={500} />}
      
      {!address ? (
        <Wallet>
          <ConnectWallet className="!bg-green-500 !text-black !font-black">
            CONNECT TO PLAY
          </ConnectWallet>
        </Wallet>
      ) : (
        <Transaction
          contracts={contracts}
          capabilities={{
            paymasterService: { url: '/api/paymaster' },
          }}
          onSuccess={() => setShowConfetti(true)}
        >
          <TransactionButton 
            text="SEND $1 OR NGMI 🚀"
            className="!bg-green-500 !text-black !text-3xl !py-8 !px-16 !font-black !rounded-xl"
          />
          <TransactionStatus />
        </Transaction>
      )}
    </div>
  );
}
```

### 3. LiveQueue

**Purpose:** Display last 100 entries with identity info

**Key Requirements:**
- Use OnchainKit `<Identity>` for address display
- Highlight current user's entries
- Animate new entries
- Show position numbers

**Implementation Pattern:**

```tsx
import { Identity, Avatar, Name } from '@coinbase/onchainkit/identity';
import { motion } from 'framer-motion';

function LiveQueue({ queue, currentUser }: LiveQueueProps) {
  return (
    <div className="max-h-96 overflow-y-auto">
      {queue.map((addr, index) => {
        const isCurrentUser = addr.toLowerCase() === currentUser?.toLowerCase();
        const position = queue.length - index; // 1-based, newest first
        
        return (
          <motion.div
            key={`${addr}-${index}`}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.02 }}
            className={`flex items-center justify-between py-3 px-4 mb-2 rounded-lg ${
              isCurrentUser 
                ? 'bg-green-500/20 border-2 border-green-500' 
                : 'bg-gray-900/50 border border-gray-800'
            }`}
          >
            <div className="flex items-center gap-4">
              <span className="text-green-400 font-mono">#{position}</span>
              <Identity address={addr}>
                <Avatar className="w-8 h-8 rounded-full" />
                <Name className="text-white font-mono text-sm" />
              </Identity>
            </div>
            {isCurrentUser && (
              <span className="text-green-400 font-bold animate-pulse">← YOU</span>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
```

### 4. PotStats

**Purpose:** Display pot value and game statistics

**Key Requirements:**
- Format ETH values with appropriate decimals
- Show estimated payout per winner
- Update in real-time

```tsx
function PotStats({ potValue, totalEntries, estimatedPayout }: PotStatsProps) {
  const formatEth = (wei: bigint) => (Number(wei) / 1e18).toFixed(4);
  
  return (
    <div className="grid grid-cols-3 gap-4 text-center">
      <div className="bg-black/50 border border-green-500/30 rounded-xl p-6">
        <p className="text-gray-400 text-sm uppercase">Total Pot</p>
        <p className="text-4xl font-black text-green-400">
          {formatEth(potValue)} ETH
        </p>
      </div>
      <div className="bg-black/50 border border-green-500/30 rounded-xl p-6">
        <p className="text-gray-400 text-sm uppercase">Total Entries</p>
        <p className="text-4xl font-black text-white">
          {totalEntries.toString()}
        </p>
      </div>
      <div className="bg-black/50 border border-green-500/30 rounded-xl p-6">
        <p className="text-gray-400 text-sm uppercase">Per Winner</p>
        <p className="text-4xl font-black text-green-400">
          {formatEth(estimatedPayout)} ETH
        </p>
      </div>
    </div>
  );
}
```

---

## Animation Guidelines

### Framer Motion Patterns

```tsx
// Entry animation (for list items)
<motion.div
  initial={{ opacity: 0, x: -20 }}
  animate={{ opacity: 1, x: 0 }}
  transition={{ delay: index * 0.02 }}
>

// Scale on mount (for buttons)
<motion.button
  initial={{ scale: 0 }}
  animate={{ scale: 1 }}
  whileHover={{ scale: 1.05 }}
  whileTap={{ scale: 0.95 }}
>

// Pulse animation (for urgent states)
<motion.div
  animate={{ opacity: [1, 0.5, 1] }}
  transition={{ repeat: Infinity, duration: 1 }}
>
```

### Tailwind Animations

```tsx
// Pulse (for urgency)
className="animate-pulse"

// Bounce (for critical)
className="animate-bounce"

// Custom glow effect
className="shadow-lg shadow-green-500/50"
```

---

## Responsive Design

### Breakpoint Strategy

| Breakpoint | Width | Usage |
|------------|-------|-------|
| Default | < 640px | Mobile (primary) |
| `sm:` | ≥ 640px | Large phones |
| `md:` | ≥ 768px | Tablets |
| `lg:` | ≥ 1024px | Desktop |

### Common Patterns

```tsx
// Typography scaling
className="text-6xl sm:text-8xl"

// Padding scaling
className="px-4 sm:px-8 lg:px-12"

// Grid columns
className="grid grid-cols-1 sm:grid-cols-3"

// Hide on mobile
className="hidden sm:block"

// Stack on mobile, row on desktop
className="flex flex-col sm:flex-row"
```

---

## OnchainKit Integration

### Provider Setup

```tsx
// src/providers/MiniKitProvider.tsx
import { MiniKitProvider } from '@coinbase/onchainkit/minikit';
import { baseSepolia } from 'wagmi/chains';

export function MiniKitContextProvider({ children }: { children: ReactNode }) {
  return (
    <MiniKitProvider
      apiKey={process.env.NEXT_PUBLIC_ONCHAINKIT_API_KEY}
      chain={baseSepolia} // Use `base` for mainnet
      config={{
        appearance: {
          mode: 'dark',
          theme: 'default',
          name: 'Send $1 or NGMI',
          logo: process.env.NEXT_PUBLIC_ICON_URL,
        },
      }}
    >
      {children}
    </MiniKitProvider>
  );
}
```

### Key Hooks

```tsx
// Frame lifecycle
const { setFrameReady, isFrameReady, context } = useMiniKit();

// Wallet state
const { address, isConnected } = useAccount();

// Contract reads
const { data, isLoading } = useReadContract({ ... });

// Platform-specific actions
const addFrame = useAddFrame();        // Save Mini-App
const composeCast = useComposeCast();  // Share to Farcaster
const close = useClose();              // Close Mini-App
```

### Component Library

| Component | Import | Usage |
|-----------|--------|-------|
| `<Wallet>` | `@coinbase/onchainkit/wallet` | Wallet container |
| `<ConnectWallet>` | `@coinbase/onchainkit/wallet` | Connect button |
| `<Transaction>` | `@coinbase/onchainkit/transaction` | Transaction wrapper |
| `<TransactionButton>` | `@coinbase/onchainkit/transaction` | Submit button |
| `<TransactionStatus>` | `@coinbase/onchainkit/transaction` | Status display |
| `<Identity>` | `@coinbase/onchainkit/identity` | Identity container |
| `<Avatar>` | `@coinbase/onchainkit/identity` | Profile picture |
| `<Name>` | `@coinbase/onchainkit/identity` | ENS/Basename |

---

## Error States

### No Contract Address

```tsx
if (!CONTRACT_ADDRESS) {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <p className="text-red-400">Contract address not configured</p>
    </div>
  );
}
```

### Loading State

```tsx
if (isLoading) {
  return (
    <div className="animate-pulse bg-gray-800 rounded-lg h-20" />
  );
}
```

### Transaction Error

```tsx
<TransactionStatus
  onError={(error) => {
    console.error('Transaction failed:', error);
  }}
/>
```

---

## Accessibility

### Focus States

```tsx
className="focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 focus:ring-offset-black"
```

### ARIA Labels

```tsx
<button aria-label="Send $1 to enter the game">
  SEND $1 OR NGMI
</button>

<div role="timer" aria-live="polite" aria-label={`${minutes} minutes and ${seconds} seconds remaining`}>
  {minutes}:{seconds}
</div>
```

### Color Contrast

All text/background combinations meet WCAG AA standards:
- White (#FFFFFF) on Black (#000000) - 21:1
- Green (#10B981) on Black (#000000) - 8.59:1
- Gray (#9CA3AF) on Black (#000000) - 7.4:1

---

## Testing Patterns

### Component Testing

```tsx
// tests/components/CountdownTimer.test.tsx
import { render, screen } from '@testing-library/react';
import { CountdownTimer } from '@/components';

describe('CountdownTimer', () => {
  it('displays formatted time', () => {
    render(<CountdownTimer timeRemaining={125} />);
    expect(screen.getByText('02:05')).toBeInTheDocument();
  });

  it('shows urgent styling under 10 minutes', () => {
    render(<CountdownTimer timeRemaining={300} />);
    expect(screen.getByText('05:00')).toHaveClass('text-orange-400');
  });

  it('shows critical styling under 2 minutes', () => {
    render(<CountdownTimer timeRemaining={60} />);
    expect(screen.getByText('01:00')).toHaveClass('text-red-400');
  });
});
```

### Mock Contract Data

```tsx
// tests/mocks/contractData.ts
export const mockContractData = {
  timeRemaining: BigInt(600),
  potValue: BigInt(100000000000000000), // 0.1 ETH
  totalEntries: BigInt(50),
  queue: Array(100).fill('0x0000000000000000000000000000000000000000'),
  gameActive: true,
  gameEnded: false,
};
```

---

## Performance Optimization

### Memoization

```tsx
// Memoize list items
const QueueItem = React.memo(({ address, position, isCurrentUser }) => {
  // ...
});

// Memoize expensive calculations
const formattedPot = useMemo(() => {
  return (Number(potValue) / 1e18).toFixed(4);
}, [potValue]);
```

### Polling Intervals

| Data | Interval | Reason |
|------|----------|--------|
| `getTimeRemaining` | 1000ms | Real-time countdown |
| `totalPotValue` | 5000ms | Less critical |
| `getCurrentQueuePositions` | 5000ms | Less critical |
| `gameActive` / `gameEnded` | 5000ms | State checks |

### Image Optimization

```tsx
import Image from 'next/image';

<Image
  src="/icon.png"
  alt="App icon"
  width={512}
  height={512}
  priority // For above-fold images
/>
```

---

## Mini-App Specific Patterns

### Frame Ready Signal

```tsx
// CRITICAL: Call on mount
useEffect(() => {
  if (!isFrameReady) {
    setFrameReady();
  }
}, [isFrameReady, setFrameReady]);
```

### No localStorage

```tsx
// ❌ WRONG - blocked in Mini-App iframe
localStorage.setItem('key', 'value');

// ✅ RIGHT - use React state or URL params
const [value, setValue] = useState(initialValue);
```

### No Form Tags

```tsx
// ❌ WRONG - blocked in iframe
<form onSubmit={handleSubmit}>
  <input type="text" />
  <button type="submit">Submit</button>
</form>

// ✅ RIGHT - use onClick handlers
<div>
  <input type="text" onChange={(e) => setValue(e.target.value)} />
  <button onClick={handleSubmit}>Submit</button>
</div>
```

### Share to Farcaster

```tsx
import { useComposeCast } from '@coinbase/onchainkit/minikit';

function ShareButton({ position }: { position: number }) {
  const composeCast = useComposeCast();
  
  return (
    <button
      onClick={() => composeCast({
        text: `Just entered "Send $1 or NGMI" at position #${position}! 🚀`,
        embeds: [window.location.href],
      })}
    >
      Share on Farcaster 📣
    </button>
  );
}
```
