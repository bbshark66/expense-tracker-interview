import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard } from '../../src/pages/Dashboard';
import type { Expense, MonthlyTotal } from '../../src/types';

// Mock hooks
const mockExpenses: Expense[] = [
  {
    id: 1,
    userId: 1,
    categoryId: 1,
    amount: 25.50,
    description: 'Lunch',
    date: '2024-01-15',
    createdAt: '2024-01-15',
    categoryName: 'Food',
    categoryIcon: 'utensils',
  },
  {
    id: 2,
    userId: 1,
    categoryId: 2,
    amount: 15.00,
    description: 'Bus fare',
    date: '2024-01-16',
    createdAt: '2024-01-16',
    categoryName: 'Transport',
    categoryIcon: 'car',
  },
];

const mockMonthlyTotal: MonthlyTotal = {
  total: 500.00,
  year: 2024,
  month: 1,
};

const mockLastMonthTotal: MonthlyTotal = {
  total: 400.00,
  year: 2023,
  month: 12,
};

vi.mock('../../src/hooks/useExpenses', () => ({
  useExpenses: vi.fn(() => ({
    data: mockExpenses,
    isLoading: false,
  })),
  useMonthlyTotal: vi.fn((year?: number, month?: number) => {
    if (year && month) {
      return { data: mockLastMonthTotal, isLoading: false };
    }
    return { data: mockMonthlyTotal, isLoading: false };
  }),
}));

// Mock ExpenseList component
vi.mock('../../src/components/ExpenseList', () => ({
  ExpenseList: ({ expenses, onEdit, onDelete }: any) => (
    <div data-testid="expense-list">
      {expenses.map((e: Expense) => (
        <div key={e.id} data-testid={`expense-${e.id}`}>
          {e.description} - ${e.amount}
        </div>
      ))}
    </div>
  ),
}));

// Mock lucide-react
vi.mock('lucide-react', () => ({
  DollarSign: () => <span data-testid="icon-dollar">$</span>,
  TrendingUp: () => <span data-testid="icon-trending-up">↑</span>,
  TrendingDown: () => <span data-testid="icon-trending-down">↓</span>,
  Receipt: () => <span data-testid="icon-receipt">Receipt</span>,
}));

describe('Dashboard Page', () => {
  const mockOnEditExpense = vi.fn();
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  const renderDashboard = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <Dashboard onEditExpense={mockOnEditExpense} />
      </QueryClientProvider>
    );
  };

  describe('Rendering', () => {
    it('should render page title', () => {
      renderDashboard();

      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    it('should render Recent Expenses section', () => {
      renderDashboard();

      expect(screen.getByText('Recent Expenses')).toBeInTheDocument();
    });
  });

  describe('Stats Cards', () => {
    it('should display monthly spending', () => {
      renderDashboard();

      expect(screen.getByText(/Spending/)).toBeInTheDocument();
      expect(screen.getByText('$500.00')).toBeInTheDocument();
    });

    it('should display total expenses count', () => {
      renderDashboard();

      expect(screen.getByText('Total Expenses')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('should display average per expense', () => {
      renderDashboard();

      expect(screen.getByText('Avg per Expense')).toBeInTheDocument();
      // Average of 25.50 + 15.00 = 40.50 / 2 = 20.25
      expect(screen.getByText('$20.25')).toBeInTheDocument();
    });

    it('should show month comparison percentage', () => {
      renderDashboard();

      // (500 - 400) / 400 * 100 = 25%
      expect(screen.getByText(/25.0% vs last month/)).toBeInTheDocument();
    });
  });

  describe('Recent Expenses', () => {
    it('should render expense list', () => {
      renderDashboard();

      expect(screen.getByTestId('expense-list')).toBeInTheDocument();
    });

    it('should display recent expenses', () => {
      renderDashboard();

      expect(screen.getByTestId('expense-1')).toBeInTheDocument();
      expect(screen.getByTestId('expense-2')).toBeInTheDocument();
    });
  });

  describe('Loading State', () => {
    it('should show loading indicator for expenses', async () => {
      const { useExpenses } = await import('../../src/hooks/useExpenses');
      vi.mocked(useExpenses).mockReturnValueOnce({
        data: undefined,
        isLoading: true,
      } as any);

      renderDashboard();

      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });
  });

  describe('Empty State', () => {
    it('should show $0.00 average when no expenses', async () => {
      const { useExpenses } = await import('../../src/hooks/useExpenses');
      vi.mocked(useExpenses).mockReturnValueOnce({
        data: [],
        isLoading: false,
      } as any);

      renderDashboard();

      expect(screen.getByText('$0.00')).toBeInTheDocument();
    });
  });
});
