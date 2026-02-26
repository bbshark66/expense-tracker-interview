import { vi } from 'vitest';

// Use vi.hoisted to create the test database BEFORE other imports
// We use require() inside hoisted since ESM imports happen after hoisting
const createTestDb = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Knex = require('knex');
  const db = Knex.default({
    client: 'better-sqlite3',
    connection: {
      filename: ':memory:',
    },
    useNullAsDefault: true,
  });
  return db;
});

// Mock the database module to use our test database
vi.mock('../../src/db/knex.js', () => {
  return {
    default: createTestDb,
  };
});

// Now import other dependencies AFTER mocking
import express from 'express';
import cors from 'cors';
import type { Knex } from 'knex';

import authRoutes from '../../src/routes/auth.js';
import expenseRoutes from '../../src/routes/expenses.js';
import categoryRoutes from '../../src/routes/categories.js';
import importRoutes from '../../src/routes/import.js';

// Export testDb for use in tests
export const testDb = createTestDb as Knex;

// Create test Express app
export function createTestApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/import', importRoutes);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

// Setup database schema
export async function setupTestDatabase() {
  // Check if tables already exist
  const hasUsers = await testDb.schema.hasTable('users');
  if (hasUsers) return;

  // Create users table
  await testDb.schema.createTable('users', (table) => {
    table.increments('id').primary();
    table.string('email').unique().notNullable();
    table.string('passwordHash').notNullable();
    table.timestamp('createdAt').defaultTo(testDb.fn.now());
  });

  // Create categories table
  await testDb.schema.createTable('categories', (table) => {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.string('icon').notNullable();
  });

  // Create expenses table
  await testDb.schema.createTable('expenses', (table) => {
    table.increments('id').primary();
    table.integer('userId').references('id').inTable('users').notNullable();
    table.integer('categoryId').references('id').inTable('categories').notNullable();
    table.decimal('amount', 10, 2).notNullable();
    table.string('description').notNullable();
    table.date('date').notNullable();
    table.timestamp('createdAt').defaultTo(testDb.fn.now());
  });

  // Create import_sessions table
  await testDb.schema.createTable('import_sessions', (table) => {
    table.increments('id').primary();
    table.integer('userId').references('id').inTable('users').notNullable();
    table.string('status').defaultTo('upload');
    table.string('fileName');
    table.integer('fileSize');
    table.text('rawCsvData');
    table.text('columnMapping');
    table.text('parsedRows');
    table.integer('validRowCount').defaultTo(0);
    table.integer('invalidRowCount').defaultTo(0);
    table.integer('skippedRowCount').defaultTo(0);
    table.integer('importedExpenseCount').defaultTo(0);
    table.timestamp('createdAt').defaultTo(testDb.fn.now());
    table.timestamp('updatedAt').defaultTo(testDb.fn.now());
  });

  // Create import_history table
  await testDb.schema.createTable('import_history', (table) => {
    table.increments('id').primary();
    table.integer('userId').references('id').inTable('users').notNullable();
    table.integer('sessionId');
    table.string('fileName').notNullable();
    table.integer('totalRows').notNullable();
    table.integer('importedRows').notNullable();
    table.integer('skippedRows').notNullable();
    table.timestamp('createdAt').defaultTo(testDb.fn.now());
  });

  // Seed categories
  await testDb('categories').insert([
    { id: 1, name: 'Food', icon: 'utensils' },
    { id: 2, name: 'Transport', icon: 'car' },
    { id: 3, name: 'Entertainment', icon: 'film' },
    { id: 4, name: 'Bills', icon: 'file-text' },
    { id: 5, name: 'Shopping', icon: 'shopping-bag' },
    { id: 6, name: 'Other', icon: 'circle' },
  ]);
}

// Clear all tables between tests
export async function clearTestDatabase() {
  await testDb('import_history').delete();
  await testDb('import_sessions').delete();
  await testDb('expenses').delete();
  await testDb('users').delete();
}
