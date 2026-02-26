import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExpenseForm } from '../../src/components/ExpenseForm';
import type { Category, Expense } from '../../src/types';

// Mock the useCategories hook
const mockCategories: Category[] = [
  { id: 1, name: 'Food', icon: 'utensils' },
  { id: 2, name: 'Transport', icon: 'car' },
  { id: 3, name: 'Entertainment', icon: 'film' },
];

vi.mock('../../src/hooks/useCategories', () => ({
  useCategories: () => ({
    data: mockCategories,
    isLoading: false,
    error: null,
  }),
}));

describe('ExpenseForm', () => {
  const mockOnSubmit = vi.fn();
  const mockOnCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderForm = (props = {}) => {
    return render(
      <ExpenseForm
        onSubmit={mockOnSubmit}
        onCancel={mockOnCancel}
        {...props}
      />
    );
  };

  describe('Rendering', () => {
    it('should render all form fields', () => {
      renderForm();

      expect(screen.getByLabelText(/category/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/date/i)).toBeInTheDocument();
    });

    it('should render category options', () => {
      renderForm();

      const select = screen.getByLabelText(/category/i);
      expect(select).toBeInTheDocument();

      mockCategories.forEach((category) => {
        expect(screen.getByText(category.name)).toBeInTheDocument();
      });
    });

    it('should render submit and cancel buttons', () => {
      renderForm();

      expect(screen.getByRole('button', { name: /create/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('should show "Update" button when editing', () => {
      const initialData: Expense = {
        id: 1,
        userId: 1,
        categoryId: 1,
        amount: 25.50,
        description: 'Lunch',
        date: '2024-01-15',
        createdAt: '2024-01-15',
        categoryName: 'Food',
        categoryIcon: 'utensils',
      };

      renderForm({ initialData });

      expect(screen.getByRole('button', { name: /update/i })).toBeInTheDocument();
    });

    it('should show "Saving..." when loading', () => {
      renderForm({ isLoading: true });

      expect(screen.getByRole('button', { name: /saving/i })).toBeInTheDocument();
    });
  });

  describe('Initial Data', () => {
    it('should populate form with initial data when editing', () => {
      const initialData: Expense = {
        id: 1,
        userId: 1,
        categoryId: 2,
        amount: 50.00,
        description: 'Bus fare',
        date: '2024-01-20',
        createdAt: '2024-01-20',
        categoryName: 'Transport',
        categoryIcon: 'car',
      };

      renderForm({ initialData });

      expect(screen.getByLabelText(/category/i)).toHaveValue('2');
      expect(screen.getByLabelText(/amount/i)).toHaveValue(50);
      expect(screen.getByLabelText(/description/i)).toHaveValue('Bus fare');
      expect(screen.getByLabelText(/date/i)).toHaveValue('2024-01-20');
    });
  });

  describe('Validation', () => {
    it('should show error when amount is 0', async () => {
      renderForm();

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/amount must be greater than 0/i)).toBeInTheDocument();
      });

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should show error when description is empty', async () => {
      renderForm();

      const amountInput = screen.getByLabelText(/amount/i);
      fireEvent.change(amountInput, { target: { value: '25' } });

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/description is required/i)).toBeInTheDocument();
      });

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should show error when amount is negative', async () => {
      renderForm();

      const amountInput = screen.getByLabelText(/amount/i);
      fireEvent.change(amountInput, { target: { value: '-10' } });

      const descInput = screen.getByLabelText(/description/i);
      fireEvent.change(descInput, { target: { value: 'Test' } });

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/amount must be greater than 0/i)).toBeInTheDocument();
      });
    });
  });

  describe('Form Submission', () => {
    it('should call onSubmit with form data when valid', async () => {
      renderForm();

      const categorySelect = screen.getByLabelText(/category/i);
      fireEvent.change(categorySelect, { target: { value: '2' } });

      const amountInput = screen.getByLabelText(/amount/i);
      fireEvent.change(amountInput, { target: { value: '35.50' } });

      const descInput = screen.getByLabelText(/description/i);
      fireEvent.change(descInput, { target: { value: 'Uber ride' } });

      const dateInput = screen.getByLabelText(/date/i);
      fireEvent.change(dateInput, { target: { value: '2024-02-15' } });

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          categoryId: 2,
          amount: 35.50,
          description: 'Uber ride',
          date: '2024-02-15',
        });
      });
    });

    it('should call onCancel when cancel button is clicked', () => {
      renderForm();

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      fireEvent.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalled();
    });
  });

  describe('Button States', () => {
    it('should disable submit button when loading', () => {
      renderForm({ isLoading: true });

      const submitButton = screen.getByRole('button', { name: /saving/i });
      expect(submitButton).toBeDisabled();
    });
  });
});
