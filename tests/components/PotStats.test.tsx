import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PotStats } from '@/components/PotStats';

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div className={className} {...props}>{children}</div>
    ),
  },
}));

describe('PotStats', () => {
  describe('Pot Value Display', () => {
    it('renders pot value in USDC format', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)} // 100 USDC
          totalEntries={BigInt(50)}
        />
      );
      expect(screen.getByText('$100.00')).toBeInTheDocument();
    });

    it('renders pot value with 2 decimal places', () => {
      render(
        <PotStats
          potValue={BigInt(123_456_789)} // 123.45... USDC
          totalEntries={BigInt(100)}
        />
      );
      // Should be formatted to 2 decimal places
      expect(screen.getByText('$123.45')).toBeInTheDocument();
    });

    it('handles zero pot value', () => {
      render(
        <PotStats
          potValue={BigInt(0)}
          totalEntries={BigInt(0)}
        />
      );
      // Both pot and payout show $0.00 when zero
      const zeroUsdcElements = screen.getAllByText('$0.00');
      expect(zeroUsdcElements.length).toBeGreaterThanOrEqual(1);
    });

    it('handles large pot value', () => {
      render(
        <PotStats
          potValue={BigInt(10_000_000_000)} // 10,000 USDC
          totalEntries={BigInt(10000)}
        />
      );
      expect(screen.getByText('$10000.00')).toBeInTheDocument();
    });
  });

  describe('Total Entries Display', () => {
    it('renders total entries count', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)}
          totalEntries={BigInt(150)}
        />
      );
      expect(screen.getByText('150')).toBeInTheDocument();
    });

    it('renders zero entries', () => {
      render(
        <PotStats
          potValue={BigInt(0)}
          totalEntries={BigInt(0)}
        />
      );
      expect(screen.getByText('0')).toBeInTheDocument();
    });

    it('formats large entry numbers with locale string', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000_000)}
          totalEntries={BigInt(10000)}
        />
      );
      // Should be formatted with commas (10,000)
      expect(screen.getByText('10,000')).toBeInTheDocument();
    });
  });

  describe('Estimated Payout Display', () => {
    it('calculates payout based on actual entries when under 100', () => {
      render(
        <PotStats
          potValue={BigInt(10_000_000)} // 10 USDC
          totalEntries={BigInt(10)} // 10 entries
        />
      );
      // 10 USDC / 10 entries = $1.00 per winner
      expect(screen.getByText('$1.00')).toBeInTheDocument();
      expect(screen.getByText('split among 10')).toBeInTheDocument();
    });

    it('calculates payout with 100 divisor when at or above 100 entries', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)} // 100 USDC
          totalEntries={BigInt(100)}
        />
      );
      // 100 USDC / 100 = $1.00 per winner
      expect(screen.getByText('$1.00')).toBeInTheDocument();
      expect(screen.getByText('USDC each')).toBeInTheDocument();
    });

    it('handles zero payout', () => {
      render(
        <PotStats
          potValue={BigInt(0)}
          totalEntries={BigInt(0)}
        />
      );
      // Should show $0.00 for payout
      const zeroUsdcElements = screen.getAllByText('$0.00');
      expect(zeroUsdcElements.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Labels', () => {
    it('displays "Total Pot" label', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)}
          totalEntries={BigInt(100)}
        />
      );
      expect(screen.getByText(/Total Pot/i)).toBeInTheDocument();
    });

    it('displays "Total Entries" label', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)}
          totalEntries={BigInt(100)}
        />
      );
      expect(screen.getByText(/Total Entries/i)).toBeInTheDocument();
    });

    it('displays "Payout Per Winner" label', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)}
          totalEntries={BigInt(100)}
        />
      );
      expect(screen.getByText(/Payout Per Winner/i)).toBeInTheDocument();
    });

    it('displays "Last 100 win" message', () => {
      render(
        <PotStats
          potValue={BigInt(100_000_000)}
          totalEntries={BigInt(100)}
        />
      );
      expect(screen.getByText(/Last 100 win/i)).toBeInTheDocument();
    });

    it('displays "USDC" label for pot', () => {
      render(
        <PotStats
          potValue={BigInt(1_000_000)} // 1 USDC
          totalEntries={BigInt(100)}
        />
      );
      // Check for USDC labels (pot shows "USDC", payout shows "USDC each")
      expect(screen.getByText('USDC')).toBeInTheDocument();
    });
  });

  describe('BigInt Handling', () => {
    it('correctly handles BigInt values', () => {
      const potValue = BigInt(500_000_000); // 500 USDC
      const totalEntries = BigInt(100); // 100 entries = full queue

      render(
        <PotStats
          potValue={potValue}
          totalEntries={totalEntries}
        />
      );

      expect(screen.getByText('$500.00')).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument();
      // 500 / 100 = $5.00 per winner
      expect(screen.getByText('$5.00')).toBeInTheDocument();
    });
  });
});
