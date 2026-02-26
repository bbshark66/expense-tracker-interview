import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useActiveSession,
  useImportHistory,
  useCreateSession,
  useCancelSession,
  useUploadCsv,
  useSaveMapping,
  useSkipRow,
  useConfirmImport,
} from '../../src/hooks/useImport';
import * as importApi from '../../src/api/import';
import type { ImportSession, ImportHistory, UploadResult, MappingResult, ImportResult } from '../../src/types';

// Mock the import API
vi.mock('../../src/api/import', () => ({
  getActiveSession: vi.fn(),
  getImportHistory: vi.fn(),
  createSession: vi.fn(),
  cancelSession: vi.fn(),
  uploadCsv: vi.fn(),
  saveMapping: vi.fn(),
  updateRow: vi.fn(),
  skipRow: vi.fn(),
  confirmImport: vi.fn(),
}));

const mockSession: ImportSession = {
  id: 1,
  userId: 1,
  status: 'upload',
  fileName: 'test.csv',
  fileSize: 1000,
  rawCsvData: null,
  columnMapping: null,
  parsedRows: null,
  validRowCount: 0,
  invalidRowCount: 0,
  skippedRowCount: 0,
  importedExpenseCount: 0,
  createdAt: '2024-01-15',
  updatedAt: '2024-01-15',
};

const mockHistory: ImportHistory[] = [
  {
    id: 1,
    userId: 1,
    sessionId: 1,
    fileName: 'test.csv',
    totalRows: 10,
    importedRows: 8,
    skippedRows: 2,
    createdAt: '2024-01-15',
  },
];

describe('useImport Hooks', () => {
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
    vi.clearAllMocks();
  });

  describe('useActiveSession', () => {
    it('should fetch active session', async () => {
      vi.mocked(importApi.getActiveSession).mockResolvedValueOnce(mockSession);

      const { result } = renderHook(() => useActiveSession(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.data).toEqual(mockSession);
    });

    it('should not retry on failure', async () => {
      vi.mocked(importApi.getActiveSession).mockRejectedValue(new Error('No session'));

      const { result } = renderHook(() => useActiveSession(), { wrapper });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      // Should only be called once (no retry)
      expect(importApi.getActiveSession).toHaveBeenCalledTimes(1);
    });
  });

  describe('useImportHistory', () => {
    it('should fetch import history', async () => {
      vi.mocked(importApi.getImportHistory).mockResolvedValueOnce(mockHistory);

      const { result } = renderHook(() => useImportHistory(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.data).toEqual(mockHistory);
    });
  });

  describe('useCreateSession', () => {
    it('should create new session', async () => {
      vi.mocked(importApi.createSession).mockResolvedValueOnce(mockSession);

      const { result } = renderHook(() => useCreateSession(), { wrapper });

      await act(async () => {
        result.current.mutate();
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.createSession).toHaveBeenCalled();
    });

    it('should invalidate session query on success', async () => {
      vi.mocked(importApi.createSession).mockResolvedValueOnce(mockSession);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useCreateSession(), { wrapper });

      await act(async () => {
        result.current.mutate();
      });

      await waitFor(() => {
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['import-session'] });
      });
    });
  });

  describe('useCancelSession', () => {
    it('should cancel session', async () => {
      vi.mocked(importApi.cancelSession).mockResolvedValueOnce(undefined);

      const { result } = renderHook(() => useCancelSession(), { wrapper });

      await act(async () => {
        result.current.mutate(1);
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.cancelSession).toHaveBeenCalledWith(1);
    });
  });

  describe('useUploadCsv', () => {
    it('should upload CSV', async () => {
      const uploadResult: UploadResult = {
        session: mockSession,
        structure: {
          headers: ['date', 'amount', 'description'],
          delimiter: ',',
          rowCount: 5,
          sampleRows: [],
          suggestedMapping: {},
        },
      };
      vi.mocked(importApi.uploadCsv).mockResolvedValueOnce(uploadResult);

      const { result } = renderHook(() => useUploadCsv(), { wrapper });

      await act(async () => {
        result.current.mutate({
          fileName: 'test.csv',
          csvContent: 'date,amount,description\n2024-01-01,10,Test',
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.uploadCsv).toHaveBeenCalledWith(
        'test.csv',
        'date,amount,description\n2024-01-01,10,Test'
      );
    });
  });

  describe('useSaveMapping', () => {
    it('should save column mapping', async () => {
      const mappingResult: MappingResult = {
        session: { ...mockSession, status: 'preview' },
        parsedRows: [],
        validCount: 5,
        invalidCount: 0,
      };
      vi.mocked(importApi.saveMapping).mockResolvedValueOnce(mappingResult);

      const { result } = renderHook(() => useSaveMapping(), { wrapper });

      const mapping = {
        date: 'date',
        amount: 'amount',
        description: 'description',
      };

      await act(async () => {
        result.current.mutate({
          sessionId: 1,
          columnMapping: mapping,
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.saveMapping).toHaveBeenCalledWith(1, mapping);
    });
  });

  describe('useSkipRow', () => {
    it('should skip row', async () => {
      const skippedRow = { rowIndex: 0, skipped: true };
      vi.mocked(importApi.skipRow).mockResolvedValueOnce(skippedRow as any);

      const { result } = renderHook(() => useSkipRow(), { wrapper });

      await act(async () => {
        result.current.mutate({
          sessionId: 1,
          rowIndex: 0,
          skip: true,
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.skipRow).toHaveBeenCalledWith(1, 0, true);
    });

    it('should unskip row', async () => {
      const unskippedRow = { rowIndex: 0, skipped: false };
      vi.mocked(importApi.skipRow).mockResolvedValueOnce(unskippedRow as any);

      const { result } = renderHook(() => useSkipRow(), { wrapper });

      await act(async () => {
        result.current.mutate({
          sessionId: 1,
          rowIndex: 0,
          skip: false,
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.skipRow).toHaveBeenCalledWith(1, 0, false);
    });
  });

  describe('useConfirmImport', () => {
    it('should confirm import', async () => {
      const importResult: ImportResult = {
        importedCount: 5,
        skippedCount: 0,
        history: mockHistory[0],
      };
      vi.mocked(importApi.confirmImport).mockResolvedValueOnce(importResult);

      const { result } = renderHook(() => useConfirmImport(), { wrapper });

      await act(async () => {
        result.current.mutate(1);
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(importApi.confirmImport).toHaveBeenCalledWith(1);
    });

    it('should invalidate all related queries on success', async () => {
      const importResult: ImportResult = {
        importedCount: 5,
        skippedCount: 0,
        history: mockHistory[0],
      };
      vi.mocked(importApi.confirmImport).mockResolvedValueOnce(importResult);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useConfirmImport(), { wrapper });

      await act(async () => {
        result.current.mutate(1);
      });

      await waitFor(() => {
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['import-session'] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['import-history'] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['expenses'] });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['monthly-total'] });
      });
    });
  });
});
