# Workplan: Batch Transactions with EIP-5792

## Overview

Implement `wallet_sendCalls` (EIP-5792) to batch the USDC approval and game entry into a single user confirmation, improving UX by reducing the current two-step flow to one click.

## Research Summary

### EIP-5792 Support
- **Farcaster Wallet**: Supports `wallet_sendCalls` with sequential execution (not atomic)
- **Coinbase Wallet**: Full EIP-5792 support
- **Wagmi**: Provides `useSendCalls` and `useCallsStatus` hooks

### Current Flow (2 confirmations)
1. Check allowance
2. If needed: User confirms USDC approval → wait for confirmation
3. User confirms sendOne → wait for confirmation

### New Flow (1 confirmation)
1. Check allowance
2. Batch both calls: `[approve, sendOne]` → single user confirmation
3. Track batch status with `useCallsStatus`

## Implementation Tasks

### Phase 1: Create Batch Transaction Hook

**File**: `src/hooks/useBatchSendOne.ts`

```typescript
// Hook that batches approve + sendOne using EIP-5792
// Falls back to sequential transactions if wallet doesn't support batching
```

**Tests**: `tests/hooks/useBatchSendOne.test.ts`
- Test batch call encoding
- Test fallback behavior
- Test status tracking

### Phase 2: Update CTASection

**File**: `src/components/CTASection.tsx`

Changes:
1. Import and use `useSendCalls` from wagmi
2. Import and use `useCallsStatus` for tracking
3. Encode approve call using `encodeFunctionData` from viem
4. Encode sendOne call using `encodeFunctionData`
5. Batch both calls when approval is needed
6. Handle status updates (pending → confirmed)
7. Implement fallback for unsupported wallets

**Tests**: `tests/components/CTASection.test.tsx`
- Test batch transaction flow
- Test single transaction flow (when already approved)
- Test error handling
- Test status display

### Phase 3: Add Capability Detection (Optional Enhancement)

Use `useCapabilities` from wagmi to detect if wallet supports batching:
- If supported: use `useSendCalls`
- If not: fall back to sequential `writeContractAsync` calls

## Technical Implementation Details

### Encoding Calls

```typescript
import { encodeFunctionData } from 'viem';

// Encode USDC approve
const approveData = encodeFunctionData({
  abi: ERC20_ABI,
  functionName: 'approve',
  args: [CONTRACT_ADDRESS, ENTRY_FEE_USDC],
});

// Encode sendOne
const sendOneData = encodeFunctionData({
  abi: CONTRACT_ABI,
  functionName: 'sendOne',
});

// Batch calls
const calls = [
  { to: USDC_ADDRESS, data: approveData },
  { to: CONTRACT_ADDRESS, data: sendOneData },
];
```

### Using useSendCalls

```typescript
import { useSendCalls } from 'wagmi';
import { useCallsStatus } from 'wagmi';

const { sendCalls, data: callsId } = useSendCalls();

// Send batch
sendCalls({ calls });

// Track status
const { data: status } = useCallsStatus({
  id: callsId,
  query: { enabled: !!callsId, refetchInterval: 1000 },
});
```

### Fallback Strategy

```typescript
// Check if already approved
if (currentAllowance >= ENTRY_FEE_USDC) {
  // Just send sendOne (single call)
  sendCalls({ calls: [{ to: CONTRACT_ADDRESS, data: sendOneData }] });
} else {
  // Batch approve + sendOne
  sendCalls({ calls: [approveCall, sendOneCall] });
}
```

## File Changes Summary

| File | Action |
|------|--------|
| `src/hooks/useBatchSendOne.ts` | Create new hook |
| `src/components/CTASection.tsx` | Update to use batch transactions |
| `tests/hooks/useBatchSendOne.test.ts` | Add tests |
| `tests/components/CTASection.test.tsx` | Update/add tests |

## Testing Strategy

1. **Unit Tests**
   - Verify call encoding produces correct data
   - Verify batch array structure
   - Verify fallback logic

2. **Integration Tests**
   - Mock wagmi hooks
   - Test full flow with mocked wallet responses

3. **Manual Testing**
   - Test in Farcaster miniapp context
   - Test in Base app context
   - Test with Coinbase Wallet
   - Verify single confirmation UX

## Rollout Plan

1. Implement behind feature flag (optional)
2. Test on preview deployment
3. Merge to main after verification

## References

- [EIP-5792 Specification](https://www.eip5792.xyz/reference/sendCalls)
- [Wagmi useSendCalls](https://wagmi.sh/react/api/hooks/useSendCalls)
- [Wagmi useCallsStatus](https://wagmi.sh/react/api/hooks/useCallsStatus)
- [Base Batch Transactions](https://docs.base.org/base-account/improve-ux/batch-transactions)
- [Farcaster Wallet Integration](https://miniapps.farcaster.xyz/docs/guides/wallets)
- [Viem sendCalls](https://viem.sh/docs/actions/wallet/sendCalls)

## Notes

- Farcaster executes transactions **sequentially, not atomically**
- No paymaster support for batched calls in Farcaster currently
- `useSendCalls` returns a `callsId`, not a transaction hash
- Use `useCallsStatus` to poll for completion status
