import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { Layout } from '../../src/components/Layout';

// Mock lucide-react icons
vi.mock('lucide-react', () => ({
  LayoutDashboard: () => <span data-testid="icon-dashboard" />,
  Receipt: () => <span data-testid="icon-receipt" />,
  Upload: () => <span data-testid="icon-upload" />,
  LogOut: () => <span data-testid="icon-logout" />,
}));

describe('Layout', () => {
  const mockOnLogout = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderLayout = (initialRoute = '/') => {
    return render(
      <MemoryRouter initialEntries={[initialRoute]}>
        <Layout onLogout={mockOnLogout}>
          <div data-testid="page-content">Page Content</div>
        </Layout>
      </MemoryRouter>
    );
  };

  describe('Rendering', () => {
    it('should render the logo', () => {
      renderLayout();
      expect(screen.getByText('ExpenseTracker')).toBeInTheDocument();
    });

    it('should render all navigation links', () => {
      renderLayout();

      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Expenses')).toBeInTheDocument();
      expect(screen.getByText('Import')).toBeInTheDocument();
    });

    it('should render navigation icons', () => {
      renderLayout();

      expect(screen.getByTestId('icon-dashboard')).toBeInTheDocument();
      expect(screen.getByTestId('icon-receipt')).toBeInTheDocument();
      expect(screen.getByTestId('icon-upload')).toBeInTheDocument();
    });

    it('should render logout button', () => {
      renderLayout();

      expect(screen.getByText('Logout')).toBeInTheDocument();
      expect(screen.getByTestId('icon-logout')).toBeInTheDocument();
    });

    it('should render children content', () => {
      renderLayout();

      expect(screen.getByTestId('page-content')).toBeInTheDocument();
      expect(screen.getByText('Page Content')).toBeInTheDocument();
    });
  });

  describe('Navigation Links', () => {
    it('should have correct href for Dashboard', () => {
      renderLayout();

      const dashboardLink = screen.getByText('Dashboard').closest('a');
      expect(dashboardLink).toHaveAttribute('href', '/');
    });

    it('should have correct href for Expenses', () => {
      renderLayout();

      const expensesLink = screen.getByText('Expenses').closest('a');
      expect(expensesLink).toHaveAttribute('href', '/expenses');
    });

    it('should have correct href for Import', () => {
      renderLayout();

      const importLink = screen.getByText('Import').closest('a');
      expect(importLink).toHaveAttribute('href', '/import');
    });
  });

  describe('Active State', () => {
    it('should highlight Dashboard when on root path', () => {
      renderLayout('/');

      const dashboardLink = screen.getByText('Dashboard').closest('a');
      expect(dashboardLink).toHaveClass('text-indigo-600', 'bg-indigo-50');
    });

    it('should highlight Expenses when on expenses path', () => {
      renderLayout('/expenses');

      const expensesLink = screen.getByText('Expenses').closest('a');
      expect(expensesLink).toHaveClass('text-indigo-600', 'bg-indigo-50');
    });

    it('should highlight Import when on import path', () => {
      renderLayout('/import');

      const importLink = screen.getByText('Import').closest('a');
      expect(importLink).toHaveClass('text-indigo-600', 'bg-indigo-50');
    });

    it('should not highlight non-active links', () => {
      renderLayout('/expenses');

      const dashboardLink = screen.getByText('Dashboard').closest('a');
      expect(dashboardLink).not.toHaveClass('bg-indigo-50');
      expect(dashboardLink).toHaveClass('text-gray-600');
    });
  });

  describe('Logout', () => {
    it('should call onLogout when logout button is clicked', () => {
      renderLayout();

      const logoutButton = screen.getByText('Logout').closest('button');
      fireEvent.click(logoutButton!);

      expect(mockOnLogout).toHaveBeenCalledTimes(1);
    });
  });
});
