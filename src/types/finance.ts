/**
 * Finance Module Types
 * 
 * Types for the Finance & Accounting module including
 * transactions, test prices, and financial reporting.
 */

// ============================================
// Transaction Types
// ============================================

export interface Transaction {
  id: string;
  reportId: string;
  labCode: number;
  patientName: string;
  testName: string; // Summary string e.g. "Test 1, Test 2..."
  testPrice: number; // Total price before discount
  hasMissingPrice: boolean;
  dateTime: string;
  createdAt: string;
  tests?: Array<{ name: string; price: number; hasMissingPrice: boolean }>;
}

// ============================================
// Test Price Types
// ============================================

export interface TestPrice {
  id: string;
  testName: string;
  price: number;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Finance Settings Types
// ============================================

export interface FinanceSettings {
  pinHash: string; // SHA-256 hash of PIN
  adminOverrideHash: string; // SHA-256 hash of admin override password
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Financial Report Types
// ============================================

export type DateFilterType = 'today' | 'last7days' | 'last30days' | 'custom';

export interface DateFilter {
  type: DateFilterType;
  startDate?: string;
  endDate?: string;
}

export interface FinancialSummary {
  totalRevenue: number;
  transactionCount: number;
  transactions: Transaction[];
  dateRange: {
    start: string;
    end: string;
  };
}

// ============================================
// Enhanced Transaction Types
// ============================================

export interface EnhancedTransaction extends Transaction {
  discount: number;
  paymentMethod: 'cash' | 'mobile';
  finalAmount: number;
  notes?: string;
  updatedAt: string;
}

// ============================================
// Expense Management Types
// ============================================

export interface Expense {
  id: string;
  amount: number;
  category: string;
  date: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Purchase Management Types
// ============================================

export interface Purchase {
  id: string;
  itemName: string;
  amount: number;
  date: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Fixed Expense Management Types
// ============================================

export interface FixedExpense {
  id: string;
  title: string;
  monthlyAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FixedExpensePayment {
  id: string;
  fixedExpenseId: string;
  amount: number;
  month: string; // YYYY-MM
  date: string;
  notes?: string;
  createdAt: string;
}

// ============================================
// Payroll Management Types
// ============================================

export interface PayrollEmployee {
  id: string;
  employeeName: string;
  monthlySalary: number;
  createdAt: string;
  updatedAt: string;
}

export interface PayrollPayment {
  id: string;
  payrollId: string;
  amount: number;
  month: string; // YYYY-MM
  date: string;
  notes?: string;
  createdAt: string;
}

// ============================================
// Account Management Types
// ============================================

export interface AccountBalance {
  cash: number;
  bank: number;
  lastUpdated: string;
}

export interface AccountTransaction {
  account: 'cash' | 'bank';
  amount: number;
  type: 'credit' | 'debit';
  description: string;
}

// ============================================
// Unified Transaction System Types
// ============================================

export interface UnifiedTransaction {
  id: string;
  type: 'revenue' | 'expense' | 'purchase' | 'payroll' | 'fixed_expense';
  amount: number;
  category?: string;
  date: string;
  account: 'cash' | 'bank';
  referenceId?: string;
  description: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Profit Calculation Types
// ============================================

export interface ProfitCalculation {
  totalRevenue: number;
  totalExpenses: number;
  totalPurchases: number;
  totalPayroll: number;
  totalFixedExpenses: number;
  netProfit: number;
  period: DateFilter;
  includedCategories: string[];
}

export interface ProfitSettings {
  includeExpenses: boolean;
  includePurchases: boolean;
  includePayroll: boolean;
  includeFixedExpenses: boolean;
  customCategories?: string[];
}

// ============================================
// Payment Modal Types
// ============================================

export interface PaymentData {
  paymentMethod: 'cash' | 'mobile';
  discount: number;
  finalAmount: number;
  notes?: string;
}

export interface TestForPayment {
  name: string;
  price: number;
  hasMissingPrice: boolean;
}

// ============================================
// Export Report Types
// ============================================

export interface ExportOptions {
  format: 'pdf' | 'excel';
  includeDetails: boolean;
  dateFilter: DateFilter;
}
