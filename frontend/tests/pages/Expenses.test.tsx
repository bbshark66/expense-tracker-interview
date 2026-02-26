import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Expenses } from '../../src/pages/Expenses';
import type { Expense } from '../../src/types';

// Mock expenses data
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
];

// Mock hooks
const mockCreateExpense = { mutate: vi.fn(), isPending: false };
const mockUpdateExpense = { mutate: vi.fn(), isPending: false };
const mockDeleteExpense = { mutate: vi.fn(), isPending: false };

vi.mock('../../src/hooks/useExpenses', () => ({
  useExpenses: vi.fn(() => ({
    data: mockExpenses,
    isLoading: false,
  })),
  useCreateExpense: () => mockCreateExpense,
  useUpdateExpense: () => mockUpdateExpense,
  useDeleteExpense: () => mockDeleteExpense,
}));

// Mock child components
vi.mock('../../src/components/ExpenseList', () => ({
  ExpenseList: ({ expenses, onEdit, onDelete }: any) => (
    <div data-testid="expense-list">
      {expenses.map((e: Expense) => (
        <div key={e.id} data-testid={`expense-${e.id}`}>
          <span>{e.description}</span>
          <button onClick={() => onEdit(e)} data-testid={`edit-${e.id}`}>Edit</button>
          <button onClick={() => onDelete(e.id)} data-testid={`delete-${e.id}`}>Delete</button>
        </div>
      ))}
    </div>
  ),
}));

vi.mock('../../src/components/ExpenseForm', () => ({
  ExpenseForm: ({ onSubmit, onCancel, initialData, isLoading }: any) => (
    <div data-testid="expense-form">
      <span data-testid="form-mode">{initialData ? 'edit' : 'create'}</span>
      <button onClick={() => onSubmit({ amount: 100, description: 'Test', categoryId: 1, date: '2024-01-01' })} data-testid="form-submit">
        Submit
      </button>
      <button onClick={onCancel} data-testid="form-cancel">Cancel</button>
    </div>
  ),
}));

vi.mock('../../src/components/Modal', () => ({
  Modal: ({ isOpen, onClose, title, children }: any) => (
    isOpen ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        <button onClick={onClose} data-testid="modal-close">Close</button>
        {children}
      </div>
    ) : null
  ),
}));

// Mock lucide-react
vi.mock('lucide-react', () => ({
  Plus: () => <span>+</span>,
  Search: () => <span>Search</span>,
  Calendar: () => <span>Calendar</span>,
}));

describe('Expenses Page', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  const renderExpenses = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <Expenses />
      </QueryClientProvider>
    );
  };

  describe('Rendering', () => {
    it('should render page title', () => {
      renderExpenses();
      expect(screen.getByText('Expenses')).toBeInTheDocument();
    });

    it('should render Add Expense button', () => {
      renderExpenses();
      expect(screen.getByText('Add Expense')).toBeInTheDocument();
    });

    it('should render search input', () => {
      renderExpenses();
      expect(screen.getByPlaceholderText('Search expenses...')).toBeInTheDocument();
    });

    it('should render date filter section', () => {
      renderExpenses();
      expect(screen.getByText('Date Range')).toBeInTheDocument();
    });

    it('should render expense list', () => {
      renderExpenses();
      expect(screen.getByTestId('expense-list')).toBeInTheDocument();
    });
  });

  describe('Date Filter Presets', () => {
    it('should render all date preset buttons', () => {
      renderExpenses();

      expect(screen.getByText('All Time')).toBeInTheDocument();
      expect(screen.getByText('This Month')).toBeInTheDocument();
      expect(screen.getByText('Last Month')).toBeInTheDocument();
      expect(screen.getByText('Last 12 Months')).toBeInTheDocument();
      expect(screen.getByText('Custom')).toBeInTheDocument();
    });

    it('should highlight All Time by default', () => {
      renderExpenses();

      const allTimeButton = screen.getByText('All Time');
      expect(allTimeButton).toHaveClass('bg-indigo-600', 'text-white');
    });

    it('should switch active preset when clicked', () => {
      renderExpenses();

      const thisMonthButton = screen.getByText('This Month');
      fireEvent.click(thisMonthButton);

      expect(thisMonthButton).toHaveClass('bg-indigo-600', 'text-white');
    });

    it('should show custom date inputs when Custom is selected', () => {
      renderExpenses();

      fireEvent.click(screen.getByText('Custom'));

      expect(screen.getByLabelText('From:')).toBeInTheDocument();
      expect(screen.getByLabelText('To:')).toBeInTheDocument();
    });
  });

  describe('Search', () => {
    it('should update search input value', () => {
      renderExpenses();

      const searchInput = screen.getByPlaceholderText('Search expenses...');
      fireEvent.change(searchInput, { target: { value: 'lunch' } });

      expect(searchInput).toHaveValue('lunch');
    });
  });

  describe('Create Expense', () => {
    it('should open create modal when Add Expense is clicked', () => {
      renderExpenses();

      // Click the Add Expense button (not the modal title)
      const addButton = screen.getByRole('button', { name: /add expense/i });
      fireEvent.click(addButton);

      expect(screen.getByTestId('modal')).toBeInTheDocument();
    });

    it('should show create form mode in modal', () => {
      renderExpenses();

      fireEvent.click(screen.getByText('Add Expense'));

      expect(screen.getByTestId('form-mode')).toHaveTextContent('create');
    });

    it('should close modal when cancel is clicked', () => {
      renderExpenses();

      fireEvent.click(screen.getByText('Add Expense'));
      expect(screen.getByTestId('modal')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('form-cancel'));
      expect(screen.queryByTestId('modal')).not.toBeInTheDocument();
    });

    it('should call createExpense when form is submitted', () => {
      renderExpenses();

      fireEvent.click(screen.getByText('Add Expense'));
      fireEvent.click(screen.getByTestId('form-submit'));

      expect(mockCreateExpense.mutate).toHaveBeenCalled();
    });
  });

  describe('Edit Expense', () => {
    it('should open edit modal when edit button is clicked', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('edit-1'));

      expect(screen.getByTestId('modal')).toBeInTheDocument();
      expect(screen.getByText('Edit Expense')).toBeInTheDocument();
    });

    it('should show edit form mode in modal', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('edit-1'));

      expect(screen.getByTestId('form-mode')).toHaveTextContent('edit');
    });

    it('should call updateExpense when form is submitted in edit mode', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('edit-1'));
      fireEvent.click(screen.getByTestId('form-submit'));

      expect(mockUpdateExpense.mutate).toHaveBeenCalled();
    });
  });

  describe('Delete Expense', () => {
    it('should open delete confirmation modal when delete is clicked', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('delete-1'));

      expect(screen.getByTestId('modal')).toBeInTheDocument();
      expect(screen.getByText('Delete Expense')).toBeInTheDocument();
    });

    it('should show confirmation message', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('delete-1'));

      expect(screen.getByText(/are you sure you want to delete/i)).toBeInTheDocument();
    });

    it('should close modal when cancel is clicked in delete confirmation', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('delete-1'));

      const cancelButton = screen.getByRole('button', { name: 'Cancel' });
      fireEvent.click(cancelButton);

      expect(screen.queryByText('Delete Expense')).not.toBeInTheDocument();
    });

    it('should call deleteExpense when delete is confirmed', () => {
      renderExpenses();

      fireEvent.click(screen.getByTestId('delete-1'));

      // Get all delete buttons and find the confirm one (not the row delete button)
      const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
      // The confirm button is in the modal
      const confirmDeleteButton = deleteButtons.find(btn =>
        btn.closest('[data-testid="modal"]')
      );
      fireEvent.click(confirmDeleteButton!);

      expect(mockDeleteExpense.mutate).toHaveBeenCalledWith(1, expect.any(Object));
    });
  });

  describe('Loading State', () => {
    it('should show loading indicator when loading', async () => {
      const { useExpenses } = await import('../../src/hooks/useExpenses');
      vi.mocked(useExpenses).mockReturnValueOnce({
        data: undefined,
        isLoading: true,
      } as any);

      renderExpenses();

      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });
  });
});
