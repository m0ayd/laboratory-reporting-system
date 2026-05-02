import { contextBridge, ipcRenderer } from 'electron';
import type { TestTemplate, Report, Settings, ReportFilter, BackupValidationResult, PaginatedReportQuery, PaginatedReportResult, ReportSummary, PerformanceMetrics, MigrationResult, PerformanceConfig, BenchmarkResult } from '../src/types';
import type { 
  DateFilter, 
  TestPrice, 
  Transaction, 
  FinancialSummary,
  EnhancedTransaction,
  Expense,
  Purchase,
  FixedExpense,
  FixedExpensePayment,
  PayrollEmployee,
  PayrollPayment,
  AccountBalance,
  UnifiedTransaction,
  ProfitCalculation,
  ProfitSettings,
  PaymentData
} from '../src/types/finance';

// Update types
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

// ============================================
// Database API exposed to renderer
// ============================================

const databaseAPI = {
  // Template operations
  getTemplates: (): Promise<TestTemplate[]> =>
    ipcRenderer.invoke('db:getTemplates'),

  getTemplateById: (id: string): Promise<TestTemplate | null> =>
    ipcRenderer.invoke('db:getTemplateById', id),

  saveTemplate: (template: TestTemplate): Promise<void> =>
    ipcRenderer.invoke('db:saveTemplate', template),

  deleteTemplate: (id: string): Promise<void> =>
    ipcRenderer.invoke('db:deleteTemplate', id),

  forceReloadTemplates: (): Promise<{ success: boolean; count: number; message: string }> =>
    ipcRenderer.invoke('db:forceReloadTemplates'),

  // Report operations
  getReports: (filter?: ReportFilter): Promise<Report[]> =>
    ipcRenderer.invoke('db:getReports', filter),

  getReportById: (id: string): Promise<Report | null> =>
    ipcRenderer.invoke('db:getReportById', id),

  saveReport: (report: Report): Promise<string> =>
    ipcRenderer.invoke('db:saveReport', report),

  updateReport: (report: Report): Promise<void> =>
    ipcRenderer.invoke('db:updateReport', report),

  deleteReport: (id: string): Promise<void> =>
    ipcRenderer.invoke('db:deleteReport', id),

  // Enhanced Report operations (Performance Optimized)
  getReportsPaginated: (query: PaginatedReportQuery): Promise<PaginatedReportResult> =>
    ipcRenderer.invoke('db:getReportsPaginated', query),

  getReportSummaryById: (id: string): Promise<ReportSummary | null> =>
    ipcRenderer.invoke('db:getReportSummaryById', id),

  getFullReportById: (id: string): Promise<Report | null> =>
    ipcRenderer.invoke('db:getFullReportById', id),

  searchReportsByPatientName: (name: string, limit: number, offset: number): Promise<PaginatedReportResult> =>
    ipcRenderer.invoke('db:searchReportsByPatientName', name, limit, offset),

  getPerformanceMetrics: (): Promise<PerformanceMetrics> =>
    ipcRenderer.invoke('db:getPerformanceMetrics'),

  rebuildPatientNameIndex: (): Promise<MigrationResult> =>
    ipcRenderer.invoke('db:rebuildPatientNameIndex'),

  performStartupMigration: (): Promise<MigrationResult> =>
    ipcRenderer.invoke('db:performStartupMigration'),

  // Performance Configuration
  getPerformanceConfig: (): Promise<PerformanceConfig> =>
    ipcRenderer.invoke('db:getPerformanceConfig'),

  updatePerformanceConfig: (config: Partial<PerformanceConfig>): Promise<void> =>
    ipcRenderer.invoke('db:updatePerformanceConfig', config),

  resetPerformanceConfig: (): Promise<void> =>
    ipcRenderer.invoke('db:resetPerformanceConfig'),

  runPerformanceBenchmarks: (): Promise<BenchmarkResult[]> =>
    ipcRenderer.invoke('db:runPerformanceBenchmarks'),

  // Settings operations
  getSettings: (): Promise<Settings> =>
    ipcRenderer.invoke('db:getSettings'),

  updateSettings: (settings: Partial<Settings>): Promise<void> =>
    ipcRenderer.invoke('db:updateSettings', settings),

  // Lab code operations
  getNextLabCode: (): Promise<number> =>
    ipcRenderer.invoke('db:getNextLabCode'),

  incrementLabCode: (): Promise<number> =>
    ipcRenderer.invoke('db:incrementLabCode'),

  isLabCodeTaken: (labCode: number, excludeReportId?: string): Promise<boolean> =>
    ipcRenderer.invoke('db:isLabCodeTaken', labCode, excludeReportId),

  // Backup/restore operations
  getAllData: (): Promise<{ templates: TestTemplate[]; reports: Report[]; settings: Settings }> =>
    ipcRenderer.invoke('db:getAllData'),

  restoreAllData: (data: { templates: TestTemplate[]; reports: Report[]; settings: Settings }): Promise<void> =>
    ipcRenderer.invoke('db:restoreAllData', data),
};

// ============================================
// Print API exposed to renderer
// ============================================

const printAPI = {
  print: (html: string): Promise<void> =>
    ipcRenderer.invoke('print:printHTML', html),

  savePDF: (html: string, fileName: string, savePath: string): Promise<{ success: boolean; filePath?: string; error?: string }> =>
    ipcRenderer.invoke('print:savePDF', html, fileName, savePath),

  selectPdfFolder: (): Promise<string | null> =>
    ipcRenderer.invoke('print:selectPdfFolder'),
};

// ============================================
// File API exposed to renderer
// ============================================

const fileAPI = {
  selectLogo: (): Promise<string | null> =>
    ipcRenderer.invoke('file:selectLogo'),

  deleteLogo: (logoPath: string): Promise<boolean> =>
    ipcRenderer.invoke('file:deleteLogo', logoPath),

  readLogoBase64: (logoPath: string): Promise<string | null> =>
    ipcRenderer.invoke('file:readLogoBase64', logoPath),

  getLogoPath: (): Promise<string | null> =>
    ipcRenderer.invoke('file:getLogoPath'),
};

// ============================================
// Backup API exposed to renderer
// ============================================

const backupAPI = {
  export: (): Promise<{ success: boolean; filePath?: string; error?: string }> =>
    ipcRenderer.invoke('backup:export'),

  exportToPath: (path: string): Promise<{ success: boolean; filePath?: string; error?: string }> =>
    ipcRenderer.invoke('backup:exportToPath', path),

  import: (): Promise<{ success: boolean; validation?: BackupValidationResult; error?: string }> =>
    ipcRenderer.invoke('backup:import'),

  restore: (): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('backup:restore'),

  validate: (filePath: string): Promise<BackupValidationResult> =>
    ipcRenderer.invoke('backup:validate', filePath),

  selectBackupPath: (): Promise<{ success: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke('backup:selectBackupPath'),

  getBackupPath: (): Promise<string | null> =>
    ipcRenderer.invoke('backup:getBackupPath'),

  clearBackupPath: (): Promise<void> =>
    ipcRenderer.invoke('backup:clearBackupPath'),

  factoryReset: (): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('backup:factoryReset'),

  getSecondsUntilNext: (): Promise<number | null> =>
    ipcRenderer.invoke('backup:getSecondsUntilNext'),
};

// ============================================
// Update API exposed to renderer
// ============================================

const updateAPI = {
  check: (): Promise<UpdateCheckResult> =>
    ipcRenderer.invoke('update:check'),

  download: (): Promise<UpdateDownloadResult> =>
    ipcRenderer.invoke('update:download'),

  install: (): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('update:install'),

  getState: (): Promise<UpdateState> =>
    ipcRenderer.invoke('update:getState'),

  getVersion: (): Promise<string> =>
    ipcRenderer.invoke('update:getVersion'),

  setFeedURL: (repoUrl: string): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('update:setFeedURL', repoUrl),

  // Listen for update status changes
  onStatusChange: (callback: (state: UpdateState) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: UpdateState) => callback(state);
    ipcRenderer.on('update:status', handler);
    return () => ipcRenderer.removeListener('update:status', handler);
  },
};

// ============================================
// Finance API exposed to renderer
// ============================================

const financeAPI = {
  // PIN/Security
  verifyPin: (pin: string): Promise<boolean> =>
    ipcRenderer.invoke('finance:verifyPin', pin),

  verifyAdminOverride: (password: string): Promise<boolean> =>
    ipcRenderer.invoke('finance:verifyAdminOverride', password),

  updatePin: (newPin: string): Promise<void> =>
    ipcRenderer.invoke('finance:updatePin', newPin),

  resetPinWithAdmin: (adminPassword: string, newPin: string): Promise<boolean> =>
    ipcRenderer.invoke('finance:resetPinWithAdmin', adminPassword, newPin),

  updateAdminOverride: (newPassword: string): Promise<void> =>
    ipcRenderer.invoke('finance:updateAdminOverride', newPassword),

  // Transactions
  getTransactions: (filter?: DateFilter): Promise<Transaction[]> =>
    ipcRenderer.invoke('finance:getTransactions', filter),

  getFinancialSummary: (filter: DateFilter): Promise<FinancialSummary> =>
    ipcRenderer.invoke('finance:getFinancialSummary', filter),

  createTransaction: (transaction: Omit<Transaction, 'id' | 'createdAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createTransaction', transaction),

  createTransactionsForReport: (
    reportId: string,
    labCode: number,
    patientName: string,
    tests: Array<{ testName: string; price: number; hasMissingPrice: boolean }>,
    paymentData?: PaymentData
  ): Promise<void> =>
    ipcRenderer.invoke('finance:createTransactionsForReport', reportId, labCode, patientName, tests, paymentData),

  updateTransactionPrice: (transactionId: string, price: number): Promise<void> =>
    ipcRenderer.invoke('finance:updateTransactionPrice', transactionId, price),

  getTransactionsWithMissingPrices: (): Promise<Transaction[]> =>
    ipcRenderer.invoke('finance:getTransactionsWithMissingPrices'),

  getMissingPriceCount: (): Promise<number> =>
    ipcRenderer.invoke('finance:getMissingPriceCount'),

  // Enhanced Transactions
  getEnhancedTransactions: (filter?: DateFilter): Promise<EnhancedTransaction[]> =>
    ipcRenderer.invoke('finance:getEnhancedTransactions', filter),

  createEnhancedTransaction: (transaction: Omit<EnhancedTransaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createEnhancedTransaction', transaction),

  updateEnhancedTransaction: (id: string, updates: Partial<EnhancedTransaction>): Promise<void> =>
    ipcRenderer.invoke('finance:updateEnhancedTransaction', id, updates),

  // Account Balances
  getAccountBalances: (): Promise<AccountBalance> =>
    ipcRenderer.invoke('finance:getAccountBalances'),

  updateAccountBalance: (account: 'cash' | 'bank', amount: number, type: 'credit' | 'debit'): Promise<void> =>
    ipcRenderer.invoke('finance:updateAccountBalance', account, amount, type),

  transferBetweenAccounts: (
    fromAccount: 'cash' | 'bank', 
    toAccount: 'cash' | 'bank', 
    amount: number, 
    description: string, 
    notes?: string
  ): Promise<void> =>
    ipcRenderer.invoke('finance:transferBetweenAccounts', fromAccount, toAccount, amount, description, notes),

  reconcileBalances: (): Promise<{ 
    before: AccountBalance; 
    after: AccountBalance; 
    differences: { cash: number; bank: number } 
  }> =>
    ipcRenderer.invoke('finance:reconcileBalances'),

  getAccountHistory: (account?: 'cash' | 'bank', limit?: number): Promise<UnifiedTransaction[]> =>
    ipcRenderer.invoke('finance:getAccountHistory', account, limit),

  validateBalanceIntegrity: (): Promise<{
    isValid: boolean;
    errors: string[];
    suggestions: string[];
  }> =>
    ipcRenderer.invoke('finance:validateBalanceIntegrity'),

  // Expenses
  createExpense: (expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createExpense', expense),

  getExpenses: (filter?: DateFilter): Promise<Expense[]> =>
    ipcRenderer.invoke('finance:getExpenses', filter),

  updateExpense: (id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>): Promise<void> =>
    ipcRenderer.invoke('finance:updateExpense', id, updates),

  deleteExpense: (id: string): Promise<void> =>
    ipcRenderer.invoke('finance:deleteExpense', id),

  getTotalExpenses: (filter?: DateFilter): Promise<number> =>
    ipcRenderer.invoke('finance:getTotalExpenses', filter),

  // Purchases
  createPurchase: (purchase: Omit<Purchase, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createPurchase', purchase),

  getPurchases: (filter?: DateFilter): Promise<Purchase[]> =>
    ipcRenderer.invoke('finance:getPurchases', filter),

  updatePurchase: (id: string, updates: Partial<Omit<Purchase, 'id' | 'createdAt'>>): Promise<void> =>
    ipcRenderer.invoke('finance:updatePurchase', id, updates),

  deletePurchase: (id: string): Promise<void> =>
    ipcRenderer.invoke('finance:deletePurchase', id),

  getTotalPurchases: (filter?: DateFilter): Promise<number> =>
    ipcRenderer.invoke('finance:getTotalPurchases', filter),

  // Fixed Expenses
  createFixedExpense: (fixedExpense: Omit<FixedExpense, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createFixedExpense', fixedExpense),

  getFixedExpenses: (): Promise<FixedExpense[]> =>
    ipcRenderer.invoke('finance:getFixedExpenses'),

  updateFixedExpense: (id: string, updates: Partial<Omit<FixedExpense, 'id' | 'createdAt'>>): Promise<void> =>
    ipcRenderer.invoke('finance:updateFixedExpense', id, updates),

  deleteFixedExpense: (id: string): Promise<void> =>
    ipcRenderer.invoke('finance:deleteFixedExpense', id),

  createFixedExpensePayment: (payment: Omit<FixedExpensePayment, 'id' | 'createdAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createFixedExpensePayment', payment),

  getFixedExpensePayments: (fixedExpenseId?: string, filter?: DateFilter): Promise<FixedExpensePayment[]> =>
    ipcRenderer.invoke('finance:getFixedExpensePayments', fixedExpenseId, filter),

  // Payroll
  createPayrollEmployee: (employee: Omit<PayrollEmployee, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createPayrollEmployee', employee),

  getPayrollEmployees: (): Promise<PayrollEmployee[]> =>
    ipcRenderer.invoke('finance:getPayrollEmployees'),

  updatePayrollEmployee: (id: string, updates: Partial<Omit<PayrollEmployee, 'id' | 'createdAt'>>): Promise<void> =>
    ipcRenderer.invoke('finance:updatePayrollEmployee', id, updates),

  deletePayrollEmployee: (id: string): Promise<void> =>
    ipcRenderer.invoke('finance:deletePayrollEmployee', id),

  createPayrollPayment: (payment: Omit<PayrollPayment, 'id' | 'createdAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createPayrollPayment', payment),

  getPayrollPayments: (payrollId?: string, filter?: DateFilter): Promise<PayrollPayment[]> =>
    ipcRenderer.invoke('finance:getPayrollPayments', payrollId, filter),

  getTotalPayroll: (filter?: DateFilter): Promise<number> =>
    ipcRenderer.invoke('finance:getTotalPayroll', filter),

  // Unified Transactions
  createUnifiedTransaction: (transaction: Omit<UnifiedTransaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> =>
    ipcRenderer.invoke('finance:createUnifiedTransaction', transaction),

  getUnifiedTransactions: (filter?: DateFilter): Promise<UnifiedTransaction[]> =>
    ipcRenderer.invoke('finance:getUnifiedTransactions', filter),

  // Profit Calculations
  calculateProfit: (filter: DateFilter, settings: ProfitSettings): Promise<ProfitCalculation> =>
    ipcRenderer.invoke('finance:calculateProfit', filter, settings),

  calculateDailyProfit: (date: string, settings: ProfitSettings): Promise<ProfitCalculation> =>
    ipcRenderer.invoke('finance:calculateDailyProfit', date, settings),

  calculateMonthlyProfit: (year: number, month: number, settings: ProfitSettings): Promise<ProfitCalculation> =>
    ipcRenderer.invoke('finance:calculateMonthlyProfit', year, month, settings),

  calculateCurrentMonthProfit: (settings: ProfitSettings): Promise<ProfitCalculation> =>
    ipcRenderer.invoke('finance:calculateCurrentMonthProfit', settings),

  calculateLast30DaysProfit: (settings: ProfitSettings): Promise<ProfitCalculation> =>
    ipcRenderer.invoke('finance:calculateLast30DaysProfit', settings),

  calculateProfitTrends: (
    periods: Array<{ label: string; filter: DateFilter }>, 
    settings: ProfitSettings
  ): Promise<Array<ProfitCalculation & { label: string }>> =>
    ipcRenderer.invoke('finance:calculateProfitTrends', periods, settings),

  calculateMonthlyTrends: (monthsBack: number, settings: ProfitSettings): Promise<Array<ProfitCalculation & { label: string }>> =>
    ipcRenderer.invoke('finance:calculateMonthlyTrends', monthsBack, settings),

  getProfitSummary: (filter: DateFilter, settings: ProfitSettings): Promise<{
    profit: ProfitCalculation;
    profitMargin: number;
    breakEvenPoint: number;
    isProfit: boolean;
    profitPerDay: number;
  }> =>
    ipcRenderer.invoke('finance:getProfitSummary', filter, settings),

  compareProfitPeriods: (
    period1: DateFilter, 
    period2: DateFilter, 
    settings: ProfitSettings
  ): Promise<{
    period1: ProfitCalculation;
    period2: ProfitCalculation;
    revenueChange: number;
    expenseChange: number;
    profitChange: number;
    profitChangePercent: number;
  }> =>
    ipcRenderer.invoke('finance:compareProfitPeriods', period1, period2, settings),

  getExpenseBreakdown: (filter: DateFilter): Promise<{
    expenses: number;
    purchases: number;
    payroll: number;
    fixedExpenses: number;
    total: number;
    percentages: {
      expenses: number;
      purchases: number;
      payroll: number;
      fixedExpenses: number;
    };
  }> =>
    ipcRenderer.invoke('finance:getExpenseBreakdown', filter),

  validateProfitSettings: (settings: ProfitSettings): Promise<{
    isValid: boolean;
    errors: string[];
    warnings: string[];
  }> =>
    ipcRenderer.invoke('finance:validateProfitSettings', settings),

  getDefaultProfitSettings: (): Promise<ProfitSettings> =>
    ipcRenderer.invoke('finance:getDefaultProfitSettings'),

  recalculateAllProfit: (settings: ProfitSettings): Promise<{
    today: ProfitCalculation;
    thisMonth: ProfitCalculation;
    last30Days: ProfitCalculation;
    monthlyTrends: Array<ProfitCalculation & { label: string }>;
  }> =>
    ipcRenderer.invoke('finance:recalculateAllProfit', settings),

  // Test Prices
  getTestPrices: (): Promise<TestPrice[]> =>
    ipcRenderer.invoke('finance:getTestPrices'),

  getTestPrice: (testName: string): Promise<number> =>
    ipcRenderer.invoke('finance:getTestPrice', testName),

  updateTestPrice: (id: string, price: number): Promise<void> =>
    ipcRenderer.invoke('finance:updateTestPrice', id, price),

  addTestPrice: (testName: string, price: number): Promise<string> =>
    ipcRenderer.invoke('finance:addTestPrice', testName, price),

  deleteTestPrice: (id: string): Promise<void> =>
    ipcRenderer.invoke('finance:deleteTestPrice', id),

  getTestsWithoutPrices: (): Promise<string[]> =>
    ipcRenderer.invoke('finance:getTestsWithoutPrices'),

  syncTemplatePrices: (templateNames: string[]): Promise<void> =>
    ipcRenderer.invoke('finance:syncTemplatePrices', templateNames),

  resetPricesToDefaults: (): Promise<void> =>
    ipcRenderer.invoke('finance:resetPricesToDefaults'),

  // Export
  exportToExcel: (filter: DateFilter, lang?: 'ar' | 'en'): Promise<{ success: boolean; filePath?: string; error?: string }> =>
    ipcRenderer.invoke('finance:exportToExcel', filter, lang ?? 'ar'),

  printReport: (filter: DateFilter): Promise<void> =>
    ipcRenderer.invoke('finance:printReport', filter),

  // Audit and Data Integrity
  validateDataConsistency: (): Promise<{
    isValid: boolean;
    issues: string[];
    summary: {
      totalTransactions: number;
      totalRevenue: number;
      totalExpenses: number;
      totalPurchases: number;
      totalPayroll: number;
      accountBalances: AccountBalance;
    };
  }> =>
    ipcRenderer.invoke('finance:validateDataConsistency'),

  fixMissingTimestamps: (): Promise<{ fixed: number; errors: string[] }> =>
    ipcRenderer.invoke('finance:fixMissingTimestamps'),

  getAuditLog: (limit?: number): Promise<Array<{
    table: string;
    recordId: string;
    action: string;
    timestamp: string;
    details: string;
  }>> =>
    ipcRenderer.invoke('finance:getAuditLog', limit),

  updateTransaction: (id: string, updates: Partial<EnhancedTransaction>): Promise<void> =>
    ipcRenderer.invoke('finance:updateTransaction', id, updates),
};

// ============================================
// Expose APIs to renderer process
// ============================================

contextBridge.exposeInMainWorld('electronAPI', {
  database: databaseAPI,
  print: printAPI.print,
  savePDF: printAPI.savePDF,
  selectPdfFolder: printAPI.selectPdfFolder,
  file: fileAPI,
  backup: backupAPI,
  update: updateAPI,
  finance: financeAPI,
});

// ============================================
// Type declarations for renderer
// ============================================

export type ElectronAPI = {
  database: typeof databaseAPI;
  print: typeof printAPI.print;
  file: typeof fileAPI;
  backup: typeof backupAPI;
  update: typeof updateAPI;
  finance: typeof financeAPI;
};
