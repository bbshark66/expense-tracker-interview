import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestApp, setupTestDatabase, clearTestDatabase, testDb } from './testApp';
import { generateToken } from '../../src/middleware/auth';
import bcrypt from 'bcryptjs';

const app = createTestApp();

describe('Import Routes', () => {
  let authToken: string;
  let userId: number;

  const validCsv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food
2024-01-16,15.00,Bus fare,Transport`;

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

  describe('POST /api/import/session', () => {
    it('should create a new import session', async () => {
      const response = await request(app)
        .post('/api/import/session')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(201);
      expect(response.body.session).toBeDefined();
      expect(response.body.session.status).toBe('upload');
    });

    it('should return 401 without auth', async () => {
      const response = await request(app).post('/api/import/session');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/import/session', () => {
    it('should return 404 when no active session', async () => {
      const response = await request(app)
        .get('/api/import/session')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('No active import session');
    });

    it('should return active session', async () => {
      // Create a session first
      await request(app)
        .post('/api/import/session')
        .set('Authorization', `Bearer ${authToken}`);

      const response = await request(app)
        .get('/api/import/session')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.session).toBeDefined();
    });
  });

  describe('POST /api/import/upload', () => {
    it('should upload and parse CSV', async () => {
      const response = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: validCsv,
        });

      expect(response.status).toBe(201);
      expect(response.body.session).toBeDefined();
      expect(response.body.structure).toBeDefined();
      expect(response.body.structure.headers).toContain('date');
      expect(response.body.structure.rowCount).toBe(2);
    });

    it('should detect delimiter', async () => {
      const semicolonCsv = `date;amount;description
2024-01-15;25.50;Lunch`;

      const response = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: semicolonCsv,
        });

      expect(response.status).toBe(201);
      expect(response.body.structure.delimiter).toBe(';');
    });

    it('should suggest column mappings', async () => {
      const response = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: validCsv,
        });

      expect(response.status).toBe(201);
      expect(response.body.structure.suggestedMapping.date).toBe('date');
      expect(response.body.structure.suggestedMapping.amount).toBe('amount');
    });

    it('should return 400 for empty CSV', async () => {
      const response = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: 'date,amount',
        });

      expect(response.status).toBe(400);
    });

    it('should return 400 for missing fileName', async () => {
      const response = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          csvContent: validCsv,
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/import/session/:id/mapping', () => {
    let sessionId: number;

    beforeEach(async () => {
      // Create session and upload CSV
      const uploadResponse = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: validCsv,
        });

      sessionId = uploadResponse.body.session.id;
    });

    it('should save column mapping and parse rows', async () => {
      const response = await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          columnMapping: {
            date: 'date',
            amount: 'amount',
            description: 'description',
            category: 'category',
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.parsedRows).toHaveLength(2);
      expect(response.body.validCount).toBe(2);
      expect(response.body.invalidCount).toBe(0);
    });

    it('should return 404 for non-existent session', async () => {
      const response = await request(app)
        .post('/api/import/session/99999/mapping')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          columnMapping: {
            date: 'date',
            amount: 'amount',
            description: 'description',
          },
        });

      expect(response.status).toBe(404);
    });

    it('should return 400 for missing required mapping', async () => {
      const response = await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          columnMapping: {
            date: 'date',
            // missing amount and description
          },
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/import/session/:id/skip', () => {
    let sessionId: number;

    beforeEach(async () => {
      // Create session, upload CSV, and save mapping
      const uploadResponse = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: validCsv,
        });

      sessionId = uploadResponse.body.session.id;

      await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          columnMapping: {
            date: 'date',
            amount: 'amount',
            description: 'description',
            category: 'category',
          },
        });
    });

    it('should skip a row', async () => {
      const response = await request(app)
        .post(`/api/import/session/${sessionId}/skip`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          rowIndex: 0,
          skip: true,
        });

      expect(response.status).toBe(200);
      expect(response.body.row.skipped).toBe(true);
    });

    it('should unskip a row', async () => {
      // Skip first
      await request(app)
        .post(`/api/import/session/${sessionId}/skip`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ rowIndex: 0, skip: true });

      // Then unskip
      const response = await request(app)
        .post(`/api/import/session/${sessionId}/skip`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ rowIndex: 0, skip: false });

      expect(response.status).toBe(200);
      expect(response.body.row.skipped).toBe(false);
    });
  });

  describe('POST /api/import/session/:id/confirm', () => {
    let sessionId: number;

    beforeEach(async () => {
      // Full setup: upload and mapping
      const uploadResponse = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: validCsv,
        });

      sessionId = uploadResponse.body.session.id;

      await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          columnMapping: {
            date: 'date',
            amount: 'amount',
            description: 'description',
            category: 'category',
          },
        });
    });

    it('should confirm import and create expenses', async () => {
      const response = await request(app)
        .post(`/api/import/session/${sessionId}/confirm`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.importedCount).toBe(2);
      expect(response.body.skippedCount).toBe(0);
      expect(response.body.history).toBeDefined();

      // Verify expenses were created
      const expenses = await testDb('expenses').where({ userId });
      expect(expenses).toHaveLength(2);
    });

    it('should not import skipped rows', async () => {
      // Skip first row
      await request(app)
        .post(`/api/import/session/${sessionId}/skip`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ rowIndex: 0, skip: true });

      const response = await request(app)
        .post(`/api/import/session/${sessionId}/confirm`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.importedCount).toBe(1);
      expect(response.body.skippedCount).toBe(1);
    });
  });

  describe('DELETE /api/import/session/:id', () => {
    let sessionId: number;

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/import/session')
        .set('Authorization', `Bearer ${authToken}`);

      sessionId = response.body.session.id;
    });

    it('should cancel session', async () => {
      const response = await request(app)
        .delete(`/api/import/session/${sessionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(204);

      // Verify cancelled
      const session = await testDb('import_sessions').where({ id: sessionId }).first();
      expect(session.status).toBe('cancelled');
    });

    it('should return 404 for non-existent session', async () => {
      const response = await request(app)
        .delete('/api/import/session/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/import/history', () => {
    beforeEach(async () => {
      // Complete an import to create history
      const uploadResponse = await request(app)
        .post('/api/import/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          fileName: 'test.csv',
          csvContent: validCsv,
        });

      const sessionId = uploadResponse.body.session.id;

      await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          columnMapping: {
            date: 'date',
            amount: 'amount',
            description: 'description',
            category: 'category',
          },
        });

      await request(app)
        .post(`/api/import/session/${sessionId}/confirm`)
        .set('Authorization', `Bearer ${authToken}`);
    });

    it('should return import history', async () => {
      const response = await request(app)
        .get('/api/import/history')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].fileName).toBe('test.csv');
      expect(response.body[0].importedRows).toBe(2);
    });

    it('should not include history from other users', async () => {
      // Create another user
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hash',
      });
      const otherToken = generateToken({ userId: otherUserId, email: 'other@example.com' });

      const response = await request(app)
        .get('/api/import/history')
        .set('Authorization', `Bearer ${otherToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(0);
    });
  });
});
