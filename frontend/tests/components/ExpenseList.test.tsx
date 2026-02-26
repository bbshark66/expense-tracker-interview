import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ExpenseList } from '../../src/components/ExpenseList';
import type { Expense } from '../../src/types';

// Mock lucide-react icons
vi.mock('lucide-react', () => ({
  Pencil: () => <span data-testid="pencil-icon">Edit</span>,
  Trash2: () => <span data-testid="trash-icon">Delete</span>,
}));

// Mock CategoryIcon component
vi.mock('../../src/components/CategoryIcon', () => ({
  CategoryIcon: ({ icon }: { icon: string }) => (
    <span data-testid="category-icon">{icon}</span>
  ),
}));

describe('ExpenseList', () => {
  const mockOnEdit = vi.fn();
  const mockOnDelete = vi.fn();

  const mockExpenses: Expense[] = [
    {
      id: 1,
      userId: 1,
      categoryId: 1,
      amount: 25.50,
      description: 'Lunch at restaurant',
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
    {
      id: 3,
      userId: 1,
      categoryId: 3,
      amount: 50.00,
      description: 'Movie tickets',
      date: '2024-01-17',
      createdAt: '2024-01-17',
      categoryName: 'Entertainment',
      categoryIcon: 'film',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderList = (expenses: Expense[] = mockExpenses) => {
    return render(
      <ExpenseList
        expenses={expenses}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
      />
    );
  };

  describe('Empty State', () => {
    it('should show empty message when no expenses', () => {
      renderList([]);

      expect(screen.getByText(/no expenses found/i)).toBeInTheDocument();
      expect(screen.getByText(/add your first expense/i)).toBeInTheDocument();
    });
  });

  describe('Rendering Expenses', () => {
    it('should render all expenses', () => {
      renderList();

      expect(screen.getByText('Lunch at restaurant')).toBeInTheDocument();
      expect(screen.getByText('Bus fare')).toBeInTheDocument();
      expect(screen.getByText('Movie tickets')).toBeInTheDocument();
    });

    it('should display expense amounts formatted with dollar sign', () => {
      renderList();

      expect(screen.getByText('$25.50')).toBeInTheDocument();
      expect(screen.getByText('$15.00')).toBeInTheDocument();
      expect(screen.getByText('$50.00')).toBeInTheDocument();
    });

    it('should display category names', () => {
      renderList();

      expect(screen.getByText(/food/i)).toBeInTheDocument();
      expect(screen.getByText(/transport/i)).toBeInTheDocument();
      expect(screen.getByText(/entertainment/i)).toBeInTheDocument();
    });

    it('should render category icons', () => {
      renderList();

      const icons = screen.getAllByTestId('category-icon');
      expect(icons).toHaveLength(3);
    });

    it('should format dates correctly', () => {
      renderList();

      // Verify all three expense dates are shown (may vary by timezone)
      // Dates should be formatted as "Jan XX, 2024" style
      const dateElements = screen.getAllByText(/jan \d+, 2024/i);
      expect(dateElements.length).toBe(3);
    });
  });

  describe('Edit Action', () => {
    it('should render edit buttons for each expense', () => {
      renderList();

      const editButtons = screen.getAllByTitle('Edit');
      expect(editButtons).toHaveLength(3);
    });

    it('should call onEdit with expense when edit button is clicked', () => {
      renderList();

      const editButtons = screen.getAllByTitle('Edit');
      fireEvent.click(editButtons[0]);

      expect(mockOnEdit).toHaveBeenCalledWith(mockExpenses[0]);
    });

    it('should call onEdit with correct expense for each row', () => {
      renderList();

      const editButtons = screen.getAllByTitle('Edit');

      fireEvent.click(editButtons[1]);
      expect(mockOnEdit).toHaveBeenCalledWith(mockExpenses[1]);

      fireEvent.click(editButtons[2]);
      expect(mockOnEdit).toHaveBeenCalledWith(mockExpenses[2]);
    });
  });

  describe('Delete Action', () => {
    it('should render delete buttons for each expense', () => {
      renderList();

      const deleteButtons = screen.getAllByTitle('Delete');
      expect(deleteButtons).toHaveLength(3);
    });

    it('should call onDelete with expense id when delete button is clicked', () => {
      renderList();

      const deleteButtons = screen.getAllByTitle('Delete');
      fireEvent.click(deleteButtons[0]);

      expect(mockOnDelete).toHaveBeenCalledWith(1);
    });

    it('should call onDelete with correct id for each row', () => {
      renderList();

      const deleteButtons = screen.getAllByTitle('Delete');

      fireEvent.click(deleteButtons[1]);
      expect(mockOnDelete).toHaveBeenCalledWith(2);

      fireEvent.click(deleteButtons[2]);
      expect(mockOnDelete).toHaveBeenCalledWith(3);
    });
  });

  describe('Amount Formatting', () => {
    it('should format amounts with two decimal places', () => {
      const expenseWithRoundAmount: Expense[] = [{
        id: 1,
        userId: 1,
        categoryId: 1,
        amount: 100,
        description: 'Round amount',
        date: '2024-01-15',
        createdAt: '2024-01-15',
        categoryName: 'Food',
        categoryIcon: 'utensils',
      }];

      renderList(expenseWithRoundAmount);

      expect(screen.getByText('$100.00')).toBeInTheDocument();
    });

    it('should handle decimal amounts correctly', () => {
      const expenseWithDecimal: Expense[] = [{
        id: 1,
        userId: 1,
        categoryId: 1,
        amount: 99.99,
        description: 'Decimal amount',
        date: '2024-01-15',
        createdAt: '2024-01-15',
        categoryName: 'Food',
        categoryIcon: 'utensils',
      }];

      renderList(expenseWithDecimal);

      expect(screen.getByText('$99.99')).toBeInTheDocument();
    });
  });

  describe('Single Expense', () => {
    it('should render correctly with single expense', () => {
      const singleExpense: Expense[] = [mockExpenses[0]];
      renderList(singleExpense);

      expect(screen.getByText('Lunch at restaurant')).toBeInTheDocument();
      expect(screen.getAllByTitle('Edit')).toHaveLength(1);
      expect(screen.getAllByTitle('Delete')).toHaveLength(1);
    });
  });
});
