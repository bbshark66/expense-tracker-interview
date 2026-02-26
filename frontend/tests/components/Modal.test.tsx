import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Modal } from '../../src/components/Modal';

// Mock lucide-react
vi.mock('lucide-react', () => ({
  X: () => <span data-testid="close-icon">X</span>,
}));

describe('Modal', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    document.body.style.overflow = 'unset';
  });

  const renderModal = (isOpen = true, title = 'Test Modal') => {
    return render(
      <Modal isOpen={isOpen} onClose={mockOnClose} title={title}>
        <div data-testid="modal-content">Modal Content</div>
      </Modal>
    );
  };

  describe('Rendering', () => {
    it('should render modal when isOpen is true', () => {
      renderModal(true);

      expect(screen.getByText('Test Modal')).toBeInTheDocument();
      expect(screen.getByTestId('modal-content')).toBeInTheDocument();
    });

    it('should not render modal when isOpen is false', () => {
      renderModal(false);

      expect(screen.queryByText('Test Modal')).not.toBeInTheDocument();
      expect(screen.queryByTestId('modal-content')).not.toBeInTheDocument();
    });

    it('should render title correctly', () => {
      renderModal(true, 'Custom Title');

      expect(screen.getByText('Custom Title')).toBeInTheDocument();
    });

    it('should render children correctly', () => {
      render(
        <Modal isOpen={true} onClose={mockOnClose} title="Test">
          <p>Child paragraph</p>
          <button>Child button</button>
        </Modal>
      );

      expect(screen.getByText('Child paragraph')).toBeInTheDocument();
      expect(screen.getByText('Child button')).toBeInTheDocument();
    });

    it('should render close button', () => {
      renderModal();

      expect(screen.getByTestId('close-icon')).toBeInTheDocument();
    });
  });

  describe('Close Behavior', () => {
    it('should call onClose when close button is clicked', () => {
      renderModal();

      const closeButton = screen.getByTestId('close-icon').parentElement!;
      fireEvent.click(closeButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should call onClose when backdrop is clicked', () => {
      renderModal();

      // The backdrop has bg-black bg-opacity-25 class
      const backdrop = document.querySelector('.bg-black.bg-opacity-25');
      expect(backdrop).toBeInTheDocument();

      fireEvent.click(backdrop!);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should call onClose when Escape key is pressed', () => {
      renderModal();

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should not call onClose for other keys', () => {
      renderModal();

      fireEvent.keyDown(document, { key: 'Enter' });
      fireEvent.keyDown(document, { key: 'Tab' });

      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });

  describe('Body Overflow', () => {
    it('should set body overflow to hidden when modal opens', () => {
      renderModal(true);

      expect(document.body.style.overflow).toBe('hidden');
    });

    it('should reset body overflow when modal closes', () => {
      const { rerender } = renderModal(true);

      expect(document.body.style.overflow).toBe('hidden');

      rerender(
        <Modal isOpen={false} onClose={mockOnClose} title="Test">
          <div>Content</div>
        </Modal>
      );

      expect(document.body.style.overflow).toBe('unset');
    });

    it('should cleanup event listener on unmount', () => {
      const { unmount } = renderModal(true);

      unmount();

      // After unmount, Escape should not trigger onClose
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });
});
