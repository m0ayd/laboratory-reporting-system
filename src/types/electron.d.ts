import type { 
  TestTemplate, 
  Report, 
  Settings, 
  ReportFilter, 
  BackupValidationResult,
  PaginatedReportQuery,
  PaginatedReportResult,
  ReportSummary,
  PerformanceMetrics,
  MigrationResult
} from './index';
import type { DateFilter, TestPrice, Transaction, FinancialSummary, PaymentData, AccountBalance, Expense, Purchase, FixedExpense, FixedExpensePayment, PayrollEmployee, PayrollPayment, UnifiedTransaction, ProfitCalculation, ProfitSettings } from './finance';

// Performance Configuration
export interface PerformanceConfig {
  pageSize: number;
  debounceMs: number;
  queryTimeoutMs: number;
  enablePerformanceLogging: boolean;
}

// Performance Benchmarks
export interface BenchmarkResult {
  operationName: string;
  recordCount: number;
  executionTimeMs: number;
  memoryUsageMB: number;
  throughputRecordsPerSecond: number;
  success: boolean;
  error?: string;
}

// Update types
export type UpdateStatus = 
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  availableVersion?: string;
  releaseNotes?: string;
  releaseDate?: string;
  downloadProgress?: number;
  error?: string;
}

export interface UpdateCheckResult {
  updateAvailable: boolean;
  currentVersion: string;
  latestVersion?: string;
  releaseNotes?: string;
  releaseDate?: string;
  error?: string;
}

export interface UpdateDownloadResult {
  success: boolean;
  error?: string;
}

export interface DatabaseAPI {
  // Template operations
  getTemplates: () => Promise<TestTemplate[]>;
  getTemplateById: (id: string) => Promise<TestTemplate | null>;
  saveTemplate: (template: TestTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  forceReloadTemplates: () => Promise<{ success: boolean; count: number; message: string }>;

  // Report operations
  getReports: (filter?: ReportFilter) => Promise<Report[]>;
  getReportById: (id: string) => Promise<Report | null>;
  saveReport: (report: Report) => Promise<string>;
  updateReport: (report: Report) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;

  // Enhanced Report operations (Performance Optimized)
  getReportsPaginated: (query: PaginatedReportQuery) => Promise<PaginatedReportResult>;
  getReportSummaryById: (id: string) => Promise<ReportSummary | null>;
  getFullReportById: (id: string) => Promise<Report | null>;
  searchReportsByPatientName: (name: string, limit: number, offset: number) => Promise<PaginatedReportResult>;
  getPerformanceMetrics: () => Promise<PerformanceMetrics>;
  rebuildPatientNameIndex: () => Promise<MigrationResult>;
  performStartupMigration: () => Promise<MigrationResult>;

  // Performance Configuration
  getPerformanceConfig: () => Promise<PerformanceConfig>;
  updatePerformanceConfig: (config: Partial<PerformanceConfig>) => Promise<void>;
  resetPerformanceConfig: () => Promise<void>;
  runPerformanceBenchmarks: () => Promise<BenchmarkResult[]>;

  // Settings operations
  getSettings: () => Promise<Settings>;
  updateSettings: (settings: Partial<Settings>) => Promise<void>;

  // Lab code operations
  getNextLabCode: () => Promise<number>;
  incrementLabCode: () => Promise<number>;
  isLabCodeTaken: (labCode: number, excludeReportId?: string) => Promise<boolean>;

  // Backup/restore operations
  getAllData: () => Promise<{ templates: TestTemplate[]; reports: Report[]; settings: Settings }>;
  restoreAllData: (data: { templates: TestTemplate[]; reports: Report[]; settings: Settings }) => Promise<void>;
}

export interface FileAPI {
  selectLogo: () => Promise<string | null>;
  deleteLogo: (logoPath: string) => Promise<boolean>;
  readLogoBase64: (logoPath: string) => Promise<string | null>;
  getLogoPath: () => Promise<string | null>;
}

export interface BackupAPI {
  export: () => Promise<{ success: boolean; filePath?: string; error?: string }>;
  exportToPath: (path: string) => Promise<{ success: boolean; filePath?: string; error?: string }>;
  import: () => Promise<{ success: boolean; validation?: BackupValidationResult; error?: string }>;
  restore: () => Promise<{ success: boolean; error?: string }>;
  validate: (filePath: string) => Promise<BackupValidationResult>;
  selectBackupPath: () => Promise<{ success: boolean; path?: string; error?: string }>;
  getBackupPath: () => Promise<string | null>;
  clearBackupPath: () => Promise<void>;
  factoryReset: () => Promise<{ success: boolean; error?: string }>;
  getSecondsUntilNext: () => Promise<number | null>;
}

export interface UpdateAPI {
  check: () => Promise<UpdateCheckResult>;
  download: () => Promise<UpdateDownloadResult>;
  install: () => Promise<{ success: boolean }>;
  getState: () => Promise<UpdateState>;
  getVersion: () => Promise<string>;
  setFeedURL: (repoUrl: string) => Promise<{ success: boolean }>;
  onStatusChange: (callback: (state: UpdateState) => void) => () => void;
}

export interface FinanceAPI {
  // PIN/Security
  verifyPin: (pin: string) => Promise<boolean>;
  verifyAdminOverride: (password: string) => Promise<boolean>;
  updatePin: (newPin: string) => Promise<void>;
  resetPinWithAdmin: (adminPassword: string, newPin: string) => Promise<boolean>;
  updateAdminOverride: (newPassword: string) => Promise<void>;

  // Transactions
  getTransactions: (filter?: DateFilter) => Promise<Transaction[]>;
  getFinancialSummary: (filter: DateFilter) => Promise<FinancialSummary>;
  createTransaction: (transaction: Omit<Transaction, 'id' | 'createdAt'>) => Promise<string>;
  createTransactionsForReport: (
    reportId: string,
    labCode: number,
    patientName: string,
    tests: Array<{ testName: string; price: number; hasMissingPrice: boolean }>,
    paymentData?: PaymentData
  ) => Promise<void>;
  updateTransactionPrice: (transactionId: string, price: number) => Promise<void>;
  getTransactionsWithMissingPrices: () => Promise<Transaction[]>;
  getMissingPriceCount: () => Promise<number>;

  // Test Prices
  getTestPrices: () => Promise<TestPrice[]>;
  getTestPrice: (testName: string) => Promise<number>;
  updateTestPrice: (id: string, price: number) => Promise<void>;
  addTestPrice: (testName: string, price: number) => Promise<string>;
  deleteTestPrice: (id: string) => Promise<void>;
  getTestsWithoutPrices: () => Promise<string[]>;
  syncTemplatePrices: (templateNames: string[]) => Promise<void>;
  resetPricesToDefaults: () => Promise<void>;

  // Account Balances
  getAccountBalances: () => Promise<AccountBalance>;
  updateAccountBalance: (account: 'cash' | 'bank', amount: number, type: 'credit' | 'debit') => Promise<void>;
  transferBetweenAccounts: (
    fromAccount: 'cash' | 'bank',
    toAccount: 'cash' | 'bank',
    amount: number,
    description: string,
    notes?: string
  ) => Promise<void>;
  reconcileBalances: () => Promise<{ 
    calculated: { cash: number; bank: number };
    stored: { cash: number; bank: number };
    differences: { cash: number; bank: number } 
  }>;
  getAccountHistory: (account?: 'cash' | 'bank', limit?: number) => Promise<UnifiedTransaction[]>;
  validateBalanceIntegrity: () => Promise<{
    isValid: boolean;
    issues: string[];
    suggestions: string[];
  }>;

  // Expenses
  createExpense: (expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  getExpenses: (filter?: DateFilter) => Promise<Expense[]>;
  updateExpense: (id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  getTotalExpenses: (filter?: DateFilter) => Promise<number>;

  // Purchases
  createPurchase: (purchase: Omit<Purchase, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  getPurchases: (filter?: DateFilter) => Promise<Purchase[]>;
  updatePurchase: (id: string, updates: Partial<Omit<Purchase, 'id' | 'createdAt'>>) => Promise<void>;
  deletePurchase: (id: string) => Promise<void>;
  getTotalPurchases: (filter?: DateFilter) => Promise<number>;

  // Fixed Expenses
  createFixedExpense: (fixedExpense: Omit<FixedExpense, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  getFixedExpenses: () => Promise<FixedExpense[]>;
  updateFixedExpense: (id: string, updates: Partial<Omit<FixedExpense, 'id' | 'createdAt'>>) => Promise<void>;
  deleteFixedExpense: (id: string) => Promise<void>;
  createFixedExpensePayment: (payment: Omit<FixedExpensePayment, 'id' | 'createdAt'>) => Promise<string>;
  getFixedExpensePayments: (fixedExpenseId?: string, filter?: DateFilter) => Promise<FixedExpensePayment[]>;

  // Payroll
  createPayrollEmployee: (employee: Omit<PayrollEmployee, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  getPayrollEmployees: () => Promise<PayrollEmployee[]>;
  updatePayrollEmployee: (id: string, updates: Partial<Omit<PayrollEmployee, 'id' | 'createdAt'>>) => Promise<void>;
  deletePayrollEmployee: (id: string) => Promise<void>;
  createPayrollPayment: (payment: Omit<PayrollPayment, 'id' | 'createdAt'>) => Promise<string>;
  getPayrollPayments: (payrollId?: string, filter?: DateFilter) => Promise<PayrollPayment[]>;
  getTotalPayroll: (filter?: DateFilter) => Promise<number>;

  // Unified Transactions
  createUnifiedTransaction: (transaction: Omit<UnifiedTransaction, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  getUnifiedTransactions: (filter?: DateFilter) => Promise<UnifiedTransaction[]>;

  // Profit Calculations
  calculateProfit: (filter: DateFilter, settings: ProfitSettings) => Promise<ProfitCalculation>;
  calculateDailyProfit: (date: string, settings: ProfitSettings) => Promise<ProfitCalculation>;
  calculateMonthlyProfit: (year: number, month: number, settings: ProfitSettings) => Promise<ProfitCalculation>;
  calculateCurrentMonthProfit: (settings: ProfitSettings) => Promise<ProfitCalculation>;
  getProfitSummary: (filter: DateFilter, settings: ProfitSettings) => Promise<{
    isProfit: boolean;
    profit: ProfitCalculation;
    profitMargin: number;
    revenueGrowth: number;
    expenseRatio: number;
    profitPerDay: number;
  }>;
  getDefaultProfitSettings: () => Promise<ProfitSettings>;

  // Export
  exportToExcel: (filter: DateFilter) => Promise<{ success: boolean; filePath?: string; error?: string }>;
  printReport: (filter: DateFilter) => Promise<void>;

  // Audit and Data Integrity
  validateDataConsistency: () => Promise<{
    isValid: boolean;
    issues: string[];
    summary: {
      totalTransactions: number;
      totalRevenue: number;
      totalExpenses: number;
      totalPurchases: number;
      totalPayroll: number;
      accountBalances: any;
    };
  }>;
  fixMissingTimestamps: () => Promise<{ fixed: number; errors: string[] }>;
  getAuditLog: (limit?: number) => Promise<Array<{
    table: string;
    recordId: string;
    action: string;
    timestamp: string;
    details: string;
  }>>;
  updateTransaction: (id: string, updates: any) => Promise<void>;
}

export interface ElectronAPI {
  database: DatabaseAPI;
  print: (html: string) => Promise<void>;
  savePDF: (html: string, fileName: string, savePath: string) => Promise<{ success: boolean; filePath?: string; error?: string }>;
  selectPdfFolder: () => Promise<string | null>;
  file: FileAPI;
  backup: BackupAPI;
  update: UpdateAPI;
  finance: FinanceAPI;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
