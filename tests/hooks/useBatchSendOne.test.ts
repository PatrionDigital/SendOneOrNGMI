import { describe, it, expect } from 'vitest';
import { encodeFunctionData } from 'viem';
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  USDC_ADDRESS,
  ERC20_ABI,
  ENTRY_FEE_USDC,
} from '@/lib/contract';

describe('Batch Transaction Encoding', () => {
  describe('Call Data Encoding', () => {
    it('encodes USDC approve call correctly', () => {
      const approveData = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACT_ADDRESS, ENTRY_FEE_USDC],
      });

      // Should be a valid hex string starting with function selector
      expect(approveData).toMatch(/^0x[a-fA-F0-9]+$/);
      // approve(address,uint256) selector is 0x095ea7b3
      expect(approveData.slice(0, 10)).toBe('0x095ea7b3');
    });

    it('encodes sendOne call correctly', () => {
      const sendOneData = encodeFunctionData({
        abi: CONTRACT_ABI,
        functionName: 'sendOne',
      });

      // Should be a valid hex string
      expect(sendOneData).toMatch(/^0x[a-fA-F0-9]+$/);
    });

    it('encodes restartGame call correctly', () => {
      const restartGameData = encodeFunctionData({
        abi: CONTRACT_ABI,
        functionName: 'restartGame',
      });

      // Should be a valid hex string
      expect(restartGameData).toMatch(/^0x[a-fA-F0-9]+$/);
    });
  });

  describe('Batch Call Structure', () => {
    it('creates valid batch calls array for approve + sendOne', () => {
      const approveData = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACT_ADDRESS, ENTRY_FEE_USDC],
      });

      const sendOneData = encodeFunctionData({
        abi: CONTRACT_ABI,
        functionName: 'sendOne',
      });

      const calls = [
        { to: USDC_ADDRESS, data: approveData },
        { to: CONTRACT_ADDRESS, data: sendOneData },
      ];

      expect(calls).toHaveLength(2);
      expect(calls[0].to).toBe(USDC_ADDRESS);
      expect(calls[0].data).toBe(approveData);
      expect(calls[1].to).toBe(CONTRACT_ADDRESS);
      expect(calls[1].data).toBe(sendOneData);
    });

    it('creates single call array when already approved', () => {
      const sendOneData = encodeFunctionData({
        abi: CONTRACT_ABI,
        functionName: 'sendOne',
      });

      const calls = [{ to: CONTRACT_ADDRESS, data: sendOneData }];

      expect(calls).toHaveLength(1);
      expect(calls[0].to).toBe(CONTRACT_ADDRESS);
    });

    it('creates valid batch calls array for approve + restartGame', () => {
      const approveData = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACT_ADDRESS, ENTRY_FEE_USDC],
      });

      const restartGameData = encodeFunctionData({
        abi: CONTRACT_ABI,
        functionName: 'restartGame',
      });

      const calls = [
        { to: USDC_ADDRESS, data: approveData },
        { to: CONTRACT_ADDRESS, data: restartGameData },
      ];

      expect(calls).toHaveLength(2);
      expect(calls[0].to).toBe(USDC_ADDRESS);
      expect(calls[1].to).toBe(CONTRACT_ADDRESS);
    });
  });
});
