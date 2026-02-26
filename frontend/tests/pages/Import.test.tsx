import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { Import } from '../../src/pages/Import';
import type { ImportHistory } from '../../src/types';

// Mock hooks
const mockHistory: ImportHistory[] = [
  {
    id: 1,
    userId: 1,
    sessionId: 1,
    fileName: 'expenses-jan.csv',
    totalRows: 10,
    importedRows: 8,
    skippedRows: 2,
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 2,
    userId: 1,
    sessionId: 2,
    fileName: 'expenses-feb.csv',
    totalRows: 5,
    importedRows: 5,
    skippedRows: 0,
    createdAt: '2024-02-15T10:00:00Z',
  },
];

vi.mock('../../src/hooks/useImport', () => ({
  useImportHistory: vi.fn(() => ({
    data: mockHistory,
    isLoading: false,
  })),
}));

// Mock ImportWizard
vi.mock('../../src/components/ImportWizard', () => ({
  ImportWizard: ({ onComplete, onCancel }: any) => (
    <div data-testid="import-wizard">
      <button onClick={onComplete} data-testid="wizard-complete">Complete</button>
      <button onClick={onCancel} data-testid="wizard-cancel">Cancel</button>
    </div>
  ),
}));

// Mock lucide-react
vi.mock('lucide-react', () => ({
  Upload: () => <span data-testid="icon-upload">Upload</span>,
  History: () => <span data-testid="icon-history">History</span>,
  FileSpreadsheet: () => <span data-testid="icon-file">File</span>,
}));

// Mock react-router-dom navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('Import Page', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  const renderImport = () => {
    return render(
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <Import />
        </QueryClientProvider>
      </BrowserRouter>
    );
  };

  describe('Initial View', () => {
    it('should render page title', () => {
      renderImport();
      expect(screen.getByText('Import Expenses')).toBeInTheDocument();
    });

    it('should render import card with description', () => {
      renderImport();

      expect(screen.getByText('Bulk Import from CSV')).toBeInTheDocument();
      expect(screen.getByText(/import multiple expenses at once/i)).toBeInTheDocument();
    });

    it('should render Start Import button', () => {
      renderImport();
      expect(screen.getByText('Start Import')).toBeInTheDocument();
    });

    it('should render feature steps', () => {
      renderImport();

      expect(screen.getByText('Upload CSV')).toBeInTheDocument();
      expect(screen.getByText('Preview & Validate')).toBeInTheDocument();
      // The third step says "Import"
      expect(screen.getAllByText('Import').length).toBeGreaterThanOrEqual(1);
    });

    it('should render import history section', () => {
      renderImport();
      expect(screen.getByText('Import History')).toBeInTheDocument();
    });
  });

  describe('Import History', () => {
    it('should display history table with data', () => {
      renderImport();

      expect(screen.getByText('expenses-jan.csv')).toBeInTheDocument();
      expect(screen.getByText('expenses-feb.csv')).toBeInTheDocument();
    });

    it('should display imported row counts', () => {
      renderImport();

      // First file: 8 / 10
      expect(screen.getByText('8')).toBeInTheDocument();
      expect(screen.getByText('/ 10')).toBeInTheDocument();

      // Second file: 5 / 5
      expect(screen.getByText('5')).toBeInTheDocument();
      expect(screen.getByText('/ 5')).toBeInTheDocument();
    });

    it('should display skipped rows', () => {
      renderImport();

      // Check that skipped values are present in the table
      const cells = screen.getAllByRole('cell');
      const cellTexts = cells.map(c => c.textContent);

      // First file has 2 skipped, second has 0
      expect(cellTexts.some(t => t === '2')).toBe(true);
      expect(cellTexts.some(t => t === '0')).toBe(true);
    });

    it('should show empty state when no history', async () => {
      const { useImportHistory } = await import('../../src/hooks/useImport');
      vi.mocked(useImportHistory).mockReturnValueOnce({
        data: [],
        isLoading: false,
      } as any);

      renderImport();

      expect(screen.getByText('No import history yet')).toBeInTheDocument();
    });

    it('should show loading state for history', async () => {
      const { useImportHistory } = await import('../../src/hooks/useImport');
      vi.mocked(useImportHistory).mockReturnValueOnce({
        data: undefined,
        isLoading: true,
      } as any);

      renderImport();

      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });
  });

  describe('Import Wizard', () => {
    it('should show wizard when Start Import is clicked', () => {
      renderImport();

      fireEvent.click(screen.getByText('Start Import'));

      expect(screen.getByTestId('import-wizard')).toBeInTheDocument();
    });

    it('should hide initial view when wizard is shown', () => {
      renderImport();

      fireEvent.click(screen.getByText('Start Import'));

      expect(screen.queryByText('Bulk Import from CSV')).not.toBeInTheDocument();
    });

    it('should navigate to expenses when wizard completes', () => {
      renderImport();

      fireEvent.click(screen.getByText('Start Import'));
      fireEvent.click(screen.getByTestId('wizard-complete'));

      expect(mockNavigate).toHaveBeenCalledWith('/expenses');
    });

    it('should hide wizard when cancelled', () => {
      renderImport();

      fireEvent.click(screen.getByText('Start Import'));
      expect(screen.getByTestId('import-wizard')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('wizard-cancel'));
      expect(screen.queryByTestId('import-wizard')).not.toBeInTheDocument();
    });

    it('should show initial view again after wizard is cancelled', () => {
      renderImport();

      fireEvent.click(screen.getByText('Start Import'));
      fireEvent.click(screen.getByTestId('wizard-cancel'));

      expect(screen.getByText('Bulk Import from CSV')).toBeInTheDocument();
    });
  });
});
