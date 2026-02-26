import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '../../src/hooks/useAuth';
import * as authApi from '../../src/api/auth';

// Mock the auth API
vi.mock('../../src/api/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}));

describe('useAuth Hook', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('Initial State', () => {
    it('should eventually resolve loading state', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      // Wait for loading to complete
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should be unauthenticated when no token in localStorage', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
    });

    it('should restore auth state from localStorage', async () => {
      const user = { id: 1, email: 'test@example.com' };
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', JSON.stringify(user));

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toEqual(user);
    });

    it('should handle invalid JSON in localStorage', async () => {
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', 'invalid-json');

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
    });
  });

  describe('Login', () => {
    it('should call login API with credentials', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'new-token',
      };
      vi.mocked(authApi.login).mockResolvedValueOnce(mockResponse);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.login({ email: 'test@example.com', password: 'password' });
      });

      await waitFor(() => {
        expect(authApi.login).toHaveBeenCalledWith('test@example.com', 'password');
      });
    });

    it('should update auth state on successful login', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'new-token',
      };
      vi.mocked(authApi.login).mockResolvedValueOnce(mockResponse);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.login({ email: 'test@example.com', password: 'password' });
      });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.user).toEqual(mockResponse.user);
      });
    });

    it('should store user in localStorage on successful login', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'new-token',
      };
      vi.mocked(authApi.login).mockResolvedValueOnce(mockResponse);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.login({ email: 'test@example.com', password: 'password' });
      });

      await waitFor(() => {
        expect(localStorage.getItem('user')).toBe(JSON.stringify(mockResponse.user));
      });
    });

    it('should set loginError on failed login', async () => {
      const error = new Error('Invalid credentials');
      vi.mocked(authApi.login).mockRejectedValueOnce(error);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.login({ email: 'test@example.com', password: 'wrong' });
      });

      await waitFor(() => {
        expect(result.current.loginError).toBeTruthy();
      });
    });

    it('should complete login and update pending state', async () => {
      const mockResponse = {
        user: { id: 1, email: 'test@example.com' },
        token: 'token',
      };
      vi.mocked(authApi.login).mockResolvedValueOnce(mockResponse);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.login({ email: 'test@example.com', password: 'password' });
      });

      // Wait for login to complete
      await waitFor(() => {
        expect(result.current.isLoginPending).toBe(false);
        expect(result.current.isAuthenticated).toBe(true);
      });
    });
  });

  describe('Register', () => {
    it('should call register API with credentials', async () => {
      const mockResponse = {
        user: { id: 1, email: 'new@example.com' },
        token: 'new-token',
      };
      vi.mocked(authApi.register).mockResolvedValueOnce(mockResponse);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.register({ email: 'new@example.com', password: 'password' });
      });

      await waitFor(() => {
        expect(authApi.register).toHaveBeenCalledWith('new@example.com', 'password');
      });
    });

    it('should update auth state on successful register', async () => {
      const mockResponse = {
        user: { id: 1, email: 'new@example.com' },
        token: 'new-token',
      };
      vi.mocked(authApi.register).mockResolvedValueOnce(mockResponse);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.register({ email: 'new@example.com', password: 'password' });
      });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.user).toEqual(mockResponse.user);
      });
    });

    it('should set registerError on failed register', async () => {
      const error = new Error('Email already exists');
      vi.mocked(authApi.register).mockRejectedValueOnce(error);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      act(() => {
        result.current.register({ email: 'existing@example.com', password: 'password' });
      });

      await waitFor(() => {
        expect(result.current.registerError).toBeTruthy();
      });
    });
  });

  describe('Logout', () => {
    it('should call logout API', async () => {
      const user = { id: 1, email: 'test@example.com' };
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', JSON.stringify(user));

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
      });

      act(() => {
        result.current.logout();
      });

      expect(authApi.logout).toHaveBeenCalled();
    });

    it('should clear auth state on logout', async () => {
      const user = { id: 1, email: 'test@example.com' };
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', JSON.stringify(user));

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
      });

      act(() => {
        result.current.logout();
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
    });

    it('should remove user from localStorage on logout', async () => {
      const user = { id: 1, email: 'test@example.com' };
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', JSON.stringify(user));

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
      });

      act(() => {
        result.current.logout();
      });

      expect(localStorage.getItem('user')).toBeNull();
    });
  });
});
