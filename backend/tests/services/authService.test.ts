import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { testDb, setupTestDatabase, clearTestDatabase, destroyTestDatabase } from '../setup';

// Mock the db module to use test database
vi.mock('../../src/db/knex.js', () => ({
  default: testDb,
}));

// Import after mocking
import { register, login } from '../../src/services/authService';

describe('AuthService', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await destroyTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const result = await register({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('test@example.com');
      expect(result.user.id).toBeDefined();
      expect(result.token).toBeDefined();

      // Verify token is valid JWT
      const decoded = jwt.decode(result.token) as { userId: number; email: string };
      expect(decoded.email).toBe('test@example.com');
    });

    it('should hash the password correctly', async () => {
      await register({
        email: 'test@example.com',
        password: 'password123',
      });

      const user = await testDb('users').where({ email: 'test@example.com' }).first();
      expect(user.passwordHash).not.toBe('password123');

      const isValid = await bcrypt.compare('password123', user.passwordHash);
      expect(isValid).toBe(true);
    });

    it('should throw error when email already exists', async () => {
      await register({
        email: 'test@example.com',
        password: 'password123',
      });

      await expect(
        register({
          email: 'test@example.com',
          password: 'differentpassword',
        })
      ).rejects.toThrow('Email already registered');
    });

    it('should handle different email formats', async () => {
      const result = await register({
        email: 'USER@EXAMPLE.COM',
        password: 'password123',
      });

      expect(result.user.email).toBe('USER@EXAMPLE.COM');
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      // Create a test user
      const passwordHash = await bcrypt.hash('password123', 10);
      await testDb('users').insert({
        email: 'existing@example.com',
        passwordHash,
      });
    });

    it('should login successfully with correct credentials', async () => {
      const result = await login({
        email: 'existing@example.com',
        password: 'password123',
      });

      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('existing@example.com');
      expect(result.token).toBeDefined();
    });

    it('should throw error for non-existent email', async () => {
      await expect(
        login({
          email: 'nonexistent@example.com',
          password: 'password123',
        })
      ).rejects.toThrow('Invalid email or password');
    });

    it('should throw error for incorrect password', async () => {
      await expect(
        login({
          email: 'existing@example.com',
          password: 'wrongpassword',
        })
      ).rejects.toThrow('Invalid email or password');
    });

    it('should return a valid JWT token', async () => {
      const result = await login({
        email: 'existing@example.com',
        password: 'password123',
      });

      const decoded = jwt.decode(result.token) as { userId: number; email: string; exp: number };
      expect(decoded.userId).toBe(result.user.id);
      expect(decoded.email).toBe('existing@example.com');
      expect(decoded.exp).toBeDefined();
    });
  });
});
