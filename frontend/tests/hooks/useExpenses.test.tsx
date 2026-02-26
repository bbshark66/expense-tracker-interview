import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useExpenses,
  useExpense,
  useMonthlyTotal,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
} from '../../src/hooks/useExpenses';
import * as expensesApi from '../../src/api/expenses';
import type { Expense, MonthlyTotal } from '../../src/types';

// Mock the expenses API
vi.mock('../../src/api/expenses', () => ({
  getExpenses: vi.fn(),
  getExpense: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  deleteExpense: vi.fn(),
  getMonthlyTotal: vi.fn(),
}));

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
];

const mockMonthlyTotal: MonthlyTotal = {
  total: 500.00,
  year: 2024,
  month: 1,
};

describe('useExpenses Hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  describe('useExpenses', () => {
    it('should fetch expenses', async () => {
      vi.mocked(expensesApi.getExpenses).mockResolvedValueOnce(mockExpenses);

      const { result } = renderHook(() => useExpenses(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.data).toEqual(mockExpenses);
      expect(expensesApi.getExpenses).toHaveBeenCalledWith(undefined);
    });

    it('should pass search params to API', async () => {
      vi.mocked(expensesApi.getExpenses).mockResolvedValueOnce([]);

      const params = { search: 'lunch', startDate: '2024-01-01' };
      renderHook(() => useExpenses(params), { wrapper });

      await waitFor(() => {
        expect(expensesApi.getExpenses).toHaveBeenCalledWith(params);
      });
    });

    it('should use different query key for different params', async () => {
      vi.mocked(expensesApi.getExpenses).mockResolvedValue(mockExpenses);

      const { result: result1 } = renderHook(() => useExpenses({ search: 'a' }), { wrapper });
      const { result: result2 } = renderHook(() => useExpenses({ search: 'b' }), { wrapper });

      await waitFor(() => {
        expect(result1.current.isLoading).toBe(false);
        expect(result2.current.isLoading).toBe(false);
      });

      // Both calls should be made with different params
      expect(expensesApi.getExpenses).toHaveBeenCalledWith({ search: 'a' });
      expect(expensesApi.getExpenses).toHaveBeenCalledWith({ search: 'b' });
    });
  });

  describe('useExpense', () => {
    it('should fetch single expense by id', async () => {
      vi.mocked(expensesApi.getExpense).mockResolvedValueOnce(mockExpenses[0]);

      const { result } = renderHook(() => useExpense(1), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.data).toEqual(mockExpenses[0]);
      expect(expensesApi.getExpense).toHaveBeenCalledWith(1);
    });

    it('should not fetch when id is 0', async () => {
      const { result } = renderHook(() => useExpense(0), { wrapper });

      // Should not trigger fetch
      expect(expensesApi.getExpense).not.toHaveBeenCalled();
    });
  });

  describe('useMonthlyTotal', () => {
    it('should fetch monthly total', async () => {
      vi.mocked(expensesApi.getMonthlyTotal).mockResolvedValueOnce(mockMonthlyTotal);

      const { result } = renderHook(() => useMonthlyTotal(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.data).toEqual(mockMonthlyTotal);
    });

    it('should pass year and month params', async () => {
      vi.mocked(expensesApi.getMonthlyTotal).mockResolvedValueOnce(mockMonthlyTotal);

      renderHook(() => useMonthlyTotal(2024, 6), { wrapper });

      await waitFor(() => {
        expect(expensesApi.getMonthlyTotal).toHaveBeenCalledWith(2024, 6);
      });
    });
  });

  describe('useCreateExpense', () => {
    it('should create expense', async () => {
      const newExpense = { ...mockExpenses[0], id: 2 };
      vi.mocked(expensesApi.createExpense).mockResolvedValueOnce(newExpense);

      const { result } = renderHook(() => useCreateExpense(), { wrapper });

      await act(async () => {
        result.current.mutate({
          categoryId: 1,
          amount: 25.50,
          description: 'Lunch',
          date: '2024-01-15',
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(expensesApi.createExpense).toHaveBeenCalled();
    });

    it('should invalidate queries on success', async () => {
      vi.mocked(expensesApi.createExpense).mockResolvedValueOnce(mockExpenses[0]);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useCreateExpense(), { wrapper });

      await act(async () => {
        result.current.mutate({
          categoryId: 1,
          amount: 25.50,
          description: 'Lunch',
          date: '2024-01-15',
        });
      });

      await waitFor(() => {
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['expenses'] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['monthly-total'] });
      });
    });
  });

  describe('useUpdateExpense', () => {
    it('should update expense', async () => {
      const updatedExpense = { ...mockExpenses[0], amount: 30 };
      vi.mocked(expensesApi.updateExpense).mockResolvedValueOnce(updatedExpense);

      const { result } = renderHook(() => useUpdateExpense(), { wrapper });

      await act(async () => {
        result.current.mutate({
          id: 1,
          data: { amount: 30 },
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(expensesApi.updateExpense).toHaveBeenCalledWith(1, { amount: 30 });
    });

    it('should invalidate queries on success', async () => {
      vi.mocked(expensesApi.updateExpense).mockResolvedValueOnce(mockExpenses[0]);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useUpdateExpense(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 1, data: { amount: 30 } });
      });

      await waitFor(() => {
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['expenses'] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['monthly-total'] });
      });
    });
  });

  describe('useDeleteExpense', () => {
    it('should delete expense', async () => {
      vi.mocked(expensesApi.deleteExpense).mockResolvedValueOnce(undefined);

      const { result } = renderHook(() => useDeleteExpense(), { wrapper });

      await act(async () => {
        result.current.mutate(1);
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(expensesApi.deleteExpense).toHaveBeenCalledWith(1);
    });

    it('should invalidate queries on success', async () => {
      vi.mocked(expensesApi.deleteExpense).mockResolvedValueOnce(undefined);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useDeleteExpense(), { wrapper });

      await act(async () => {
        result.current.mutate(1);
      });

      await waitFor(() => {
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['expenses'] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['monthly-total'] });
      });
    });
  });
});
