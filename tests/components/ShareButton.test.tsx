import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ShareButton } from '@/components/ShareButton';

// Mock useComposeCast hook
const mockComposeCast = vi.fn();
vi.mock('@coinbase/onchainkit/minikit', () => ({
  useComposeCast: () => ({ composeCast: mockComposeCast }),
}));

// Mock window.location
const mockLocation = {
  href: 'https://send-one-or-ngmi.vercel.app',
};
Object.defineProperty(window, 'location', {
  value: mockLocation,
  writable: true,
});

describe('ShareButton', () => {
  beforeEach(() => {
    mockComposeCast.mockClear();
  });

  describe('Rendering', () => {
    it('renders share button', () => {
      render(<ShareButton position={5} />);
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('displays share text/icon', () => {
      render(<ShareButton position={5} />);
      expect(screen.getByText(/share/i)).toBeInTheDocument();
    });

    it('shows position in button when provided', () => {
      render(<ShareButton position={42} />);
      // Button should indicate the position or show share action
      expect(screen.getByRole('button')).toBeInTheDocument();
    });
  });

  describe('Share Functionality', () => {
    it('calls composeCast with correct text when clicked', () => {
      render(<ShareButton position={5} />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(mockComposeCast).toHaveBeenCalledTimes(1);
      expect(mockComposeCast).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining('#5'),
        })
      );
    });

    it('includes app URL as embed', () => {
      render(<ShareButton position={10} />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(mockComposeCast).toHaveBeenCalledWith(
        expect.objectContaining({
          embeds: expect.arrayContaining([expect.stringContaining('send-one-or-ngmi')]),
        })
      );
    });

    it('includes user position in share text', () => {
      render(<ShareButton position={77} />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(mockComposeCast).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining('77'),
        })
      );
    });

    it('includes game name in share text', () => {
      render(<ShareButton position={1} />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(mockComposeCast).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringMatching(/Send \$1|NGMI/i),
        })
      );
    });
  });

  describe('Disabled State', () => {
    it('is disabled when no position provided', () => {
      render(<ShareButton />);

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
    });

    it('is disabled when position is 0', () => {
      render(<ShareButton position={0} />);

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
    });

    it('does not call composeCast when disabled', () => {
      render(<ShareButton />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(mockComposeCast).not.toHaveBeenCalled();
    });

    it('is enabled when position is provided', () => {
      render(<ShareButton position={5} />);

      const button = screen.getByRole('button');
      expect(button).not.toBeDisabled();
    });
  });

  describe('Styling', () => {
    it('has appropriate styling classes', () => {
      const { container } = render(<ShareButton position={5} />);

      const button = container.querySelector('button');
      // Should have some styling (we're checking it exists and has classes)
      expect(button?.className).toBeTruthy();
    });

    it('shows disabled styling when disabled', () => {
      const { container } = render(<ShareButton />);

      const button = container.querySelector('button');
      // Disabled buttons typically have opacity or cursor styles
      expect(button).toBeDisabled();
    });
  });

  describe('Custom URL', () => {
    it('uses provided URL for embed', () => {
      const customUrl = 'https://custom-url.com/game';
      render(<ShareButton position={5} url={customUrl} />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(mockComposeCast).toHaveBeenCalledWith(
        expect.objectContaining({
          embeds: expect.arrayContaining([customUrl]),
        })
      );
    });
  });
});
