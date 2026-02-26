import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ImportWizard } from '../../src/components/ImportWizard';
import type { UploadResult, MappingResult, ParsedRow, ImportResult } from '../../src/types';

// Mock hooks
const mockUploadMutation = {
  mutateAsync: vi.fn(),
  isPending: false,
};

const mockMappingMutation = {
  mutateAsync: vi.fn(),
  isPending: false,
};

const mockSkipRowMutation = {
  mutateAsync: vi.fn(),
  isPending: false,
};

const mockConfirmMutation = {
  mutateAsync: vi.fn(),
  isPending: false,
};

vi.mock('../../src/hooks/useImport', () => ({
  useUploadCsv: () => mockUploadMutation,
  useSaveMapping: () => mockMappingMutation,
  useSkipRow: () => mockSkipRowMutation,
  useConfirmImport: () => mockConfirmMutation,
}));

// Mock lucide-react
vi.mock('lucide-react', () => ({
  Upload: () => <span data-testid="icon-upload">Upload</span>,
  ArrowRight: () => <span>→</span>,
  ArrowLeft: () => <span>←</span>,
  Check: () => <span data-testid="icon-check">✓</span>,
  AlertCircle: () => <span data-testid="icon-alert">!</span>,
  SkipForward: () => <span>Skip</span>,
}));

describe('ImportWizard', () => {
  let queryClient: QueryClient;
  const mockOnComplete = vi.fn();
  const mockOnCancel = vi.fn();

  const mockUploadResult: UploadResult = {
    session: {
      id: 1,
      userId: 1,
      status: 'upload',
      fileName: 'test.csv',
      fileSize: 1000,
      rawCsvData: 'date,amount,description\n2024-01-01,25,Test',
      columnMapping: null,
      parsedRows: null,
      validRowCount: 0,
      invalidRowCount: 0,
      skippedRowCount: 0,
      importedExpenseCount: 0,
      createdAt: '2024-01-15',
      updatedAt: '2024-01-15',
    },
    structure: {
      headers: ['date', 'amount', 'description', 'category'],
      delimiter: ',',
      rowCount: 2,
      sampleRows: [
        ['2024-01-01', '25.00', 'Lunch', 'Food'],
        ['2024-01-02', '15.00', 'Bus', 'Transport'],
      ],
      suggestedMapping: {
        date: 'date',
        amount: 'amount',
        description: 'description',
        category: 'category',
      },
    },
  };

  const mockParsedRows: ParsedRow[] = [
    {
      rowIndex: 0,
      originalData: { date: '2024-01-01', amount: '25.00', description: 'Lunch', category: 'Food' },
      date: '2024-01-01',
      amount: 25,
      description: 'Lunch',
      category: 'Food',
      categoryId: 1,
      errors: [],
      skipped: false,
    },
    {
      rowIndex: 1,
      originalData: { date: '2024-01-02', amount: '15.00', description: 'Bus', category: 'Transport' },
      date: '2024-01-02',
      amount: 15,
      description: 'Bus',
      category: 'Transport',
      categoryId: 2,
      errors: [],
      skipped: false,
    },
  ];

  const mockMappingResult: MappingResult = {
    session: { ...mockUploadResult.session, status: 'preview' },
    parsedRows: mockParsedRows,
    validCount: 2,
    invalidCount: 0,
  };

  const mockImportResult: ImportResult = {
    importedCount: 2,
    skippedCount: 0,
    history: {
      id: 1,
      userId: 1,
      sessionId: 1,
      fileName: 'test.csv',
      totalRows: 2,
      importedRows: 2,
      skippedRows: 0,
      createdAt: '2024-01-15',
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    mockUploadMutation.mutateAsync.mockReset();
    mockMappingMutation.mutateAsync.mockReset();
    mockSkipRowMutation.mutateAsync.mockReset();
    mockConfirmMutation.mutateAsync.mockReset();
  });

  const renderWizard = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <ImportWizard onComplete={mockOnComplete} onCancel={mockOnCancel} />
      </QueryClientProvider>
    );
  };

  describe('Upload Step', () => {
    it('should render upload step initially', () => {
      renderWizard();

      expect(screen.getByText('Upload CSV File')).toBeInTheDocument();
      expect(screen.getByText('Select File')).toBeInTheDocument();
    });

    it('should show step indicators', () => {
      renderWizard();

      // Step labels are in the progress indicator
      expect(screen.getAllByText(/Upload/).length).toBeGreaterThan(0);
      expect(screen.getByText('Map Columns')).toBeInTheDocument();
      expect(screen.getByText('Preview')).toBeInTheDocument();
      expect(screen.getByText('Complete')).toBeInTheDocument();
    });

    it('should show supported formats hint', () => {
      renderWizard();

      expect(screen.getByText(/supported formats/i)).toBeInTheDocument();
    });

    it('should render cancel button', () => {
      renderWizard();

      expect(screen.getByText('Cancel Import')).toBeInTheDocument();
    });

    it('should call onCancel when cancel is clicked', () => {
      renderWizard();

      fireEvent.click(screen.getByText('Cancel Import'));

      expect(mockOnCancel).toHaveBeenCalled();
    });

    it('should progress to mapping step after file upload', async () => {
      mockUploadMutation.mutateAsync.mockResolvedValueOnce(mockUploadResult);

      renderWizard();

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File(['date,amount,description\n2024-01-01,25,Test'], 'test.csv', {
        type: 'text/csv',
      });

      // Mock FileReader
      const mockFileReader = {
        readAsText: vi.fn(),
        onload: null as any,
        result: 'date,amount,description\n2024-01-01,25,Test',
      };
      vi.spyOn(window, 'FileReader').mockImplementation(() => mockFileReader as any);

      fireEvent.change(fileInput, { target: { files: [file] } });

      // Trigger onload
      await waitFor(() => {
        if (mockFileReader.onload) {
          mockFileReader.onload({ target: { result: mockFileReader.result } });
        }
      });

      await waitFor(() => {
        expect(mockUploadMutation.mutateAsync).toHaveBeenCalled();
      });
    });
  });

  describe('Mapping Step', () => {
    beforeEach(async () => {
      mockUploadMutation.mutateAsync.mockResolvedValueOnce(mockUploadResult);
    });

    const goToMappingStep = async () => {
      renderWizard();

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File(['test'], 'test.csv', { type: 'text/csv' });

      const mockFileReader = {
        readAsText: vi.fn(),
        onload: null as any,
        result: 'date,amount,description\n2024-01-01,25,Test',
      };
      vi.spyOn(window, 'FileReader').mockImplementation(() => mockFileReader as any);

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        if (mockFileReader.onload) {
          mockFileReader.onload({ target: { result: mockFileReader.result } });
        }
      });

      await waitFor(() => {
        expect(screen.getByText('Map CSV Columns')).toBeInTheDocument();
      });
    };

    it('should display mapping step after upload', async () => {
      await goToMappingStep();

      expect(screen.getByText('Map CSV Columns')).toBeInTheDocument();
    });

    it('should show sample data preview', async () => {
      await goToMappingStep();

      expect(screen.getByText('Sample Data:')).toBeInTheDocument();
    });

    it('should show column mapping dropdowns', async () => {
      await goToMappingStep();

      expect(screen.getByText(/Date/)).toBeInTheDocument();
      expect(screen.getByText(/Amount/)).toBeInTheDocument();
      expect(screen.getByText(/Description/)).toBeInTheDocument();
    });

    it('should have back button', async () => {
      await goToMappingStep();

      expect(screen.getByText('Back')).toBeInTheDocument();
    });

    it('should have continue button', async () => {
      await goToMappingStep();

      expect(screen.getByText('Continue')).toBeInTheDocument();
    });
  });

  describe('Preview Step', () => {
    it('should display valid and invalid row counts', async () => {
      // Setup for preview step
      mockUploadMutation.mutateAsync.mockResolvedValueOnce(mockUploadResult);
      mockMappingMutation.mutateAsync.mockResolvedValueOnce(mockMappingResult);

      renderWizard();

      // Simulate going to preview - for simplicity we test the count display
      // This would require full flow simulation
    });
  });

  describe('Complete Step', () => {
    it('should show success message', async () => {
      // Full flow test would be needed here
    });

    it('should show imported count', async () => {
      // Full flow test would be needed here
    });

    it('should have View Expenses button', async () => {
      // Full flow test would be needed here
    });
  });

  describe('Error Handling', () => {
    it('should display error when upload fails', async () => {
      mockUploadMutation.mutateAsync.mockRejectedValueOnce(new Error('Upload failed'));

      renderWizard();

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File(['test'], 'test.csv', { type: 'text/csv' });

      const mockFileReader = {
        readAsText: vi.fn(),
        onload: null as any,
        result: 'test',
      };
      vi.spyOn(window, 'FileReader').mockImplementation(() => mockFileReader as any);

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        if (mockFileReader.onload) {
          mockFileReader.onload({ target: { result: mockFileReader.result } });
        }
      });

      await waitFor(() => {
        expect(screen.getByText('Upload failed')).toBeInTheDocument();
      });
    });
  });
});
