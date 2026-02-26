import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestApp, setupTestDatabase, clearTestDatabase, testDb } from './testApp';

const app = createTestApp();

describe('Categories Routes', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await testDb.destroy();
  });

  describe('GET /api/categories', () => {
    it('should return all categories', async () => {
      const response = await request(app).get('/api/categories');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(6);

      // Check expected categories
      const categoryNames = response.body.map((c: any) => c.name);
      expect(categoryNames).toContain('Food');
      expect(categoryNames).toContain('Transport');
      expect(categoryNames).toContain('Entertainment');
      expect(categoryNames).toContain('Bills');
      expect(categoryNames).toContain('Shopping');
      expect(categoryNames).toContain('Other');
    });

    it('should return categories with correct structure', async () => {
      const response = await request(app).get('/api/categories');

      expect(response.status).toBe(200);

      const category = response.body[0];
      expect(category).toHaveProperty('id');
      expect(category).toHaveProperty('name');
      expect(category).toHaveProperty('icon');
    });

    it('should return categories without authentication', async () => {
      // Categories endpoint doesn't require auth
      const response = await request(app).get('/api/categories');

      expect(response.status).toBe(200);
    });
  });
});
