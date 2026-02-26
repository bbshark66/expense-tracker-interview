import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { testDb, setupTestDatabase, clearTestDatabase, destroyTestDatabase } from '../setup';

// Mock the db module to use test database
vi.mock('../../src/db/knex.js', () => ({
  default: testDb,
}));

// Mock logger to suppress output during tests
vi.mock('../../src/logger.js', () => ({
  default: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

// Import after mocking
import {
  createSession,
  getSession,
  getActiveSession,
  cancelSession,
  uploadCsv,
  saveMapping,
  updateRow,
  skipRow,
  confirmImport,
  listImportHistory,
  getParsedRows,
} from '../../src/services/importService';

describe('ImportService', () => {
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

  describe('createSession', () => {
    it('should create a new import session', async () => {
      const session = await createSession(testUserId);

      expect(session).toBeDefined();
      expect(session.id).toBeDefined();
      expect(session.userId).toBe(testUserId);
      expect(session.status).toBe('upload');
    });

    it('should cancel existing active sessions when creating new one', async () => {
      const session1 = await createSession(testUserId);
      const session2 = await createSession(testUserId);

      // First session should be cancelled
      const oldSession = await getSession(session1.id, testUserId);
      expect(oldSession!.status).toBe('cancelled');

      // New session should be active
      expect(session2.status).toBe('upload');
    });
  });

  describe('getSession', () => {
    it('should get session by id', async () => {
      const created = await createSession(testUserId);
      const fetched = await getSession(created.id, testUserId);

      expect(fetched).toBeDefined();
      expect(fetched!.id).toBe(created.id);
    });

    it('should return null for non-existent session', async () => {
      const session = await getSession(99999, testUserId);
      expect(session).toBeNull();
    });

    it('should not return session belonging to different user', async () => {
      const created = await createSession(testUserId);

      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      const session = await getSession(created.id, otherUserId);
      expect(session).toBeNull();
    });
  });

  describe('getActiveSession', () => {
    it('should get active session for user', async () => {
      const created = await createSession(testUserId);
      const active = await getActiveSession(testUserId);

      expect(active).toBeDefined();
      expect(active!.id).toBe(created.id);
    });

    it('should return null when no active session', async () => {
      const active = await getActiveSession(testUserId);
      expect(active).toBeNull();
    });

    it('should not return completed sessions', async () => {
      const session = await createSession(testUserId);
      await testDb('import_sessions')
        .where({ id: session.id })
        .update({ status: 'completed' });

      const active = await getActiveSession(testUserId);
      expect(active).toBeNull();
    });
  });

  describe('cancelSession', () => {
    it('should cancel an active session', async () => {
      const session = await createSession(testUserId);
      const result = await cancelSession(session.id, testUserId);

      expect(result).toBe(true);

      const cancelled = await getSession(session.id, testUserId);
      expect(cancelled!.status).toBe('cancelled');
    });

    it('should return false for already cancelled session', async () => {
      const session = await createSession(testUserId);
      await cancelSession(session.id, testUserId);

      const result = await cancelSession(session.id, testUserId);
      expect(result).toBe(false);
    });
  });

  describe('uploadCsv', () => {
    const validCsv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food
2024-01-16,15.00,Bus fare,Transport`;

    it('should upload and parse CSV successfully', async () => {
      const result = await uploadCsv(testUserId, 'expenses.csv', validCsv);

      expect(result.session).toBeDefined();
      expect(result.structure).toBeDefined();
      expect(result.structure.headers).toEqual(['date', 'amount', 'description', 'category']);
      expect(result.structure.rowCount).toBe(2);
    });

    it('should detect comma delimiter', async () => {
      const result = await uploadCsv(testUserId, 'test.csv', validCsv);
      expect(result.structure.delimiter).toBe(',');
    });

    it('should detect semicolon delimiter', async () => {
      const semicolonCsv = `date;amount;description;category
2024-01-15;25.50;Lunch;Food`;

      const result = await uploadCsv(testUserId, 'test.csv', semicolonCsv);
      expect(result.structure.delimiter).toBe(';');
    });

    it('should detect tab delimiter', async () => {
      const tabCsv = `date\tamount\tdescription\tcategory
2024-01-15\t25.50\tLunch\tFood`;

      const result = await uploadCsv(testUserId, 'test.csv', tabCsv);
      expect(result.structure.delimiter).toBe('\t');
    });

    it('should suggest column mappings', async () => {
      const result = await uploadCsv(testUserId, 'test.csv', validCsv);

      expect(result.structure.suggestedMapping.date).toBe('date');
      expect(result.structure.suggestedMapping.amount).toBe('amount');
      expect(result.structure.suggestedMapping.description).toBe('description');
      expect(result.structure.suggestedMapping.category).toBe('category');
    });

    it('should return sample rows', async () => {
      const result = await uploadCsv(testUserId, 'test.csv', validCsv);

      expect(result.structure.sampleRows).toHaveLength(2);
      expect(result.structure.sampleRows[0]).toContain('2024-01-15');
    });

    it('should throw error for CSV with only headers', async () => {
      const headerOnlyCsv = 'date,amount,description,category';

      await expect(
        uploadCsv(testUserId, 'test.csv', headerOnlyCsv)
      ).rejects.toThrow('CSV must have at least a header row and one data row');
    });
  });

  describe('saveMapping', () => {
    const validCsv = `date,amount,description,category
2024-01-15,25.50,Lunch at restaurant,Food
2024-01-16,15.00,Bus fare,Transport
2024-01-17,,Missing amount,Food`;

    it('should parse rows with mapping', async () => {
      const upload = await uploadCsv(testUserId, 'test.csv', validCsv);
      const result = await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      expect(result.parsedRows).toHaveLength(3);
      expect(result.validCount).toBe(2);
      expect(result.invalidCount).toBe(1);
    });

    it('should parse dates correctly', async () => {
      const upload = await uploadCsv(testUserId, 'test.csv', validCsv);
      const result = await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      expect(result.parsedRows[0].date).toBe('2024-01-15');
    });

    it('should parse different date formats', async () => {
      const multiDateCsv = `date,amount,description,category
01/15/2024,10,Test 1,Food
15-01-2024,20,Test 2,Food`;

      const upload = await uploadCsv(testUserId, 'test.csv', multiDateCsv);
      const result = await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      expect(result.parsedRows[0].date).toBe('2024-01-15');
      expect(result.parsedRows[1].date).toBe('2024-01-15');
    });

    it('should parse amounts with currency symbols', async () => {
      const currencyCsv = `date,amount,description,category
2024-01-15,$25.50,Test 1,Food
2024-01-16,€30.00,Test 2,Food`;

      const upload = await uploadCsv(testUserId, 'test.csv', currencyCsv);
      const result = await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      expect(result.parsedRows[0].amount).toBe(25.50);
      expect(result.parsedRows[1].amount).toBe(30.00);
    });

    it('should match categories by alias', async () => {
      const upload = await uploadCsv(testUserId, 'test.csv', validCsv);
      const result = await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      expect(result.parsedRows[0].category).toBe('Food');
      expect(result.parsedRows[1].category).toBe('Transport');
    });

    it('should add validation errors for missing required fields', async () => {
      const upload = await uploadCsv(testUserId, 'test.csv', validCsv);
      const result = await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      // Third row has missing amount
      const invalidRow = result.parsedRows[2];
      expect(invalidRow.errors.length).toBeGreaterThan(0);
      expect(invalidRow.errors.some(e => e.field === 'amount')).toBe(true);
    });

    it('should update session status to preview', async () => {
      const upload = await uploadCsv(testUserId, 'test.csv', validCsv);
      await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      const session = await getSession(upload.session.id, testUserId);
      expect(session!.status).toBe('preview');
    });
  });

  describe('updateRow', () => {
    let sessionId: number;

    beforeEach(async () => {
      const csv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food
2024-01-16,,Missing amount,Food`;

      const upload = await uploadCsv(testUserId, 'test.csv', csv);
      await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });
      sessionId = upload.session.id;
    });

    it('should update row amount', async () => {
      const updated = await updateRow(sessionId, testUserId, 1, { amount: 50 });

      expect(updated.amount).toBe(50);
      expect(updated.errors).toHaveLength(0);
    });

    it('should update row description', async () => {
      const updated = await updateRow(sessionId, testUserId, 0, {
        description: 'Updated lunch',
      });

      expect(updated.description).toBe('Updated lunch');
    });

    it('should re-validate after update', async () => {
      // Row 1 has missing amount - fix it
      const updated = await updateRow(sessionId, testUserId, 1, { amount: 30 });

      expect(updated.errors).toHaveLength(0);
    });
  });

  describe('skipRow', () => {
    let sessionId: number;

    beforeEach(async () => {
      const csv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food
2024-01-16,15.00,Dinner,Food`;

      const upload = await uploadCsv(testUserId, 'test.csv', csv);
      await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });
      sessionId = upload.session.id;
    });

    it('should skip a row', async () => {
      const skipped = await skipRow(sessionId, testUserId, 0, true);
      expect(skipped.skipped).toBe(true);
    });

    it('should unskip a row', async () => {
      await skipRow(sessionId, testUserId, 0, true);
      const unskipped = await skipRow(sessionId, testUserId, 0, false);
      expect(unskipped.skipped).toBe(false);
    });

    it('should update session counts', async () => {
      await skipRow(sessionId, testUserId, 0, true);

      const session = await getSession(sessionId, testUserId);
      expect(session!.skippedRowCount).toBe(1);
      expect(session!.validRowCount).toBe(1);
    });
  });

  describe('confirmImport', () => {
    let sessionId: number;

    beforeEach(async () => {
      const csv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food
2024-01-16,15.00,Dinner,Transport`;

      const upload = await uploadCsv(testUserId, 'test.csv', csv);
      await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });
      sessionId = upload.session.id;
    });

    it('should import valid rows as expenses', async () => {
      const result = await confirmImport(sessionId, testUserId);

      expect(result.importedCount).toBe(2);
      expect(result.skippedCount).toBe(0);

      // Verify expenses were created
      const expenses = await testDb('expenses').where({ userId: testUserId });
      expect(expenses).toHaveLength(2);
    });

    it('should not import skipped rows', async () => {
      await skipRow(sessionId, testUserId, 0, true);

      const result = await confirmImport(sessionId, testUserId);

      expect(result.importedCount).toBe(1);
      expect(result.skippedCount).toBe(1);
    });

    it('should update session status to completed', async () => {
      await confirmImport(sessionId, testUserId);

      const session = await getSession(sessionId, testUserId);
      expect(session!.status).toBe('completed');
    });

    it('should create import history record', async () => {
      const result = await confirmImport(sessionId, testUserId);

      expect(result.history).toBeDefined();
      expect(result.history.importedRows).toBe(2);
      expect(result.history.fileName).toBe('test.csv');
    });

    it('should throw error if session not in preview status', async () => {
      const newSession = await createSession(testUserId);

      await expect(
        confirmImport(newSession.id, testUserId)
      ).rejects.toThrow('Session is not in preview status');
    });
  });

  describe('listImportHistory', () => {
    beforeEach(async () => {
      const csv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food`;

      const upload = await uploadCsv(testUserId, 'test.csv', csv);
      await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });
      await confirmImport(upload.session.id, testUserId);
    });

    it('should list import history for user', async () => {
      const history = await listImportHistory(testUserId);

      expect(history).toHaveLength(1);
      expect(history[0].fileName).toBe('test.csv');
    });

    it('should not include history from other users', async () => {
      const [otherUserId] = await testDb('users').insert({
        email: 'other@example.com',
        passwordHash: 'hashedpassword',
      });

      const history = await listImportHistory(otherUserId);
      expect(history).toHaveLength(0);
    });
  });

  describe('getParsedRows', () => {
    it('should return parsed rows from session', async () => {
      const csv = `date,amount,description,category
2024-01-15,25.50,Lunch,Food`;

      const upload = await uploadCsv(testUserId, 'test.csv', csv);
      await saveMapping(upload.session.id, testUserId, {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      });

      const rows = await getParsedRows(upload.session.id, testUserId);

      expect(rows).toHaveLength(1);
      expect(rows[0].description).toBe('Lunch');
    });

    it('should return empty array for session without parsed rows', async () => {
      const session = await createSession(testUserId);
      const rows = await getParsedRows(session.id, testUserId);
      expect(rows).toHaveLength(0);
    });
  });
});
