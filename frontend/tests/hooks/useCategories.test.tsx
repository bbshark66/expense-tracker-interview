import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCategories } from '../../src/hooks/useCategories';
import * as categoriesApi from '../../src/api/categories';
import type { Category } from '../../src/types';

// Mock the categories API
vi.mock('../../src/api/categories', () => ({
  getCategories: vi.fn(),
}));

const mockCategories: Category[] = [
  { id: 1, name: 'Food', icon: 'utensils' },
  { id: 2, name: 'Transport', icon: 'car' },
  { id: 3, name: 'Entertainment', icon: 'film' },
  { id: 4, name: 'Bills', icon: 'file-text' },
  { id: 5, name: 'Shopping', icon: 'shopping-bag' },
  { id: 6, name: 'Other', icon: 'more-horizontal' },
];

describe('useCategories Hook', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  it('should fetch categories', async () => {
    vi.mocked(categoriesApi.getCategories).mockResolvedValueOnce(mockCategories);

    const { result } = renderHook(() => useCategories(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.data).toEqual(mockCategories);
    expect(categoriesApi.getCategories).toHaveBeenCalled();
  });

  it('should return loading state initially', () => {
    vi.mocked(categoriesApi.getCategories).mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useCategories(), { wrapper });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
  });

  it('should handle error state', async () => {
    const error = new Error('Failed to fetch categories');
    vi.mocked(categoriesApi.getCategories).mockRejectedValueOnce(error);

    const { result } = renderHook(() => useCategories(), { wrapper });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeTruthy();
  });

  it('should cache categories with infinite staleTime', async () => {
    vi.mocked(categoriesApi.getCategories).mockResolvedValue(mockCategories);

    // First call
    const { result: result1 } = renderHook(() => useCategories(), { wrapper });

    await waitFor(() => {
      expect(result1.current.isLoading).toBe(false);
    });

    // Second call should use cached data
    const { result: result2 } = renderHook(() => useCategories(), { wrapper });

    // Should not refetch - staleTime is Infinity
    expect(categoriesApi.getCategories).toHaveBeenCalledTimes(1);
    expect(result2.current.data).toEqual(mockCategories);
  });

  it('should return all category fields', async () => {
    vi.mocked(categoriesApi.getCategories).mockResolvedValueOnce(mockCategories);

    const { result } = renderHook(() => useCategories(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const categories = result.current.data!;
    expect(categories).toHaveLength(6);

    // Check first category structure
    expect(categories[0]).toHaveProperty('id');
    expect(categories[0]).toHaveProperty('name');
    expect(categories[0]).toHaveProperty('icon');
  });
});
