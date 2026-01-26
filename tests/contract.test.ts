import { describe, it, expect } from "vitest";
import {
  CONTRACT_ABI,
  ENTRY_FEE_USDC,
  ENTRY_FEE_DISPLAY,
  USDC_DECIMALS,
  COUNTDOWN_DURATION_SECONDS,
  QUEUE_SIZE,
  formatUSDC,
  ERC20_ABI,
  USDC_ADDRESS,
} from "@/lib/contract";

describe("Contract Configuration", () => {
  it("should have correct entry fee (1 USDC with 6 decimals)", () => {
    expect(ENTRY_FEE_USDC).toBe(BigInt(1_000_000));
    expect(ENTRY_FEE_DISPLAY).toBe("1");
    expect(USDC_DECIMALS).toBe(6);
  });

  it("should have 42-minute countdown duration", () => {
    expect(COUNTDOWN_DURATION_SECONDS).toBe(42 * 60);
    expect(COUNTDOWN_DURATION_SECONDS).toBe(2520);
  });

  it("should have queue size of 100", () => {
    expect(QUEUE_SIZE).toBe(100);
  });

  it("should have valid ABI with required functions", () => {
    const functionNames = CONTRACT_ABI.filter(
      (item) => item.type === "function"
    ).map((item) => item.name);

    expect(functionNames).toContain("sendOne");
    expect(functionNames).toContain("endGame");
    expect(functionNames).toContain("batchPayout");
    expect(functionNames).toContain("getTimeRemaining");
    expect(functionNames).toContain("getCurrentQueuePositions");
    expect(functionNames).toContain("getUserStats");
    expect(functionNames).toContain("canEndGame");
    expect(functionNames).toContain("getEstimatedPayout");
  });

  it("should have required events in ABI", () => {
    const eventNames = CONTRACT_ABI.filter((item) => item.type === "event").map(
      (item) => item.name
    );

    expect(eventNames).toContain("EntryAdded");
    expect(eventNames).toContain("CountdownReset");
    expect(eventNames).toContain("GameEnded");
    expect(eventNames).toContain("BatchPayoutExecuted");
  });

  it("sendOne function should be nonpayable (uses USDC transfer)", () => {
    const sendOneFunc = CONTRACT_ABI.find(
      (item) => item.type === "function" && item.name === "sendOne"
    );
    expect(sendOneFunc?.stateMutability).toBe("nonpayable");
  });

  it("batchPayout function should be nonpayable", () => {
    const batchPayoutFunc = CONTRACT_ABI.find(
      (item) => item.type === "function" && item.name === "batchPayout"
    );
    expect(batchPayoutFunc?.stateMutability).toBe("nonpayable");
  });

  it("should have usdcToken view function", () => {
    const usdcTokenFunc = CONTRACT_ABI.find(
      (item) => item.type === "function" && item.name === "usdcToken"
    );
    expect(usdcTokenFunc?.stateMutability).toBe("view");
  });

  it("should have getWinnerCount view function", () => {
    const getWinnerCountFunc = CONTRACT_ABI.find(
      (item) => item.type === "function" && item.name === "getWinnerCount"
    );
    expect(getWinnerCountFunc).toBeDefined();
    expect(getWinnerCountFunc?.stateMutability).toBe("view");
  });

  it("should NOT have emergencyWithdraw function (removed for security)", () => {
    const emergencyFunc = CONTRACT_ABI.find(
      (item) => item.type === "function" && item.name === "emergencyWithdraw"
    );
    expect(emergencyFunc).toBeUndefined();
  });
});

describe("USDC Configuration", () => {
  it("should have valid USDC address", () => {
    expect(USDC_ADDRESS).toMatch(/^0x[a-fA-F0-9]{40}$/);
  });

  it("should have ERC20 ABI with required functions", () => {
    const functionNames = ERC20_ABI.filter(
      (item) => item.type === "function"
    ).map((item) => item.name);

    expect(functionNames).toContain("approve");
    expect(functionNames).toContain("allowance");
    expect(functionNames).toContain("balanceOf");
    expect(functionNames).toContain("decimals");
  });

  it("formatUSDC should format values correctly", () => {
    expect(formatUSDC(BigInt(1_000_000))).toBe("1.00");
    expect(formatUSDC(BigInt(1_500_000))).toBe("1.50");
    expect(formatUSDC(BigInt(100_000_000))).toBe("100.00");
    expect(formatUSDC(BigInt(0))).toBe("0.00");
  });
});
