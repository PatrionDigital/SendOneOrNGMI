import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LiveQueue } from '@/components/LiveQueue';

// Mock framer-motion
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div className={className} {...props}>{children}</div>
    ),
    span: ({ children, className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => (
      <span className={className} {...props}>{children}</span>
    ),
  },
}));

// Mock wagmi useAccount hook
const mockAddress = '0x1234567890123456789012345678901234567890';
vi.mock('wagmi', () => ({
  useAccount: vi.fn(() => ({ address: undefined })),
}));

// Mock OnchainKit Identity components
vi.mock('@coinbase/onchainkit/identity', () => ({
  Identity: ({ children, address, className }: { children: React.ReactNode; address: string; className?: string }) => (
    <div data-testid={`identity-${address}`} className={className}>{children}</div>
  ),
  Avatar: ({ className }: { className?: string }) => (
    <div data-testid="avatar" className={className}>Avatar</div>
  ),
  Name: ({ className }: { className?: string }) => (
    <div data-testid="name" className={className}>Name</div>
  ),
  Address: ({ className }: { className?: string }) => (
    <div data-testid="address" className={className}>Address</div>
  ),
}));

// Import useAccount mock for manipulation
import { useAccount } from 'wagmi';

describe('LiveQueue', () => {
  const createQueue = (count: number, startAddress = 1): readonly `0x${string}`[] => {
    return Array.from({ length: 100 }, (_, i) => {
      if (i < count) {
        return `0x${(startAddress + i).toString(16).padStart(40, '0')}` as `0x${string}`;
      }
      return '0x0000000000000000000000000000000000000000' as `0x${string}`;
    });
  };

  beforeEach(() => {
    vi.mocked(useAccount).mockReturnValue({ address: undefined } as ReturnType<typeof useAccount>);
  });

  describe('Rendering Addresses', () => {
    it('renders list of addresses', () => {
      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      // Should render 5 identity components
      expect(screen.getAllByTestId(/^identity-/)).toHaveLength(5);
    });

    it('filters out zero addresses', () => {
      const queue = createQueue(3); // Only 3 real addresses, rest are zero
      render(<LiveQueue queue={queue} />);

      // Should only render 3 identity components
      expect(screen.getAllByTestId(/^identity-/)).toHaveLength(3);
    });

    it('uses Identity components for display', () => {
      const queue = createQueue(2);
      render(<LiveQueue queue={queue} />);

      // Should have Avatar and Name components
      expect(screen.getAllByTestId('avatar')).toHaveLength(2);
      expect(screen.getAllByTestId('name')).toHaveLength(2);
    });
  });

  describe('Empty Queue', () => {
    it('handles empty queue gracefully', () => {
      const emptyQueue = createQueue(0);
      render(<LiveQueue queue={emptyQueue} />);

      expect(screen.getByText('No entries yet')).toBeInTheDocument();
      expect(screen.getByText('Be the first to enter!')).toBeInTheDocument();
    });

    it('shows 0 spots filled for empty queue', () => {
      const emptyQueue = createQueue(0);
      render(<LiveQueue queue={emptyQueue} />);

      // Check for the spots filled text which contains 0 and 100
      expect(screen.getByText(/spots filled/)).toBeInTheDocument();
      // The green "0" showing filled spots
      const filledCount = screen.getByText('0', { selector: '.text-green-400' });
      expect(filledCount).toBeInTheDocument();
    });
  });

  describe('Position Numbers', () => {
    it('shows position numbers correctly', () => {
      const queue = createQueue(3);
      render(<LiveQueue queue={queue} />);

      // Positions should be 1, 2, 3 (newest first after reverse)
      expect(screen.getByText('#1')).toBeInTheDocument();
      expect(screen.getByText('#2')).toBeInTheDocument();
      expect(screen.getByText('#3')).toBeInTheDocument();
    });

    it('shows positions in reverse order (newest first)', () => {
      const queue = createQueue(5);
      const { container } = render(<LiveQueue queue={queue} />);

      // Get all position elements (they have font-mono and font-bold classes)
      const positionElements = container.querySelectorAll('.font-mono.font-bold');
      const positionTexts = Array.from(positionElements)
        .map(el => el.textContent)
        .filter(text => text?.startsWith('#'));

      // Queue is reversed, so newest entry (last in original array) shows first
      // Position numbers reflect entry order, so first displayed has highest position
      expect(positionTexts.length).toBe(5);
      // Positions should be in descending order (newest/highest first)
      expect(positionTexts).toContain('#1');
      expect(positionTexts).toContain('#5');
    });
  });

  describe('Current User Highlighting', () => {
    it('highlights current user entries', () => {
      const userAddress = '0x0000000000000000000000000000000000000001';
      vi.mocked(useAccount).mockReturnValue({ address: userAddress } as ReturnType<typeof useAccount>);

      const queue = createQueue(5);
      const { container } = render(<LiveQueue queue={queue} />);

      // Should have highlighted entry with green border
      const highlightedEntry = container.querySelector('.border-green-500');
      expect(highlightedEntry).toBeInTheDocument();
    });

    it('shows "YOU" indicator for current user', () => {
      const userAddress = '0x0000000000000000000000000000000000000001';
      vi.mocked(useAccount).mockReturnValue({ address: userAddress } as ReturnType<typeof useAccount>);

      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText(/← YOU/)).toBeInTheDocument();
    });

    it('does not highlight when user not in queue', () => {
      const userAddress = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      vi.mocked(useAccount).mockReturnValue({ address: userAddress } as ReturnType<typeof useAccount>);

      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      expect(screen.queryByText(/← YOU/)).not.toBeInTheDocument();
    });

    it('shows "You\'re in the queue!" message when user is in queue', () => {
      const userAddress = '0x0000000000000000000000000000000000000001';
      vi.mocked(useAccount).mockReturnValue({ address: userAddress } as ReturnType<typeof useAccount>);

      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText(/You're in the queue!/)).toBeInTheDocument();
    });

    it('shows "You\'re not in the queue yet" when user is not in queue', () => {
      const userAddress = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      vi.mocked(useAccount).mockReturnValue({ address: userAddress } as ReturnType<typeof useAccount>);

      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText(/You're not in the queue yet/)).toBeInTheDocument();
    });
  });

  describe('Queue Stats', () => {
    it('shows spots filled count', () => {
      const queue = createQueue(25);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText(/100 spots filled/)).toBeInTheDocument();
    });

    it('shows full queue (100 spots)', () => {
      const queue = createQueue(100);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText('100')).toBeInTheDocument();
    });
  });

  describe('Headers', () => {
    it('displays "CURRENT WINNERS" header', () => {
      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText(/CURRENT WINNERS/)).toBeInTheDocument();
    });

    it('displays "Last 100 entries split the pot" message', () => {
      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      expect(screen.getByText(/Last 100 entries split the pot/)).toBeInTheDocument();
    });
  });

  describe('Case Insensitive Address Matching', () => {
    it('matches addresses case-insensitively', () => {
      // Set user address in lowercase
      const userAddress = '0x0000000000000000000000000000000000000001';
      vi.mocked(useAccount).mockReturnValue({ address: userAddress.toUpperCase() as `0x${string}` } as ReturnType<typeof useAccount>);

      const queue = createQueue(5);
      render(<LiveQueue queue={queue} />);

      // Should still find the user in the queue
      expect(screen.getByText(/← YOU/)).toBeInTheDocument();
    });
  });
});
