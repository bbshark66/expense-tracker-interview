import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { login, register, logout, isAuthenticated } from '../../src/api/auth';
import * as client from '../../src/api/client';

// Mock the client
vi.mock('../../src/api/client', () => ({
  apiRequest: vi.fn(),
}));

describe('Auth API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('login', () => {
    it('should call API with credentials', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'test-token',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockResponse);

      await login('test@example.com', 'password');

      expect(client.apiRequest).toHaveBeenCalledWith('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'test@example.com', password: 'password' }),
      });
    });

    it('should store token in localStorage', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'test-token',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockResponse);

      await login('test@example.com', 'password');

      expect(localStorage.getItem('token')).toBe('test-token');
    });

    it('should return auth response', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'test-token',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockResponse);

      const result = await login('test@example.com', 'password');

      expect(result).toEqual(mockResponse);
    });
  });

  describe('register', () => {
    it('should call API with credentials', async () => {
      const mockResponse = {
        user: { id: 1, email: 'new@example.com' },
        token: 'new-token',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockResponse);

      await register('new@example.com', 'password');

      expect(client.apiRequest).toHaveBeenCalledWith('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: 'new@example.com', password: 'password' }),
      });
    });

    it('should store token in localStorage', async () => {
      const mockResponse = {
        user: { id: 1, email: 'new@example.com' },
        token: 'new-token',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockResponse);

      await register('new@example.com', 'password');

      expect(localStorage.getItem('token')).toBe('new-token');
    });

    it('should return auth response', async () => {
      const mockResponse = {
        user: { id: 1, email: 'new@example.com' },
        token: 'new-token',
      };
      vi.mocked(client.apiRequest).mockResolvedValueOnce(mockResponse);

      const result = await register('new@example.com', 'password');

      expect(result).toEqual(mockResponse);
    });
  });

  describe('logout', () => {
    it('should remove token from localStorage', () => {
      localStorage.setItem('token', 'test-token');

      logout();

      expect(localStorage.getItem('token')).toBeNull();
    });
  });

  describe('isAuthenticated', () => {
    it('should return true when token exists', () => {
      localStorage.setItem('token', 'test-token');

      expect(isAuthenticated()).toBe(true);
    });

    it('should return false when no token', () => {
      expect(isAuthenticated()).toBe(false);
    });

    it('should return false when token is empty string', () => {
      localStorage.setItem('token', '');

      expect(isAuthenticated()).toBe(false);
    });
  });
});
