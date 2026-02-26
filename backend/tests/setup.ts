import Knex from 'knex';
import { beforeAll, afterAll, beforeEach } from 'vitest';

// Create in-memory database for testing
export const testDb = Knex({
  client: 'better-sqlite3',
  connection: {
    filename: ':memory:',
  },
  useNullAsDefault: true,
});

// Setup database schema
export async function setupTestDatabase() {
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

// Destroy database connection
export async function destroyTestDatabase() {
  await testDb.destroy();
}
