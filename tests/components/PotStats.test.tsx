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
    it('renders pot value in ETH format', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')} // 0.1 ETH
          totalEntries={BigInt(50)}
          estimatedPayout={BigInt('1000000000000000')} // 0.001 ETH
        />
      );
      expect(screen.getByText('0.1000 ETH')).toBeInTheDocument();
    });

    it('renders pot value with 4 decimal places', () => {
      render(
        <PotStats
          potValue={BigInt('123456789012345678')} // ~0.1235 ETH
          totalEntries={BigInt(100)}
          estimatedPayout={BigInt('1234567890123456')}
        />
      );
      // Should be formatted to 4 decimal places
      expect(screen.getByText(/0\.1235/)).toBeInTheDocument();
    });

    it('handles zero pot value', () => {
      render(
        <PotStats
          potValue={BigInt(0)}
          totalEntries={BigInt(0)}
          estimatedPayout={BigInt(0)}
        />
      );
      // Both pot and payout show 0.0000 ETH when zero
      const zeroEthElements = screen.getAllByText('0.0000 ETH');
      expect(zeroEthElements.length).toBeGreaterThanOrEqual(1);
    });

    it('handles large pot value', () => {
      render(
        <PotStats
          potValue={BigInt('10000000000000000000')} // 10 ETH
          totalEntries={BigInt(10000)}
          estimatedPayout={BigInt('100000000000000000')}
        />
      );
      expect(screen.getByText('10.0000 ETH')).toBeInTheDocument();
    });
  });

  describe('Total Entries Display', () => {
    it('renders total entries count', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')}
          totalEntries={BigInt(150)}
          estimatedPayout={BigInt('1000000000000000')}
        />
      );
      expect(screen.getByText('150')).toBeInTheDocument();
    });

    it('renders zero entries', () => {
      render(
        <PotStats
          potValue={BigInt(0)}
          totalEntries={BigInt(0)}
          estimatedPayout={BigInt(0)}
        />
      );
      expect(screen.getByText('0')).toBeInTheDocument();
    });

    it('formats large entry numbers with locale string', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000000')}
          totalEntries={BigInt(10000)}
          estimatedPayout={BigInt('1000000000000000000')}
        />
      );
      // Should be formatted with commas (10,000)
      expect(screen.getByText('10,000')).toBeInTheDocument();
    });
  });

  describe('Estimated Payout Display', () => {
    it('renders estimated payout per winner', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')}
          totalEntries={BigInt(100)}
          estimatedPayout={BigInt('1000000000000000')} // 0.001 ETH
        />
      );
      expect(screen.getByText('0.0010 ETH')).toBeInTheDocument();
    });

    it('handles zero payout', () => {
      render(
        <PotStats
          potValue={BigInt(0)}
          totalEntries={BigInt(0)}
          estimatedPayout={BigInt(0)}
        />
      );
      // Should show 0.0000 ETH for payout
      const zeroEthElements = screen.getAllByText('0.0000 ETH');
      expect(zeroEthElements.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Labels', () => {
    it('displays "Total Pot" label', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')}
          totalEntries={BigInt(100)}
          estimatedPayout={BigInt('1000000000000000')}
        />
      );
      expect(screen.getByText(/Total Pot/i)).toBeInTheDocument();
    });

    it('displays "Total Entries" label', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')}
          totalEntries={BigInt(100)}
          estimatedPayout={BigInt('1000000000000000')}
        />
      );
      expect(screen.getByText(/Total Entries/i)).toBeInTheDocument();
    });

    it('displays "Payout Per Winner" label', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')}
          totalEntries={BigInt(100)}
          estimatedPayout={BigInt('1000000000000000')}
        />
      );
      expect(screen.getByText(/Payout Per Winner/i)).toBeInTheDocument();
    });

    it('displays "Last 100 win" message', () => {
      render(
        <PotStats
          potValue={BigInt('100000000000000000')}
          totalEntries={BigInt(100)}
          estimatedPayout={BigInt('1000000000000000')}
        />
      );
      expect(screen.getByText(/Last 100 win/i)).toBeInTheDocument();
    });
  });

  describe('USD Estimates', () => {
    it('displays USD estimate for pot value', () => {
      render(
        <PotStats
          potValue={BigInt('1000000000000000000')} // 1 ETH
          totalEntries={BigInt(1000)}
          estimatedPayout={BigInt('10000000000000000')}
        />
      );
      // Should show USD estimate (assuming ~$2500/ETH)
      expect(screen.getByText(/\$2,?500/)).toBeInTheDocument();
    });
  });

  describe('BigInt Handling', () => {
    it('correctly handles BigInt values', () => {
      const potValue = BigInt('500000000000000000'); // 0.5 ETH
      const totalEntries = BigInt(500);
      const estimatedPayout = BigInt('5000000000000000'); // 0.005 ETH

      render(
        <PotStats
          potValue={potValue}
          totalEntries={totalEntries}
          estimatedPayout={estimatedPayout}
        />
      );

      expect(screen.getByText('0.5000 ETH')).toBeInTheDocument();
      expect(screen.getByText('500')).toBeInTheDocument();
      expect(screen.getByText('0.0050 ETH')).toBeInTheDocument();
    });
  });
});
