/**
 * Finance Database Service
 * 
 * Handles all finance-related database operations including
 * transactions, test prices, and finance settings.
 */

import Database from 'better-sqlite3';
import crypto from 'crypto';
import { initializeDatabase } from './database';
import type { 
  Transaction, 
  TestPrice, 
  FinanceSettings, 
  FinancialSummary, 
  DateFilter,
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
  ProfitSettings
} from '../../src/types/finance';

// ============================================
// Table Creation
// ============================================

export function createFinanceTables(database: Database.Database): void {
  // Transactions table - logs every printed/finalized test
  database.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      reportId TEXT NOT NULL,
      labCode INTEGER NOT NULL,
      patientName TEXT NOT NULL,
      testName TEXT NOT NULL,
      testPrice REAL NOT NULL,
      hasMissingPrice INTEGER NOT NULL DEFAULT 0,
      dateTime TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (reportId) REFERENCES reports(id) ON DELETE CASCADE
    )
  `);

  // Add new columns for enhanced transactions (migration)
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN hasMissingPrice INTEGER NOT NULL DEFAULT 0`);
  } catch {
    // Column already exists
  }
  
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN discount REAL DEFAULT 0`);
  } catch {
    // Column already exists
  }
  
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN paymentMethod TEXT DEFAULT 'cash'`);
  } catch {
    // Column already exists
  }
  
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN finalAmount REAL`);
  } catch {
    // Column already exists
  }
  
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN notes TEXT`);
  } catch {
    // Column already exists
  }
  
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN updatedAt TEXT`);
  } catch {
    // Column already exists
  }
  
  try {
    database.exec(`ALTER TABLE transactions ADD COLUMN tests TEXT`);
  } catch {
    // Column already exists
  }

  // Create indexes for faster queries
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_dateTime ON transactions(dateTime);
    CREATE INDEX IF NOT EXISTS idx_transactions_reportId ON transactions(reportId);
    CREATE INDEX IF NOT EXISTS idx_transactions_paymentMethod ON transactions(paymentMethod);
  `);

  // Test prices table
  database.exec(`
    CREATE TABLE IF NOT EXISTS test_prices (
      id TEXT PRIMARY KEY,
      testName TEXT NOT NULL UNIQUE,
      price REAL NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Finance settings table (single row for PIN)
  database.exec(`
    CREATE TABLE IF NOT EXISTS finance_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pinHash TEXT,
      adminOverrideHash TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Expenses table
  database.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Purchases table
  database.exec(`
    CREATE TABLE IF NOT EXISTS purchases (
      id TEXT PRIMARY KEY,
      itemName TEXT NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Fixed expenses table
  database.exec(`
    CREATE TABLE IF NOT EXISTS fixed_expenses (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      monthlyAmount REAL NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Fixed expense payments table
  database.exec(`
    CREATE TABLE IF NOT EXISTS fixed_expense_payments (
      id TEXT PRIMARY KEY,
      fixedExpenseId TEXT NOT NULL,
      amount REAL NOT NULL,
      month TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (fixedExpenseId) REFERENCES fixed_expenses(id) ON DELETE CASCADE
    )
  `);

  // Payroll table
  database.exec(`
    CREATE TABLE IF NOT EXISTS payroll (
      id TEXT PRIMARY KEY,
      employeeName TEXT NOT NULL,
      monthlySalary REAL NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Payroll payments table
  database.exec(`
    CREATE TABLE IF NOT EXISTS payroll_payments (
      id TEXT PRIMARY KEY,
      payrollId TEXT NOT NULL,
      amount REAL NOT NULL,
      month TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (payrollId) REFERENCES payroll(id) ON DELETE CASCADE
    )
  `);

  // Accounts table
  database.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY CHECK (id IN ('cash', 'bank')),
      balance REAL NOT NULL DEFAULT 0,
      updatedAt TEXT NOT NULL
    )
  `);

  // Unified transactions table (audit trail)
  database.exec(`
    CREATE TABLE IF NOT EXISTS unified_transactions (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('revenue', 'expense', 'purchase', 'payroll', 'fixed_expense')),
      amount REAL NOT NULL,
      category TEXT,
      date TEXT NOT NULL,
      account TEXT NOT NULL CHECK (account IN ('cash', 'bank')),
      referenceId TEXT,
      description TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Create additional indexes
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
    CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(date);
    CREATE INDEX IF NOT EXISTS idx_unified_transactions_type ON unified_transactions(type);
    CREATE INDEX IF NOT EXISTS idx_unified_transactions_date ON unified_transactions(date);
    CREATE INDEX IF NOT EXISTS idx_unified_transactions_account ON unified_transactions(account);
  `);

  // Initialize default accounts if they don't exist
  const now = new Date().toISOString();
  const cashExists = database.prepare('SELECT COUNT(*) as count FROM accounts WHERE id = ?').get('cash') as { count: number };
  if (cashExists.count === 0) {
    database.prepare('INSERT INTO accounts (id, balance, updatedAt) VALUES (?, ?, ?)').run('cash', 0, now);
  }
  
  const bankExists = database.prepare('SELECT COUNT(*) as count FROM accounts WHERE id = ?').get('bank') as { count: number };
  if (bankExists.count === 0) {
    database.prepare('INSERT INTO accounts (id, balance, updatedAt) VALUES (?, ?, ?)').run('bank', 0, now);
  }

  // Insert default finance settings if not exists
  const settingsExist = database.prepare('SELECT COUNT(*) as count FROM finance_settings').get() as { count: number };
  if (settingsExist.count === 0) {
    const now = new Date().toISOString();
    const defaultPinHash = hashPassword('1234');
    const defaultAdminHash = hashPassword('admin123');
    database.prepare(`
      INSERT INTO finance_settings (id, pinHash, adminOverrideHash, createdAt, updatedAt)
      VALUES (1, ?, ?, ?, ?)
    `).run(defaultPinHash, defaultAdminHash, now, now);
  }

  // Load default test prices if empty
  loadDefaultTestPrices(database);
}

// ============================================
// Password Hashing
// ============================================

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

// ============================================
// Finance Settings Operations
// ============================================

export function getFinanceSettings(): FinanceSettings | null {
  const database = initializeDatabase();
  const row = database.prepare('SELECT * FROM finance_settings WHERE id = 1').get() as {
    pinHash: string | null;
    adminOverrideHash: string | null;
    createdAt: string;
    updatedAt: string;
  } | undefined;

  if (!row) return null;

  return {
    pinHash: row.pinHash || '',
    adminOverrideHash: row.adminOverrideHash || '',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function verifyPin(pin: string): boolean {
  const settings = getFinanceSettings();
  if (!settings || !settings.pinHash) return false;
  return verifyPassword(pin, settings.pinHash);
}

export function verifyAdminOverride(password: string): boolean {
  const settings = getFinanceSettings();
  if (!settings || !settings.adminOverrideHash) return false;
  return verifyPassword(password, settings.adminOverrideHash);
}

export function updatePin(newPin: string): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  const pinHash = hashPassword(newPin);
  database.prepare(`UPDATE finance_settings SET pinHash = ?, updatedAt = ? WHERE id = 1`).run(pinHash, now);
}

export function updateAdminOverride(newPassword: string): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  const adminHash = hashPassword(newPassword);
  database.prepare(`UPDATE finance_settings SET adminOverrideHash = ?, updatedAt = ? WHERE id = 1`).run(adminHash, now);
}

export function resetPinWithAdmin(adminPassword: string, newPin: string): boolean {
  if (!verifyAdminOverride(adminPassword)) return false;
  updatePin(newPin);
  return true;
}

// ============================================
// Transaction Operations
// ============================================

export function createTransaction(transaction: Omit<Transaction, 'id' | 'createdAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO transactions (id, reportId, labCode, patientName, testName, testPrice, hasMissingPrice, dateTime, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, transaction.reportId, transaction.labCode, transaction.patientName, transaction.testName, transaction.testPrice, transaction.hasMissingPrice ? 1 : 0, transaction.dateTime, now);

  return id;
}

export function createTransactionsForReport(
  reportId: string,
  labCode: number,
  patientName: string,
  tests: Array<{ testName: string; price: number; hasMissingPrice: boolean }>,
  paymentData?: { paymentMethod: 'cash' | 'mobile'; discount: number; finalAmount: number; notes?: string }
): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  // Create summary string (e.g., "CBC, RFT, LFT...")
  const testSummary = tests.length > 3 
    ? tests.slice(0, 3).map(t => t.testName).join(', ') + '...' 
    : tests.map(t => t.testName).join(', ');

  const totalOriginalPrice = tests.reduce((sum, t) => sum + t.price, 0);
  const hasAnyMissingPrice = tests.some(t => t.hasMissingPrice);

  const stmt = database.prepare(`
    INSERT INTO transactions (
      id, reportId, labCode, patientName, testName, testPrice, hasMissingPrice, 
      dateTime, discount, paymentMethod, finalAmount, notes, tests, createdAt, updatedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    id, reportId, labCode, patientName, testSummary, totalOriginalPrice, 
    hasAnyMissingPrice ? 1 : 0, now, paymentData?.discount || 0, 
    paymentData?.paymentMethod || 'cash', paymentData?.finalAmount || totalOriginalPrice, 
    paymentData?.notes, JSON.stringify(tests.map(t => ({ name: t.testName, price: t.price, hasMissingPrice: t.hasMissingPrice }))), 
    now, now
  );

  // Update account balance if payment data is provided
  if (paymentData) {
    updateAccountBalance(
      paymentData.paymentMethod === 'cash' ? 'cash' : 'bank',
      paymentData.finalAmount,
      'credit'
    );

    // Create unified transaction for audit trail
    createUnifiedTransaction({
      type: 'revenue',
      amount: paymentData.finalAmount,
      category: 'Test Revenue',
      date: now,
      account: paymentData.paymentMethod === 'cash' ? 'cash' : 'bank',
      referenceId: reportId,
      description: `Lab Report ${labCode} - ${patientName} (${testSummary})`,
      notes: paymentData.notes,
    });
  }

  return id;
}

export function getTransactions(filter?: DateFilter): Transaction[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM transactions WHERE 1=1';
  const params: string[] = [];

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND dateTime >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND dateTime <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY dateTime DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string;
    reportId: string;
    labCode: number;
    patientName: string;
    testName: string;
    testPrice: number;
    hasMissingPrice: number;
    dateTime: string;
    createdAt: string;
    discount?: number;
    paymentMethod?: string;
    finalAmount?: number;
    notes?: string;
    updatedAt?: string;
    tests?: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    reportId: row.reportId,
    labCode: row.labCode,
    patientName: row.patientName,
    testName: row.testName,
    testPrice: row.testPrice,
    hasMissingPrice: row.hasMissingPrice === 1,
    dateTime: row.dateTime,
    createdAt: row.createdAt,
    discount: row.discount || 0,
    paymentMethod: (row.paymentMethod || 'cash') as 'cash' | 'mobile',
    finalAmount: row.finalAmount || row.testPrice,
    notes: row.notes || undefined,
    updatedAt: row.updatedAt || row.createdAt,
    tests: row.tests ? JSON.parse(row.tests) : undefined,
  }));
}

export function getEnhancedTransactions(filter?: DateFilter): EnhancedTransaction[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM transactions WHERE 1=1';
  const params: string[] = [];

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND dateTime >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND dateTime <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY dateTime DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string;
    reportId: string;
    labCode: number;
    patientName: string;
    testName: string;
    testPrice: number;
    hasMissingPrice: number;
    dateTime: string;
    createdAt: string;
    discount: number;
    paymentMethod: string;
    finalAmount: number;
    notes: string | null;
    updatedAt: string;
    tests: string | null;
  }>;

  return rows.map(row => ({
    id: row.id,
    reportId: row.reportId,
    labCode: row.labCode,
    patientName: row.patientName,
    testName: row.testName,
    testPrice: row.testPrice,
    hasMissingPrice: row.hasMissingPrice === 1,
    dateTime: row.dateTime,
    createdAt: row.createdAt,
    discount: row.discount || 0,
    paymentMethod: (row.paymentMethod || 'cash') as 'cash' | 'mobile',
    finalAmount: row.finalAmount || row.testPrice,
    notes: row.notes || undefined,
    updatedAt: row.updatedAt || row.createdAt,
    tests: row.tests ? JSON.parse(row.tests) : undefined,
  }));
}

export function getFinancialSummary(filter: DateFilter): FinancialSummary {
  const transactions = getEnhancedTransactions(filter);
  const { startDate, endDate } = getDateRange(filter);
  const totalRevenue = transactions.reduce((sum, t) => sum + (t.finalAmount || t.testPrice), 0);

  return {
    totalRevenue,
    transactionCount: transactions.length,
    transactions,
    dateRange: { start: startDate || '', end: endDate || '' },
  };
}

function getDateRange(filter: DateFilter): { startDate: string; endDate: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (filter.type) {
    case 'today': {
      const start = today.toISOString();
      const end = new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1).toISOString();
      return { startDate: start, endDate: end };
    }
    case 'last7days': {
      const start = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
      const end = new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1).toISOString();
      return { startDate: start, endDate: end };
    }
    case 'last30days': {
      const start = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000).toISOString();
      const end = new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1).toISOString();
      return { startDate: start, endDate: end };
    }
    case 'custom': {
      return { startDate: filter.startDate || '', endDate: filter.endDate || '' };
    }
    default:
      return { startDate: '', endDate: '' };
  }
}

export function updateTransactionPrice(transactionId: string, price: number): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  database.prepare(`UPDATE transactions SET testPrice = ?, hasMissingPrice = 0, updatedAt = ? WHERE id = ?`).run(price, now, transactionId);
}

export function updateTransaction(id: string, updates: Partial<Omit<EnhancedTransaction, 'id' | 'createdAt'>>): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const fields = [];
  const values = [];
  
  if (updates.patientName !== undefined) {
    fields.push('patientName = ?');
    values.push(updates.patientName);
  }
  if (updates.testName !== undefined) {
    fields.push('testName = ?');
    values.push(updates.testName);
  }
  if (updates.testPrice !== undefined) {
    fields.push('testPrice = ?');
    values.push(updates.testPrice);
    fields.push('hasMissingPrice = ?');
    values.push(updates.testPrice > 0 ? 0 : 1);
  }
  if (updates.discount !== undefined) {
    fields.push('discount = ?');
    values.push(updates.discount);
  }
  if (updates.paymentMethod !== undefined) {
    fields.push('paymentMethod = ?');
    values.push(updates.paymentMethod);
  }
  if (updates.finalAmount !== undefined) {
    fields.push('finalAmount = ?');
    values.push(updates.finalAmount);
  }
  if (updates.notes !== undefined) {
    fields.push('notes = ?');
    values.push(updates.notes);
  }
  if (updates.dateTime !== undefined) {
    fields.push('dateTime = ?');
    values.push(updates.dateTime);
  }
  
  fields.push('updatedAt = ?');
  values.push(now, id);
  
  if (fields.length > 1) { // More than just updatedAt
    database.prepare(`UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

export function getTransactionsWithMissingPrices(): Transaction[] {
  const database = initializeDatabase();
  const rows = database.prepare('SELECT * FROM transactions WHERE hasMissingPrice = 1 ORDER BY dateTime DESC').all() as Array<{
    id: string; reportId: string; labCode: number; patientName: string; testName: string; testPrice: number; hasMissingPrice: number; dateTime: string; createdAt: string;
  }>;

  return rows.map(row => ({
    id: row.id, reportId: row.reportId, labCode: row.labCode, patientName: row.patientName, testName: row.testName, testPrice: row.testPrice, hasMissingPrice: true, dateTime: row.dateTime, createdAt: row.createdAt,
  }));
}

export function getTestsWithoutPrices(): string[] {
  const database = initializeDatabase();
  const rows = database.prepare(`
    SELECT DISTINCT testName FROM transactions 
    WHERE hasMissingPrice = 1 AND testName NOT IN (SELECT testName FROM test_prices)
    ORDER BY testName
  `).all() as Array<{ testName: string }>;
  return rows.map(row => row.testName);
}

export function getMissingPriceCount(): number {
  const database = initializeDatabase();
  const result = database.prepare('SELECT COUNT(*) as count FROM transactions WHERE hasMissingPrice = 1').get() as { count: number };
  return result.count;
}

// ============================================
// Test Price Operations
// ============================================

export function getTestPrices(): TestPrice[] {
  const database = initializeDatabase();
  const rows = database.prepare('SELECT * FROM test_prices ORDER BY testName').all() as Array<{
    id: string; testName: string; price: number; createdAt: string; updatedAt: string;
  }>;
  return rows.map(row => ({ id: row.id, testName: row.testName, price: row.price, createdAt: row.createdAt, updatedAt: row.updatedAt }));
}

export function getTestPrice(testName: string): number {
  const database = initializeDatabase();
  let row = database.prepare('SELECT price FROM test_prices WHERE testName = ?').get(testName) as { price: number } | undefined;
  if (!row) {
    row = database.prepare('SELECT price FROM test_prices WHERE LOWER(testName) = LOWER(?)').get(testName) as { price: number } | undefined;
  }
  return row?.price || 0;
}

export function updateTestPrice(id: string, price: number): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  database.prepare(`UPDATE test_prices SET price = ?, updatedAt = ? WHERE id = ?`).run(price, now, id);
}

export function addTestPrice(testName: string, price: number): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  database.prepare(`INSERT INTO test_prices (id, testName, price, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`).run(id, testName, price, now, now);
  return id;
}

export function deleteTestPrice(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM test_prices WHERE id = ?').run(id);
}

export function resetTestPricesToDefaults(): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM test_prices').run();
  loadDefaultTestPrices(database);
}

export function syncTemplatePrices(templateNames: string[]): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  // Complete price list matching all template names exactly
  const defaultTemplatePrices: Record<string, number> = {
    // Routine tests
    'Routine (UG, SG, BFFM, U S/A)': 5000,
    'Urine Analysis (U.G)': 5000,
    'Stool Analysis (S.G)': 5000,
    'Stool for reducing substance': 15000,
    // Hematology
    'CBC - WBC': 8000,
    'CBC - RBC': 8000,
    'CBC - PLT': 8000,
    'ESR': 8000,
    'PBP': 15000,
    'Retics count': 10000,
    'Sickling test': 15000,
    'ICT for malaria': 7000,
    // Clinical Chemistry
    'RBG': 6000,
    'B. Urea': 8000,
    'S. creatinine': 8000,
    'S. Uric acid': 8000,
    'S. Ca++': 8000,
    'Phosphorus (P)': 8000,
    'K+ & Na+': 16000,
    'RFT + e': 35000,
    'LFT + e': 35000,
    'Lipid profile': 30000,
    'HbA1c': 15000,
    'Other chemistry': 8000,
    'Troponin': 50000,
    'D. Dimer': 50000,
    // Serology
    'Serum HCG': 8000,
    'FOB (occult blood)': 15000,
    'TORCH': 65000,
    'CRP (Q)': 20000,
    'ASO': 35000,
    'Rh Factor': 35000,
    // ICT / Virology tests
    'ICT for HBV': 8000,
    'ICT for HCV': 8000,
    'ICT for HIV': 8000,
    'ICT for HAV': 8000,
    'ICT for syphilis': 15000,
    'ICT for H. pylori (serum)': 15000,
    'ICT for H. pylori (Stool)': 15000,
    // Hormones
    'TSH': 20000,
    'TT3': 20000,
    'TT4': 20000,
    'FT3': 20000,
    'FT4': 20000,
    'FSH': 20000,
    'LH': 20000,
    'PRL': 20000,
    'BHCG (Quantitative)': 40000,
    'Testosterone': 50000,
    'PSA': 50000,
    'FPSA': 50000,
    'A.M.H': 45000,
    // Vitamins
    'Vit D': 50000,
    'B12': 50000,
    // Tumor markers
    'CA 125': 65000,
    'Ca19 - 9': 65000,
    // Microbiology
    'Culture': 35000,
    'Dengue virus': 45000,
    'Typhoid': 10000,
    'Brucella': 10000,
    // Coagulation
    'INR': 8000,
    'PTT': 8000,
    'Clotting time, bleeding time': 10000,
    // Other
    'Semen analysis': 65000,
    'Digital Pregnancy Test': 8000,
  };

  for (const name of templateNames) {
    const existing = database.prepare('SELECT id FROM test_prices WHERE LOWER(testName) = LOWER(?)').get(name);
    if (!existing) {
      const price = defaultTemplatePrices[name] || 10000;
      database.prepare(`INSERT INTO test_prices (id, testName, price, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`).run(crypto.randomUUID(), name, price, now, now);
    }
  }
}


// ============================================
// Default Test Prices
// ============================================

function loadDefaultTestPrices(database: Database.Database): void {
  const priceCount = database.prepare('SELECT COUNT(*) as count FROM test_prices').get() as { count: number };
  if (priceCount.count > 0) return;

  console.log('Loading default test prices...');
  
  const defaultPrices: Array<{ testName: string; price: number }> = [
    // Your exact price list
    { testName: 'Routine (UG, SG, BFFM, U S/A)', price: 5000 },
    { testName: 'Stool for reducing substance', price: 15000 },
    { testName: 'CBC', price: 8000 },
    { testName: 'PBP', price: 15000 },
    { testName: 'ESR', price: 8000 },
    { testName: 'Retics count', price: 10000 },
    { testName: 'Sickling test', price: 15000 },
    { testName: 'RFT + e', price: 35000 },
    { testName: 'LFT + e', price: 35000 },
    { testName: 'RBG', price: 6000 },
    { testName: 'B. Urea', price: 8000 },
    { testName: 'S. creatinine', price: 8000 },
    { testName: 'S. Uric acid', price: 8000 },
    { testName: 'S. Ca++', price: 8000 },
    { testName: 'Phosphorus (P)', price: 8000 },
    { testName: 'Other chemistry', price: 8000 },
    { testName: 'K+ & Na+', price: 16000 },
    { testName: 'Serum HCG', price: 8000 },
    { testName: 'ICT for HBV', price: 8000 },
    { testName: 'ICT for HCV', price: 8000 },
    { testName: 'ICT for HIV', price: 8000 },
    { testName: 'ICT for HAV', price: 8000 }, // Corrected from 000 to 8000
    { testName: 'ICT for syphilis', price: 15000 },
    { testName: 'ICT for malaria', price: 7000 },
    { testName: 'ICT for H. pylori (serum)', price: 15000 },
    { testName: 'ICT for H. pylori (Stool)', price: 15000 },
    { testName: 'FOB (occult blood)', price: 15000 },
    { testName: 'TORCH', price: 65000 },
    { testName: 'HbA1c', price: 15000 },
    { testName: 'CRP(Q)', price: 20000 },
    { testName: 'Troponin', price: 50000 },
    { testName: 'TSH', price: 20000 },
    { testName: 'TT3', price: 20000 },
    { testName: 'TT4', price: 20000 },
    { testName: 'FT3', price: 20000 },
    { testName: 'FT4', price: 20000 },
    { testName: 'FSH', price: 20000 },
    { testName: 'LH', price: 20000 },
    { testName: 'PRL', price: 20000 },
    { testName: 'BHCG', price: 40000 },
    { testName: 'Testosterone', price: 50000 },
    { testName: 'PSA', price: 50000 },
    { testName: 'FPSA', price: 50000 },
    { testName: 'ASO', price: 35000 },
    { testName: 'Rh Factor', price: 35000 },
    { testName: 'Vit D', price: 50000 },
    { testName: 'B12', price: 50000 },
    { testName: 'CA 125', price: 65000 },
    { testName: 'Ca19-9', price: 65000 },
    { testName: 'Semen analysis', price: 65000 },
    { testName: 'Culture', price: 35000 },
    { testName: 'Dengue virus', price: 45000 },
    { testName: 'A.M.H', price: 45000 },
    { testName: 'D.Dimer', price: 50000 },
    { testName: 'INR', price: 8000 },
    { testName: 'PTT', price: 8000 },
    { testName: 'Clotting time, bleeding time', price: 10000 },
    { testName: 'Lipid profile', price: 30000 },
    { testName: 'Typhoid', price: 10000 },
    { testName: 'Brucella', price: 10000 },
  ];

  const now = new Date().toISOString();
  const stmt = database.prepare(`INSERT INTO test_prices (id, testName, price, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`);

  for (const item of defaultPrices) {
    stmt.run(crypto.randomUUID(), item.testName, item.price, now, now);
  }
  console.log(`Loaded ${defaultPrices.length} default test prices.`);
}

// ============================================
// Enhanced Transaction Operations
// ============================================

export function createEnhancedTransaction(transaction: Omit<EnhancedTransaction, 'id' | 'createdAt' | 'updatedAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO transactions (
      id, reportId, labCode, patientName, testName, testPrice, hasMissingPrice, 
      dateTime, discount, paymentMethod, finalAmount, notes, createdAt, updatedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, transaction.reportId, transaction.labCode, transaction.patientName, 
    transaction.testName, transaction.testPrice, transaction.hasMissingPrice ? 1 : 0, 
    transaction.dateTime, transaction.discount, transaction.paymentMethod, 
    transaction.finalAmount, transaction.notes, now, now
  );

  return id;
}

export function updateEnhancedTransaction(id: string, updates: Partial<EnhancedTransaction>): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const fields = [];
  const values = [];
  
  if (updates.testPrice !== undefined) {
    fields.push('testPrice = ?');
    values.push(updates.testPrice);
  }
  if (updates.discount !== undefined) {
    fields.push('discount = ?');
    values.push(updates.discount);
  }
  if (updates.paymentMethod !== undefined) {
    fields.push('paymentMethod = ?');
    values.push(updates.paymentMethod);
  }
  if (updates.finalAmount !== undefined) {
    fields.push('finalAmount = ?');
    values.push(updates.finalAmount);
  }
  if (updates.notes !== undefined) {
    fields.push('notes = ?');
    values.push(updates.notes);
  }
  
  fields.push('updatedAt = ?');
  values.push(now, id);
  
  database.prepare(`UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`).run(...values);
}

// ============================================
// Account Balance Operations
// ============================================

export function getAccountBalances(): AccountBalance {
  const database = initializeDatabase();
  const cashRow = database.prepare('SELECT balance, updatedAt FROM accounts WHERE id = ?').get('cash') as { balance: number; updatedAt: string } | undefined;
  const bankRow = database.prepare('SELECT balance, updatedAt FROM accounts WHERE id = ?').get('bank') as { balance: number; updatedAt: string } | undefined;
  
  return {
    cash: cashRow?.balance || 0,
    bank: bankRow?.balance || 0,
    lastUpdated: (cashRow?.updatedAt && bankRow?.updatedAt)
      ? (cashRow.updatedAt > bankRow.updatedAt ? cashRow.updatedAt : bankRow.updatedAt)
      : (cashRow?.updatedAt || bankRow?.updatedAt || new Date().toISOString()),
  };
}

export function updateAccountBalance(account: 'cash' | 'bank', amount: number, type: 'credit' | 'debit'): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const currentBalance = database.prepare('SELECT balance FROM accounts WHERE id = ?').get(account) as { balance: number } | undefined;
  const newBalance = (currentBalance?.balance || 0) + (type === 'credit' ? amount : -amount);
  
  database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?').run(newBalance, now, account);
}

// ============================================
// Expense Operations
// ============================================

export function createExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO expenses (id, amount, category, date, notes, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, expense.amount, expense.category, expense.date, expense.notes, now, now);

  return id;
}

export function getExpenses(filter?: DateFilter): Expense[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM expenses WHERE 1=1';
  const params: string[] = [];

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY date DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string; amount: number; category: string; date: string; notes: string | null; createdAt: string; updatedAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    amount: row.amount,
    category: row.category,
    date: row.date,
    notes: row.notes || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export function updateExpense(id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const fields = [];
  const values = [];
  
  if (updates.amount !== undefined) {
    fields.push('amount = ?');
    values.push(updates.amount);
  }
  if (updates.category !== undefined) {
    fields.push('category = ?');
    values.push(updates.category);
  }
  if (updates.date !== undefined) {
    fields.push('date = ?');
    values.push(updates.date);
  }
  if (updates.notes !== undefined) {
    fields.push('notes = ?');
    values.push(updates.notes);
  }
  
  fields.push('updatedAt = ?');
  values.push(now, id);
  
  database.prepare(`UPDATE expenses SET ${fields.join(', ')} WHERE id = ?`).run(...values);
}

export function deleteExpense(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM expenses WHERE id = ?').run(id);
}

export function getTotalExpenses(filter?: DateFilter): number {
  const expenses = getExpenses(filter);
  return expenses.reduce((sum, expense) => sum + expense.amount, 0);
}

// ============================================
// Purchase Operations
// ============================================

export function createPurchase(purchase: Omit<Purchase, 'id' | 'createdAt' | 'updatedAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO purchases (id, itemName, amount, date, notes, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, purchase.itemName, purchase.amount, purchase.date, purchase.notes, now, now);

  return id;
}

export function getPurchases(filter?: DateFilter): Purchase[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM purchases WHERE 1=1';
  const params: string[] = [];

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY date DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string; itemName: string; amount: number; date: string; notes: string | null; createdAt: string; updatedAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    itemName: row.itemName,
    amount: row.amount,
    date: row.date,
    notes: row.notes || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export function updatePurchase(id: string, updates: Partial<Omit<Purchase, 'id' | 'createdAt'>>): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const fields = [];
  const values = [];
  
  if (updates.itemName !== undefined) {
    fields.push('itemName = ?');
    values.push(updates.itemName);
  }
  if (updates.amount !== undefined) {
    fields.push('amount = ?');
    values.push(updates.amount);
  }
  if (updates.date !== undefined) {
    fields.push('date = ?');
    values.push(updates.date);
  }
  if (updates.notes !== undefined) {
    fields.push('notes = ?');
    values.push(updates.notes);
  }
  
  fields.push('updatedAt = ?');
  values.push(now, id);
  
  database.prepare(`UPDATE purchases SET ${fields.join(', ')} WHERE id = ?`).run(...values);
}

export function deletePurchase(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM purchases WHERE id = ?').run(id);
}

export function getTotalPurchases(filter?: DateFilter): number {
  const purchases = getPurchases(filter);
  return purchases.reduce((sum, purchase) => sum + purchase.amount, 0);
}

// ============================================
// Fixed Expense Operations
// ============================================

export function createFixedExpense(fixedExpense: Omit<FixedExpense, 'id' | 'createdAt' | 'updatedAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO fixed_expenses (id, title, monthlyAmount, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, fixedExpense.title, fixedExpense.monthlyAmount, now, now);

  return id;
}

export function getFixedExpenses(): FixedExpense[] {
  const database = initializeDatabase();
  const rows = database.prepare('SELECT * FROM fixed_expenses ORDER BY title').all() as Array<{
    id: string; title: string; monthlyAmount: number; createdAt: string; updatedAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    title: row.title,
    monthlyAmount: row.monthlyAmount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export function updateFixedExpense(id: string, updates: Partial<Omit<FixedExpense, 'id' | 'createdAt'>>): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const fields = [];
  const values = [];
  
  if (updates.title !== undefined) {
    fields.push('title = ?');
    values.push(updates.title);
  }
  if (updates.monthlyAmount !== undefined) {
    fields.push('monthlyAmount = ?');
    values.push(updates.monthlyAmount);
  }
  
  fields.push('updatedAt = ?');
  values.push(now, id);
  
  database.prepare(`UPDATE fixed_expenses SET ${fields.join(', ')} WHERE id = ?`).run(...values);
}

export function deleteFixedExpense(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM fixed_expenses WHERE id = ?').run(id);
}

export function createFixedExpensePayment(payment: Omit<FixedExpensePayment, 'id' | 'createdAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO fixed_expense_payments (id, fixedExpenseId, amount, month, date, notes, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, payment.fixedExpenseId, payment.amount, payment.month, payment.date, payment.notes, now);

  return id;
}

export function getFixedExpensePayments(fixedExpenseId?: string, filter?: DateFilter): FixedExpensePayment[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM fixed_expense_payments WHERE 1=1';
  const params: string[] = [];

  if (fixedExpenseId) {
    query += ' AND fixedExpenseId = ?';
    params.push(fixedExpenseId);
  }

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY date DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string; fixedExpenseId: string; amount: number; month: string; date: string; notes: string | null; createdAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    fixedExpenseId: row.fixedExpenseId,
    amount: row.amount,
    month: row.month,
    date: row.date,
    notes: row.notes || undefined,
    createdAt: row.createdAt,
  }));
}

// ============================================
// Payroll Operations
// ============================================

export function createPayrollEmployee(employee: Omit<PayrollEmployee, 'id' | 'createdAt' | 'updatedAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO payroll (id, employeeName, monthlySalary, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, employee.employeeName, employee.monthlySalary, now, now);

  return id;
}

export function getPayrollEmployees(): PayrollEmployee[] {
  const database = initializeDatabase();
  const rows = database.prepare('SELECT * FROM payroll ORDER BY employeeName').all() as Array<{
    id: string; employeeName: string; monthlySalary: number; createdAt: string; updatedAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    employeeName: row.employeeName,
    monthlySalary: row.monthlySalary,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export function updatePayrollEmployee(id: string, updates: Partial<Omit<PayrollEmployee, 'id' | 'createdAt'>>): void {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  
  const fields = [];
  const values = [];
  
  if (updates.employeeName !== undefined) {
    fields.push('employeeName = ?');
    values.push(updates.employeeName);
  }
  if (updates.monthlySalary !== undefined) {
    fields.push('monthlySalary = ?');
    values.push(updates.monthlySalary);
  }
  
  fields.push('updatedAt = ?');
  values.push(now, id);
  
  database.prepare(`UPDATE payroll SET ${fields.join(', ')} WHERE id = ?`).run(...values);
}

export function deletePayrollEmployee(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM payroll WHERE id = ?').run(id);
}

export function createPayrollPayment(payment: Omit<PayrollPayment, 'id' | 'createdAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO payroll_payments (id, payrollId, amount, month, date, notes, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, payment.payrollId, payment.amount, payment.month, payment.date, payment.notes, now);

  return id;
}

export function getPayrollPayments(payrollId?: string, filter?: DateFilter): PayrollPayment[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM payroll_payments WHERE 1=1';
  const params: string[] = [];

  if (payrollId) {
    query += ' AND payrollId = ?';
    params.push(payrollId);
  }

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY date DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string; payrollId: string; amount: number; month: string; date: string; notes: string | null; createdAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    payrollId: row.payrollId,
    amount: row.amount,
    month: row.month,
    date: row.date,
    notes: row.notes || undefined,
    createdAt: row.createdAt,
  }));
}

export function getTotalPayroll(filter?: DateFilter): number {
  const payments = getPayrollPayments(undefined, filter);
  return payments.reduce((sum, payment) => sum + payment.amount, 0);
}

// ============================================
// Unified Transaction Operations
// ============================================

export function createUnifiedTransaction(transaction: Omit<UnifiedTransaction, 'id' | 'createdAt' | 'updatedAt'>): string {
  const database = initializeDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  database.prepare(`
    INSERT INTO unified_transactions (
      id, type, amount, category, date, account, referenceId, description, notes, createdAt, updatedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, transaction.type, transaction.amount, transaction.category, transaction.date,
    transaction.account, transaction.referenceId, transaction.description, transaction.notes, now, now
  );

  return id;
}

export function getUnifiedTransactions(filter?: DateFilter): UnifiedTransaction[] {
  const database = initializeDatabase();
  
  let query = 'SELECT * FROM unified_transactions WHERE 1=1';
  const params: string[] = [];

  if (filter) {
    const { startDate, endDate } = getDateRange(filter);
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
  }

  query += ' ORDER BY date DESC';

  const rows = database.prepare(query).all(...params) as Array<{
    id: string; type: string; amount: number; category: string | null; date: string; account: string;
    referenceId: string | null; description: string; notes: string | null; createdAt: string; updatedAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    type: row.type as UnifiedTransaction['type'],
    amount: row.amount,
    category: row.category || undefined,
    date: row.date,
    account: row.account as 'cash' | 'bank',
    referenceId: row.referenceId || undefined,
    description: row.description,
    notes: row.notes || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

// ============================================
// Profit Calculation Operations
// ============================================

export function calculateProfit(filter: DateFilter, settings: ProfitSettings): ProfitCalculation {
  const totalRevenue = getFinancialSummary(filter).totalRevenue;
  let totalExpenses = 0;
  let totalPurchases = 0;
  let totalPayroll = 0;
  let totalFixedExpenses = 0;

  if (settings.includeExpenses) {
    totalExpenses = getTotalExpenses(filter);
  }

  if (settings.includePurchases) {
    totalPurchases = getTotalPurchases(filter);
  }

  if (settings.includePayroll) {
    totalPayroll = getTotalPayroll(filter);
  }

  if (settings.includeFixedExpenses) {
    const fixedExpensePayments = getFixedExpensePayments(undefined, filter);
    totalFixedExpenses = fixedExpensePayments.reduce((sum, payment) => sum + payment.amount, 0);
  }

  const netProfit = totalRevenue - totalExpenses - totalPurchases - totalPayroll - totalFixedExpenses;

  return {
    totalRevenue,
    totalExpenses,
    totalPurchases,
    totalPayroll,
    totalFixedExpenses,
    netProfit,
    period: filter,
    includedCategories: settings.customCategories || [],
  };
}

// ============================================
// Export for backup/restore
// ============================================

export function getAllFinanceData(): { 
  transactions: Transaction[]; 
  testPrices: TestPrice[]; 
  financeSettings: FinanceSettings | null;
  expenses: Expense[];
  purchases: Purchase[];
  fixedExpenses: FixedExpense[];
  payrollEmployees: PayrollEmployee[];
  accountBalances: AccountBalance;
  unifiedTransactions: any[];
} {
  return { 
    transactions: getTransactions(), 
    testPrices: getTestPrices(), 
    financeSettings: getFinanceSettings(),
    expenses: getExpenses(),
    purchases: getPurchases(),
    fixedExpenses: getFixedExpenses(),
    payrollEmployees: getPayrollEmployees(),
    accountBalances: getAccountBalances(),
    unifiedTransactions: getAuditLog(10000), // All unified transactions
  };
}

// ============================================
// Audit and Data Integrity Functions
// ============================================

export function validateDataConsistency(): {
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
} {
  const database = initializeDatabase();
  const issues: string[] = [];
  
  try {
    // Check for missing timestamps
    const missingCreatedAt = database.prepare('SELECT COUNT(*) as count FROM transactions WHERE createdAt IS NULL').get() as { count: number };
    if (missingCreatedAt.count > 0) {
      issues.push(`${missingCreatedAt.count} transactions missing createdAt timestamp`);
    }
    
    const missingUpdatedAt = database.prepare('SELECT COUNT(*) as count FROM transactions WHERE updatedAt IS NULL').get() as { count: number };
    if (missingUpdatedAt.count > 0) {
      issues.push(`${missingUpdatedAt.count} transactions missing updatedAt timestamp`);
    }
    
    // Check for negative amounts
    const negativeTransactions = database.prepare('SELECT COUNT(*) as count FROM transactions WHERE testPrice < 0').get() as { count: number };
    if (negativeTransactions.count > 0) {
      issues.push(`${negativeTransactions.count} transactions with negative prices`);
    }
    
    const negativeExpenses = database.prepare('SELECT COUNT(*) as count FROM expenses WHERE amount < 0').get() as { count: number };
    if (negativeExpenses.count > 0) {
      issues.push(`${negativeExpenses.count} expenses with negative amounts`);
    }
    
    const negativePurchases = database.prepare('SELECT COUNT(*) as count FROM purchases WHERE amount < 0').get() as { count: number };
    if (negativePurchases.count > 0) {
      issues.push(`${negativePurchases.count} purchases with negative amounts`);
    }
    
    // Check for orphaned records
    const orphanedPayments = database.prepare(`
      SELECT COUNT(*) as count FROM fixed_expense_payments 
      WHERE fixedExpenseId NOT IN (SELECT id FROM fixed_expenses)
    `).get() as { count: number };
    if (orphanedPayments.count > 0) {
      issues.push(`${orphanedPayments.count} orphaned fixed expense payments`);
    }
    
    const orphanedPayrollPayments = database.prepare(`
      SELECT COUNT(*) as count FROM payroll_payments 
      WHERE payrollId NOT IN (SELECT id FROM payroll)
    `).get() as { count: number };
    if (orphanedPayrollPayments.count > 0) {
      issues.push(`${orphanedPayrollPayments.count} orphaned payroll payments`);
    }
    
    // Calculate summary
    const totalTransactions = database.prepare('SELECT COUNT(*) as count FROM transactions').get() as { count: number };
    const totalRevenue = database.prepare('SELECT COALESCE(SUM(testPrice), 0) as total FROM transactions').get() as { total: number };
    const totalExpenses = database.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM expenses').get() as { total: number };
    const totalPurchases = database.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM purchases').get() as { total: number };
    const totalPayroll = database.prepare('SELECT COALESCE(SUM(monthlySalary), 0) as total FROM payroll').get() as { total: number };
    
    const accountBalances = getAccountBalances();
    
    return {
      isValid: issues.length === 0,
      issues,
      summary: {
        totalTransactions: totalTransactions.count,
        totalRevenue: totalRevenue.total,
        totalExpenses: totalExpenses.total,
        totalPurchases: totalPurchases.total,
        totalPayroll: totalPayroll.total,
        accountBalances,
      },
    };
  } catch (error) {
    issues.push(`Database validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return {
      isValid: false,
      issues,
      summary: {
        totalTransactions: 0,
        totalRevenue: 0,
        totalExpenses: 0,
        totalPurchases: 0,
        totalPayroll: 0,
        accountBalances: { cash: 0, bank: 0, lastUpdated: new Date().toISOString() },
      },
    };
  }
}

export function fixMissingTimestamps(): { fixed: number; errors: string[] } {
  const database = initializeDatabase();
  const now = new Date().toISOString();
  const errors: string[] = [];
  let fixed = 0;
  
  try {
    // Fix missing createdAt timestamps
    const result1 = database.prepare('UPDATE transactions SET createdAt = ? WHERE createdAt IS NULL').run(now);
    fixed += result1.changes;
    
    // Fix missing updatedAt timestamps
    const result2 = database.prepare('UPDATE transactions SET updatedAt = ? WHERE updatedAt IS NULL').run(now);
    fixed += result2.changes;
    
    // Fix missing timestamps in other tables
    const tables = ['expenses', 'purchases', 'fixed_expenses', 'payroll', 'test_prices'];
    for (const table of tables) {
      try {
        const result3 = database.prepare(`UPDATE ${table} SET createdAt = ? WHERE createdAt IS NULL`).run(now);
        fixed += result3.changes;
        
        const result4 = database.prepare(`UPDATE ${table} SET updatedAt = ? WHERE updatedAt IS NULL`).run(now);
        fixed += result4.changes;
      } catch (error) {
        errors.push(`Error fixing timestamps in ${table}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  } catch (error) {
    errors.push(`Error fixing timestamps: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
  
  return { fixed, errors };
}

export function getAuditLog(limit: number = 100): Array<{
  table: string;
  recordId: string;
  action: string;
  timestamp: string;
  details: string;
}> {
  // This is a simplified audit log - in a real implementation, 
  // you would have a dedicated audit_log table that tracks all changes
  const database = initializeDatabase();
  const auditEntries: Array<{
    table: string;
    recordId: string;
    action: string;
    timestamp: string;
    details: string;
  }> = [];
  
  try {
    // Get recent transactions (as a proxy for audit log)
    const recentTransactions = database.prepare(`
      SELECT id, patientName, testName, testPrice, createdAt, updatedAt 
      FROM transactions 
      ORDER BY updatedAt DESC 
      LIMIT ?
    `).all(limit / 4) as Array<{
      id: string;
      patientName: string;
      testName: string;
      testPrice: number;
      createdAt: string;
      updatedAt: string;
    }>;
    
    recentTransactions.forEach(tx => {
      auditEntries.push({
        table: 'transactions',
        recordId: tx.id,
        action: tx.createdAt === tx.updatedAt ? 'CREATE' : 'UPDATE',
        timestamp: tx.updatedAt || tx.createdAt,
        details: `${tx.patientName} - ${tx.testName} - ${tx.testPrice}`,
      });
    });
    
    // Get recent expenses
    const recentExpenses = database.prepare(`
      SELECT id, category, amount, createdAt, updatedAt 
      FROM expenses 
      ORDER BY updatedAt DESC 
      LIMIT ?
    `).all(limit / 4) as Array<{
      id: string;
      category: string;
      amount: number;
      createdAt: string;
      updatedAt: string;
    }>;
    
    recentExpenses.forEach(exp => {
      auditEntries.push({
        table: 'expenses',
        recordId: exp.id,
        action: exp.createdAt === exp.updatedAt ? 'CREATE' : 'UPDATE',
        timestamp: exp.updatedAt || exp.createdAt,
        details: `${exp.category} - ${exp.amount}`,
      });
    });
    
    // Sort by timestamp descending
    auditEntries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    
    return auditEntries.slice(0, limit);
  } catch (error) {
    console.error('Error getting audit log:', error);
    return [];
  }
}

// ============================================
// Reset and Restore Operations
// ============================================

export function resetFinanceData(): void {
  const database = initializeDatabase();
  
  database.transaction(() => {
    // Clear all tables
    database.exec('DELETE FROM transactions');
    database.exec('DELETE FROM test_prices');
    database.exec('DELETE FROM finance_settings');
    database.exec('DELETE FROM expenses');
    database.exec('DELETE FROM purchases');
    database.exec('DELETE FROM fixed_expenses');
    database.exec('DELETE FROM fixed_expense_payments');
    database.exec('DELETE FROM payroll');
    database.exec('DELETE FROM payroll_payments');
    database.exec('DELETE FROM unified_transactions');

    // Reset account balances to zero (accounts table)
    const now = new Date().toISOString();
    database.prepare('UPDATE accounts SET balance = 0, updatedAt = ? WHERE id = ?').run(now, 'cash');
    database.prepare('UPDATE accounts SET balance = 0, updatedAt = ? WHERE id = ?').run(now, 'bank');

    // Restore default finance settings (PIN)
    const defaultPinHash = hashPassword('1234');
    const defaultAdminHash = hashPassword('admin123');
    database.prepare(`
      INSERT INTO finance_settings (id, pinHash, adminOverrideHash, createdAt, updatedAt)
      VALUES (1, ?, ?, ?, ?)
    `).run(defaultPinHash, defaultAdminHash, now, now);

    // Reload default test prices
    loadDefaultTestPrices(database);
  })();
}

export function restoreFinanceData(data: {
  transactions: any[];
  testPrices: any[];
  financeSettings: any;
  expenses: any[];
  purchases: any[];
  fixedExpenses: any[];
  payrollEmployees: any[];
  accountBalances: any;
  unifiedTransactions?: any[];
}): void {
  const database = initializeDatabase();
  
  database.transaction(() => {
    // 1. Clear existing data
    resetFinanceData();
    
    // 2. Restore transactions
    const txStmt = database.prepare(`
      INSERT INTO transactions (
        id, reportId, labCode, patientName, testName, testPrice, hasMissingPrice, 
        dateTime, discount, paymentMethod, finalAmount, notes, tests, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    for (const tx of data.transactions) {
      txStmt.run(
        tx.id, tx.reportId, tx.labCode, tx.patientName, tx.testName, tx.testPrice, 
        tx.hasMissingPrice ? 1 : 0, tx.dateTime, tx.discount || 0, tx.paymentMethod || 'cash', 
        tx.finalAmount || tx.testPrice, tx.notes, tx.tests || null, tx.createdAt, tx.updatedAt || tx.createdAt
      );
    }
    
    // 3. Restore test prices
    const priceStmt = database.prepare(`
      INSERT INTO test_prices (id, testName, price, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const p of data.testPrices) {
      priceStmt.run(p.id, p.testName, p.price, p.createdAt, p.updatedAt);
    }
    
    // 4. Restore expenses
    const expStmt = database.prepare(`
      INSERT INTO expenses (id, category, amount, date, notes, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of data.expenses) {
      expStmt.run(e.id, e.category, e.amount, e.date, e.notes, e.createdAt, e.updatedAt);
    }
    
    // 5. Restore purchases
    const purStmt = database.prepare(`
      INSERT INTO purchases (id, itemName, amount, date, notes, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of data.purchases) {
      purStmt.run(p.id, p.itemName, p.amount, p.date, p.notes, p.createdAt, p.updatedAt);
    }
    
    // 6. Restore payroll
    const payStmt = database.prepare(`
      INSERT INTO payroll (id, employeeName, monthlySalary, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const e of data.payrollEmployees) {
      payStmt.run(e.id, e.employeeName, e.monthlySalary, e.createdAt, e.updatedAt);
    }
    
    // 7. Restore account balances
    if (data.accountBalances) {
      const now = data.accountBalances.lastUpdated || new Date().toISOString();
      database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?')
        .run(data.accountBalances.cash || 0, now, 'cash');
      database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?')
        .run(data.accountBalances.bank || 0, now, 'bank');
    }
    
    // 8. Restore unified transactions
    if (data.unifiedTransactions && Array.isArray(data.unifiedTransactions)) {
      const unifiedStmt = database.prepare(`
        INSERT INTO unified_transactions (
          id, type, amount, category, date, account, referenceId, description, notes, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const ut of data.unifiedTransactions) {
        unifiedStmt.run(
          ut.id, ut.type, ut.amount, ut.category, ut.date, ut.account, 
          ut.referenceId, ut.description, ut.notes || null, ut.createdAt
        );
      }
    }
  })();
}