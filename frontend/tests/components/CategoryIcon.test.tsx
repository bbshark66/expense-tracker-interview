import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CategoryIcon } from '../../src/components/CategoryIcon';

// Mock lucide-react icons
vi.mock('lucide-react', () => ({
  Utensils: ({ className }: { className?: string }) => (
    <span data-testid="icon-utensils" className={className}>Utensils</span>
  ),
  Car: ({ className }: { className?: string }) => (
    <span data-testid="icon-car" className={className}>Car</span>
  ),
  Film: ({ className }: { className?: string }) => (
    <span data-testid="icon-film" className={className}>Film</span>
  ),
  FileText: ({ className }: { className?: string }) => (
    <span data-testid="icon-file-text" className={className}>FileText</span>
  ),
  ShoppingBag: ({ className }: { className?: string }) => (
    <span data-testid="icon-shopping-bag" className={className}>ShoppingBag</span>
  ),
  MoreHorizontal: ({ className }: { className?: string }) => (
    <span data-testid="icon-more-horizontal" className={className}>MoreHorizontal</span>
  ),
}));

describe('CategoryIcon', () => {
  describe('Icon Mapping', () => {
    it('should render utensils icon for "utensils"', () => {
      render(<CategoryIcon icon="utensils" />);
      expect(screen.getByTestId('icon-utensils')).toBeInTheDocument();
    });

    it('should render car icon for "car"', () => {
      render(<CategoryIcon icon="car" />);
      expect(screen.getByTestId('icon-car')).toBeInTheDocument();
    });

    it('should render film icon for "film"', () => {
      render(<CategoryIcon icon="film" />);
      expect(screen.getByTestId('icon-film')).toBeInTheDocument();
    });

    it('should render file-text icon for "file-text"', () => {
      render(<CategoryIcon icon="file-text" />);
      expect(screen.getByTestId('icon-file-text')).toBeInTheDocument();
    });

    it('should render shopping-bag icon for "shopping-bag"', () => {
      render(<CategoryIcon icon="shopping-bag" />);
      expect(screen.getByTestId('icon-shopping-bag')).toBeInTheDocument();
    });
  });

  describe('Fallback Icon', () => {
    it('should render more-horizontal icon for unknown icon name', () => {
      render(<CategoryIcon icon="unknown" />);
      expect(screen.getByTestId('icon-more-horizontal')).toBeInTheDocument();
    });

    it('should render more-horizontal icon for empty string', () => {
      render(<CategoryIcon icon="" />);
      expect(screen.getByTestId('icon-more-horizontal')).toBeInTheDocument();
    });
  });

  describe('Styling', () => {
    it('should apply default className to icon', () => {
      render(<CategoryIcon icon="utensils" />);
      const icon = screen.getByTestId('icon-utensils');
      expect(icon).toHaveClass('w-8', 'h-8');
    });

    it('should apply custom className to icon', () => {
      render(<CategoryIcon icon="utensils" className="w-4 h-4" />);
      const icon = screen.getByTestId('icon-utensils');
      expect(icon).toHaveClass('w-4', 'h-4');
    });

    it('should render wrapper with correct styling', () => {
      const { container } = render(<CategoryIcon icon="utensils" />);
      const wrapper = container.firstChild;
      expect(wrapper).toHaveClass('p-2', 'bg-indigo-100', 'rounded-full', 'text-indigo-600');
    });
  });
});
