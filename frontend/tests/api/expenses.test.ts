import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
  getMonthlyTotal,
} from '../../src/api/expenses';
import * as client from '../../src/api/client';
import type { Expense } from '../../src/types';

// Mock the client
vi.mock('../../src/api/client', () => ({
  apiRequest: vi.fn(),
}));

const mockExpense: Expense = {
  id: 1,
  userId: 1,
  categoryId: 1,
  amount: 25.50,
  description: 'Test expense',
  date: '2024-01-15',
  createdAt: '2024-01-15',
  categoryName: 'Food',
  categoryIcon: 'utensils',
};

describe('Expenses API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getExpenses', () => {
    it('should fetch expenses without params', async () => {
      vi.mocked(client.apiRequest).mockResolvedValueOnce([mockExpense]);

      const result = await getExpenses();

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses');
      expect(result).toEqual([mockExpense]);
    });

    it('should include search param', async () => {
      vi.mocked(client.apiRequest).mockResolvedValueOnce([]);

      await getExpenses({ search: 'lunch' });

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses?search=lunch');
    });

    it('should include date range params', async () => {
      vi.mocked(client.apiRequest).mockResolvedValueOnce([]);

      await getExpenses({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });

      expect(client.apiRequest).toHaveBeenCalledWith(
        '/expenses?startDate=2024-01-01&endDate=2024-01-31'
      );
    });

    it('should include all params', async () => {
      vi.mocked(client.apiRequest).mockResolvedValueOnce([]);

      await getExpenses({
        search: 'test',
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });

      expect(client.apiRequest).toHaveBeenCalledWith(
        '/expenses?search=test&startDate=2024-01-01&endDate=2024-01-31'
      );
    });
  });

  describe('getExpense', () => {
    it('should fetch single expense by id', async () => {
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockExpense);

      const result = await getExpense(1);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/1');
      expect(result).toEqual(mockExpense);
    });
  });

  describe('createExpense', () => {
    it('should create expense with data', async () => {
      const newExpense = {
        categoryId: 1,
        amount: 30,
        description: 'New expense',
        date: '2024-02-01',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce({ ...mockExpense, ...newExpense });

      const result = await createExpense(newExpense);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses', {
        method: 'POST',
        body: JSON.stringify(newExpense),
      });
      expect(result.description).toBe('New expense');
    });
  });

  describe('updateExpense', () => {
    it('should update expense with partial data', async () => {
      const updates = { amount: 50 };
      vi.mocked(client.apiRequest).mockResolvedValueOnce({ ...mockExpense, ...updates });

      const result = await updateExpense(1, updates);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/1', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      expect(result.amount).toBe(50);
    });

    it('should update multiple fields', async () => {
      const updates = {
        amount: 75,
        description: 'Updated description',
        categoryId: 2,
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce({ ...mockExpense, ...updates });

      await updateExpense(1, updates);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/1', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    });
  });

  describe('deleteExpense', () => {
    it('should delete expense by id', async () => {
      vi.mocked(client.apiRequest).mockResolvedValueOnce(undefined);

      await deleteExpense(1);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/1', {
        method: 'DELETE',
      });
    });
  });

  describe('getMonthlyTotal', () => {
    it('should fetch monthly total without params', async () => {
      const mockTotal = { total: 500, year: 2024, month: 1 };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockTotal);

      const result = await getMonthlyTotal();

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/monthly-total');
      expect(result).toEqual(mockTotal);
    });

    it('should include year and month params', async () => {
      const mockTotal = { total: 300, year: 2024, month: 6 };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockTotal);

      const result = await getMonthlyTotal(2024, 6);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/monthly-total?year=2024&month=6');
      expect(result).toEqual(mockTotal);
    });

    it('should handle partial params', async () => {
      const mockTotal = { total: 200, year: 2024, month: 1 };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockTotal);

      await getMonthlyTotal(2024);

      expect(client.apiRequest).toHaveBeenCalledWith('/expenses/monthly-total?year=2024');
    });
  });
});
