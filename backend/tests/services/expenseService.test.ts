import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { testDb, setupTestDatabase, clearTestDatabase, destroyTestDatabase } from '../setup';

// Mock the db module to use test database
vi.mock('../../src/db/knex.js', () => ({
  default: testDb,
}));

// Import after mocking
import {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
  getMonthlyTotal,
} from '../../src/services/expenseService';

describe('ExpenseService', () => {
  let testUserId: number;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await destroyTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();

    // Create test user
    const [id] = await testDb('users').insert({
      email: 'testuser@example.com',
      passwordHash: 'hashedpassword',
    });
    testUserId = id;
  });

  describe('createExpense', () => {
    it('should create an expense successfully', async () => {
      const expense = await createExpense({
        userId: testUserId,
        categoryId: 1,
        amount: 25.50,
        description: 'Lunch at restaurant',
        date: '2024-01-15',
      });

      expect(expense).toBeDefined();
      expect(expense.id).toBeDefined();
      expect(expense.amount).toBe(25.50);
      expect(expense.description).toBe('Lunch at restaurant');
      expect(expense.date).toBe('2024-01-15');
    });

    it('should create multiple expenses for same user', async () => {
      await createExpense({
        userId: testUserId,
        categoryId: 1,
        amount: 10,
        description: 'Expense 1',
        date: '2024-01-01',
      });

      await createExpense({
        userId: testUserId,
        categoryId: 2,
        amount: 20,
        description: 'Expense 2',
        date: '2024-01-02',
      });

      const expenses = await listExpenses({ userId: testUserId });
      expect(expenses).toHaveLength(2);
    });
  });

  describe('listExpenses', () => {
    beforeEach(async () => {
      // Create test expenses
      await testDb('expenses').insert([
        { userId: testUserId, categoryId: 1, amount: 10, description: 'Food expense', date: '2024-01-15' },
        { userId: testUserId, categoryId: 2, amount: 20, description: 'Transport expense', date: '2024-01-16' },
        { userId: testUserId, categoryId: 1, amount: 30, description: 'Another food', date: '2024-02-01' },
      ]);
    });

    it('should list all expenses for a user', async () => {
      const expenses = await listExpenses({ userId: testUserId });

      expect(expenses).toHaveLength(3);
      expect(expenses[0].categoryName).toBeDefined();
      expect(expenses[0].categoryIcon).toBeDefined();
    });

    it('should order expenses by date descending', async () => {
      const expenses = await listExpenses({ userId: testUserId });

      expect(expenses[0].date).toBe('2024-02-01');
      expect(expenses[1].date).toBe('2024-01-16');
      expect(expenses[2].date).toBe('2024-01-15');
    });

    it('should filter by date range', async () => {
      const expenses = await listExpenses({
        userId: testUserId,
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });

      expect(expenses).toHaveLength(2);
    });

    it('should filter by search term', async () => {
      const expenses = await listExpenses({
        userId: testUserId,
        search: 'food',
      });

      expect(expenses).toHaveLength(2);
      expenses.forEach((expense) => {
        expect(expense.description.toLowerCase()).toContain('food');
      });
    });

    it('should respect limit and offset', async () => {
      const firstPage = await listExpenses({ userId: testUserId, limit: 2, offset: 0 });
      const secondPage = await listExpenses({ userId: testUserId, limit: 2, offset: 2 });

      expect(firstPage).toHaveLength(2);
      expect(secondPage).toHaveLength(1);
    });

    it('should not return expenses from other users', async () => {
      // Create another user with expenses
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      await testDb('expenses').insert({
        userId: otherUserId,
        categoryId: 1,
        amount: 100,
        description: 'Other user expense',
        date: '2024-01-01',
      });

      const expenses = await listExpenses({ userId: testUserId });

      expect(expenses).toHaveLength(3);
      expenses.forEach((expense) => {
        expect(expense.userId).toBe(testUserId);
      });
    });
  });

  describe('getExpense', () => {
    let expenseId: number;

    beforeEach(async () => {
      const [id] = await testDb('expenses').insert({
        userId: testUserId,
        categoryId: 1,
        amount: 50,
        description: 'Test expense',
        date: '2024-01-15',
      });
      expenseId = id;
    });

    it('should get an expense by id', async () => {
      const expense = await getExpense(expenseId, testUserId);

      expect(expense).toBeDefined();
      expect(expense!.id).toBe(expenseId);
      expect(expense!.amount).toBe(50);
    });

    it('should return null for non-existent expense', async () => {
      const expense = await getExpense(99999, testUserId);
      expect(expense).toBeNull();
    });

    it('should not return expense belonging to different user', async () => {
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      const expense = await getExpense(expenseId, otherUserId);
      expect(expense).toBeNull();
    });

    it('should include category information', async () => {
      const expense = await getExpense(expenseId, testUserId);

      expect(expense!.categoryName).toBe('Food');
      expect(expense!.categoryIcon).toBe('utensils');
    });
  });

  describe('updateExpense', () => {
    let expenseId: number;

    beforeEach(async () => {
      const [id] = await testDb('expenses').insert({
        userId: testUserId,
        categoryId: 1,
        amount: 50,
        description: 'Original description',
        date: '2024-01-15',
      });
      expenseId = id;
    });

    it('should update expense amount', async () => {
      const updated = await updateExpense(expenseId, testUserId, { amount: 75 });

      expect(updated).toBeDefined();
      expect(updated!.amount).toBe(75);
    });

    it('should update expense description', async () => {
      const updated = await updateExpense(expenseId, testUserId, {
        description: 'Updated description',
      });

      expect(updated!.description).toBe('Updated description');
    });

    it('should update multiple fields at once', async () => {
      const updated = await updateExpense(expenseId, testUserId, {
        amount: 100,
        description: 'New description',
        categoryId: 2,
        date: '2024-02-01',
      });

      expect(updated!.amount).toBe(100);
      expect(updated!.description).toBe('New description');
      expect(updated!.categoryId).toBe(2);
      expect(updated!.date).toBe('2024-02-01');
    });

    it('should return null when updating non-existent expense', async () => {
      const updated = await updateExpense(99999, testUserId, { amount: 100 });
      expect(updated).toBeNull();
    });

    it('should not update expense belonging to different user', async () => {
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      const updated = await updateExpense(expenseId, otherUserId, { amount: 100 });
      expect(updated).toBeNull();

      // Verify original expense unchanged
      const original = await getExpense(expenseId, testUserId);
      expect(original!.amount).toBe(50);
    });
  });

  describe('deleteExpense', () => {
    let expenseId: number;

    beforeEach(async () => {
      const [id] = await testDb('expenses').insert({
        userId: testUserId,
        categoryId: 1,
        amount: 50,
        description: 'To be deleted',
        date: '2024-01-15',
      });
      expenseId = id;
    });

    it('should delete an expense successfully', async () => {
      const result = await deleteExpense(expenseId, testUserId);

      expect(result).toBe(true);

      const expense = await getExpense(expenseId, testUserId);
      expect(expense).toBeNull();
    });

    it('should return false for non-existent expense', async () => {
      const result = await deleteExpense(99999, testUserId);
      expect(result).toBe(false);
    });

    it('should not delete expense belonging to different user', async () => {
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      const result = await deleteExpense(expenseId, otherUserId);
      expect(result).toBe(false);

      // Verify expense still exists
      const expense = await getExpense(expenseId, testUserId);
      expect(expense).toBeDefined();
    });
  });

  describe('getMonthlyTotal', () => {
    beforeEach(async () => {
      await testDb('expenses').insert([
        { userId: testUserId, categoryId: 1, amount: 100, description: 'Jan expense 1', date: '2024-01-10' },
        { userId: testUserId, categoryId: 2, amount: 200, description: 'Jan expense 2', date: '2024-01-20' },
        { userId: testUserId, categoryId: 1, amount: 50, description: 'Feb expense', date: '2024-02-15' },
      ]);
    });

    it('should calculate monthly total correctly', async () => {
      const total = await getMonthlyTotal(testUserId, 2024, 1);
      expect(total).toBe(300);
    });

    it('should return 0 for month with no expenses', async () => {
      const total = await getMonthlyTotal(testUserId, 2024, 12);
      expect(total).toBe(0);
    });

    it('should only include expenses from specified user', async () => {
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      await testDb('expenses').insert({
        userId: otherUserId,
        categoryId: 1,
        amount: 500,
        description: 'Other user expense',
        date: '2024-01-15',
      });

      const total = await getMonthlyTotal(testUserId, 2024, 1);
      expect(total).toBe(300);
    });
  });
});
