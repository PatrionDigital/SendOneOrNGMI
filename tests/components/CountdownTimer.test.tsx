import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CountdownTimer } from '@/components/CountdownTimer';

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div className={className} {...props}>{children}</div>
    ),
    p: ({ children, className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
      <p className={className} {...props}>{children}</p>
    ),
  },
}));

// Mock number-flow to avoid Web Component issues in tests
vi.mock('@number-flow/react', () => ({
  default: ({ value, className, format }: { value: number; className?: string; format?: { minimumIntegerDigits?: number } }) => {
    const formattedValue = format?.minimumIntegerDigits
      ? value.toString().padStart(format.minimumIntegerDigits, '0')
      : value.toString();
    return <span className={className}>{formattedValue}</span>;
  },
  NumberFlowGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('CountdownTimer', () => {
  describe('Time Display Format', () => {
    it('renders correct MM:SS format for normal time', () => {
      render(<CountdownTimer timeRemaining={725} />);
      // 725 seconds = 12 minutes, 5 seconds
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('05')).toBeInTheDocument();
    });

    it('renders correct format with zero-padded minutes', () => {
      render(<CountdownTimer timeRemaining={300} />);
      // 300 seconds = 5 minutes, 0 seconds
      expect(screen.getByText('05')).toBeInTheDocument();
      expect(screen.getByText('00')).toBeInTheDocument();
    });

    it('renders correct format with zero-padded seconds', () => {
      render(<CountdownTimer timeRemaining={602} />);
      // 602 seconds = 10 minutes, 2 seconds
      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('02')).toBeInTheDocument();
    });

    it('handles zero time remaining', () => {
      render(<CountdownTimer timeRemaining={0} />);
      // Should show two 00s for minutes and seconds
      const zeros = screen.getAllByText('00');
      expect(zeros).toHaveLength(2);
    });

    it('handles large time values correctly', () => {
      render(<CountdownTimer timeRemaining={2520} />);
      // 2520 seconds = 42 minutes, 0 seconds
      expect(screen.getByText('42')).toBeInTheDocument();
      expect(screen.getByText('00')).toBeInTheDocument();
    });
  });

  describe('Visual States', () => {
    it('shows green styling when time > 10 minutes', () => {
      const { container } = render(<CountdownTimer timeRemaining={700} />);
      // Check for green color class on time digits
      const greenElements = container.querySelectorAll('.text-green-400');
      expect(greenElements.length).toBeGreaterThan(0);
    });

    it('shows orange/pulse styling when time < 10 minutes (urgent)', () => {
      const { container } = render(<CountdownTimer timeRemaining={500} />);
      // 500 seconds = ~8 minutes (urgent)
      const orangeElements = container.querySelectorAll('.text-orange-400');
      expect(orangeElements.length).toBeGreaterThan(0);
      // Should have pulse animation
      const pulseElements = container.querySelectorAll('.animate-pulse');
      expect(pulseElements.length).toBeGreaterThan(0);
    });

    it('shows red/pulse styling when time < 2 minutes (critical)', () => {
      const { container } = render(<CountdownTimer timeRemaining={90} />);
      // 90 seconds = 1.5 minutes (critical)
      const redElements = container.querySelectorAll('.text-red-400');
      expect(redElements.length).toBeGreaterThan(0);
      // Should have pulse animation (changed from bounce for smoother effect)
      const pulseElements = container.querySelectorAll('.animate-pulse');
      expect(pulseElements.length).toBeGreaterThan(0);
    });

    it('shows urgent warning message when time < 10 minutes but >= 2 minutes', () => {
      render(<CountdownTimer timeRemaining={300} />);
      expect(screen.getByText(/LESS THAN 10 MINUTES LEFT/i)).toBeInTheDocument();
    });

    it('shows critical warning message when time < 2 minutes', () => {
      render(<CountdownTimer timeRemaining={60} />);
      expect(screen.getByText(/LESS THAN 2 MINUTES/i)).toBeInTheDocument();
    });

    it('shows no warning message when time > 10 minutes', () => {
      render(<CountdownTimer timeRemaining={700} />);
      // No urgent or critical warnings should be shown
      expect(screen.queryByText(/LESS THAN 10 MINUTES/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/LESS THAN 2 MINUTES/i)).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles exactly 10 minutes (600 seconds) as normal', () => {
      const { container } = render(<CountdownTimer timeRemaining={600} />);
      // Exactly 600 seconds is NOT urgent (< 600 is urgent)
      const greenElements = container.querySelectorAll('.text-green-400');
      expect(greenElements.length).toBeGreaterThan(0);
    });

    it('handles exactly 2 minutes (120 seconds) as urgent not critical', () => {
      const { container } = render(<CountdownTimer timeRemaining={120} />);
      // Exactly 120 seconds is NOT critical (< 120 is critical)
      const orangeElements = container.querySelectorAll('.text-orange-400');
      expect(orangeElements.length).toBeGreaterThan(0);
    });

    it('handles 599 seconds as urgent', () => {
      const { container } = render(<CountdownTimer timeRemaining={599} />);
      const orangeElements = container.querySelectorAll('.text-orange-400');
      expect(orangeElements.length).toBeGreaterThan(0);
    });

    it('handles 119 seconds as critical', () => {
      const { container } = render(<CountdownTimer timeRemaining={119} />);
      const redElements = container.querySelectorAll('.text-red-400');
      expect(redElements.length).toBeGreaterThan(0);
    });
  });

  describe('Labels', () => {
    it('displays "Minutes" label', () => {
      render(<CountdownTimer timeRemaining={600} />);
      expect(screen.getByText('Minutes')).toBeInTheDocument();
    });

    it('displays "Seconds" label', () => {
      render(<CountdownTimer timeRemaining={600} />);
      expect(screen.getByText('Seconds')).toBeInTheDocument();
    });

    it('displays "Game Ends In" header', () => {
      render(<CountdownTimer timeRemaining={600} />);
      expect(screen.getByText('Game Ends In')).toBeInTheDocument();
    });
  });
});
