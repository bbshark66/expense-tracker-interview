import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestApp, setupTestDatabase, clearTestDatabase, testDb } from './testApp';
import { generateToken } from '../../src/middleware/auth';
import bcrypt from 'bcryptjs';

const app = createTestApp();

describe('Expenses Routes', () => {
  let authToken: string;
  let userId: number;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await testDb.destroy();
  });

  beforeEach(async () => {
    await clearTestDatabase();

    // Create test user and get auth token
    const passwordHash = await bcrypt.hash('password123', 10);
    const [id] = await testDb('users').insert({
      email: 'test@example.com',
      passwordHash,
    });
    userId = id;
    authToken = generateToken({ userId, email: 'test@example.com' });
  });

  describe('GET /api/expenses', () => {
    beforeEach(async () => {
      // Create test expenses
      await testDb('expenses').insert([
        { userId, categoryId: 1, amount: 25.50, description: 'Lunch', date: '2024-01-15' },
        { userId, categoryId: 2, amount: 15.00, description: 'Bus fare', date: '2024-01-16' },
      ]);
    });

    it('should return expenses for authenticated user', async () => {
      const response = await request(app)
        .get('/api/expenses')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body[0].categoryName).toBeDefined();
    });

    it('should return 401 without auth token', async () => {
      const response = await request(app).get('/api/expenses');

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Authentication required');
    });

    it('should return 403 with invalid token', async () => {
      const response = await request(app)
        .get('/api/expenses')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(403);
    });

    it('should filter by search query', async () => {
      const response = await request(app)
        .get('/api/expenses?search=Lunch')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].description).toBe('Lunch');
    });

    it('should filter by date range', async () => {
      const response = await request(app)
        .get('/api/expenses?startDate=2024-01-16&endDate=2024-01-16')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].description).toBe('Bus fare');
    });

    it('should not return expenses from other users', async () => {
      // Create another user with expenses
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hash',
      });
      await testDb('expenses').insert({
        userId: otherUserId,
        categoryId: 1,
        amount: 100,
        description: 'Other expense',
        date: '2024-01-15',
      });

      const response = await request(app)
        .get('/api/expenses')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body.every((e: any) => e.userId === userId)).toBe(true);
    });
  });

  describe('GET /api/expenses/:id', () => {
    let expenseId: number;

    beforeEach(async () => {
      const [id] = await testDb('expenses').insert({
        userId,
        categoryId: 1,
        amount: 50,
        description: 'Test expense',
        date: '2024-01-15',
      });
      expenseId = id;
    });

    it('should return expense by id', async () => {
      const response = await request(app)
        .get(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(expenseId);
      expect(response.body.description).toBe('Test expense');
    });

    it('should return 404 for non-existent expense', async () => {
      const response = await request(app)
        .get('/api/expenses/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Expense not found');
    });

    it('should return 404 for expense belonging to another user', async () => {
      // Create another user's expense
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hash',
      });
      const [otherExpenseId] = await testDb('expenses').insert({
        userId: otherUserId,
        categoryId: 1,
        amount: 100,
        description: 'Other expense',
        date: '2024-01-15',
      });

      const response = await request(app)
        .get(`/api/expenses/${otherExpenseId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/expenses/monthly-total', () => {
    beforeEach(async () => {
      await testDb('expenses').insert([
        { userId, categoryId: 1, amount: 100, description: 'Jan expense', date: '2024-01-15' },
        { userId, categoryId: 2, amount: 50, description: 'Jan expense 2', date: '2024-01-20' },
      ]);
    });

    it('should return monthly total', async () => {
      const response = await request(app)
        .get('/api/expenses/monthly-total?year=2024&month=1')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(150);
      expect(response.body.year).toBe(2024);
      expect(response.body.month).toBe(1);
    });

    it('should return 0 for month with no expenses', async () => {
      const response = await request(app)
        .get('/api/expenses/monthly-total?year=2024&month=12')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(0);
    });
  });

  describe('POST /api/expenses', () => {
    it('should create expense', async () => {
      const response = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          categoryId: 1,
          amount: 30.50,
          description: 'New expense',
          date: '2024-02-01',
        });

      expect(response.status).toBe(201);
      expect(response.body.id).toBeDefined();
      expect(response.body.amount).toBe(30.50);
      expect(response.body.description).toBe('New expense');
    });

    it('should return 400 for invalid amount', async () => {
      const response = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          categoryId: 1,
          amount: -10,
          description: 'Invalid expense',
          date: '2024-02-01',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid input');
    });

    it('should return 400 for missing description', async () => {
      const response = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          categoryId: 1,
          amount: 30,
          date: '2024-02-01',
        });

      expect(response.status).toBe(400);
    });

    it('should return 400 for invalid date format', async () => {
      const response = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          categoryId: 1,
          amount: 30,
          description: 'Test',
          date: '01-02-2024',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('PUT /api/expenses/:id', () => {
    let expenseId: number;

    beforeEach(async () => {
      const [id] = await testDb('expenses').insert({
        userId,
        categoryId: 1,
        amount: 50,
        description: 'Original',
        date: '2024-01-15',
      });
      expenseId = id;
    });

    it('should update expense', async () => {
      const response = await request(app)
        .put(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: 75,
          description: 'Updated',
        });

      expect(response.status).toBe(200);
      expect(response.body.amount).toBe(75);
      expect(response.body.description).toBe('Updated');
    });

    it('should return 404 for non-existent expense', async () => {
      const response = await request(app)
        .put('/api/expenses/99999')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ amount: 100 });

      expect(response.status).toBe(404);
    });

    it('should return 400 for invalid update data', async () => {
      const response = await request(app)
        .put(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ amount: -50 });

      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /api/expenses/:id', () => {
    let expenseId: number;

    beforeEach(async () => {
      const [id] = await testDb('expenses').insert({
        userId,
        categoryId: 1,
        amount: 50,
        description: 'To delete',
        date: '2024-01-15',
      });
      expenseId = id;
    });

    it('should delete expense', async () => {
      const response = await request(app)
        .delete(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(204);

      // Verify deletion
      const expense = await testDb('expenses').where({ id: expenseId }).first();
      expect(expense).toBeUndefined();
    });

    it('should return 404 for non-existent expense', async () => {
      const response = await request(app)
        .delete('/api/expenses/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    it('should not delete expense belonging to another user', async () => {
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hash',
      });
      const [otherExpenseId] = await testDb('expenses').insert({
        userId: otherUserId,
        categoryId: 1,
        amount: 100,
        description: 'Other expense',
        date: '2024-01-15',
      });

      const response = await request(app)
        .delete(`/api/expenses/${otherExpenseId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);

      // Verify not deleted
      const expense = await testDb('expenses').where({ id: otherExpenseId }).first();
      expect(expense).toBeDefined();
    });
  });
});
