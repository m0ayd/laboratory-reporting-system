/**
 * Finance IPC Handlers
 * 
 * Handles all finance-related IPC operations from the renderer process.
 */

import { ipcMain, BrowserWindow, dialog } from 'electron';
import * as financeDb from '../services/finance-database';
import AccountManager from '../services/account-manager';
import ProfitCalculator from '../services/profit-calculator';
import type { 
  DateFilter, 
  TestPrice, 
  Transaction, 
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
} from '../../src/types/finance';
import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs';
import { app } from 'electron';

/**
 * Registers all finance-related IPC handlers.
 */
export function registerFinanceHandlers(): void {
  // ============================================
  // PIN/Security Handlers
  // ============================================

  ipcMain.handle('finance:verifyPin', async (_event, pin: string): Promise<boolean> => {
    return financeDb.verifyPin(pin);
  });

  ipcMain.handle('finance:verifyAdminOverride', async (_event, password: string): Promise<boolean> => {
    return financeDb.verifyAdminOverride(password);
  });

  ipcMain.handle('finance:updatePin', async (_event, newPin: string): Promise<void> => {
    financeDb.updatePin(newPin);
  });

  ipcMain.handle('finance:resetPinWithAdmin', async (_event, adminPassword: string, newPin: string): Promise<boolean> => {
    return financeDb.resetPinWithAdmin(adminPassword, newPin);
  });

  ipcMain.handle('finance:updateAdminOverride', async (_event, newPassword: string): Promise<void> => {
    financeDb.updateAdminOverride(newPassword);
  });

  // ============================================
  // Transaction Handlers
  // ============================================

  ipcMain.handle('finance:getTransactions', async (_event, filter?: DateFilter): Promise<Transaction[]> => {
    return financeDb.getTransactions(filter);
  });

  ipcMain.handle('finance:getFinancialSummary', async (_event, filter: DateFilter) => {
    return financeDb.getFinancialSummary(filter);
  });

  ipcMain.handle('finance:createTransaction', async (_event, transaction: Omit<Transaction, 'id' | 'createdAt'>): Promise<string> => {
    return financeDb.createTransaction(transaction);
  });

  ipcMain.handle('finance:createTransactionsForReport', async (
    _event,
    reportId: string,
    labCode: number,
    patientName: string,
    tests: Array<{ testName: string; price: number; hasMissingPrice: boolean }>,
    paymentData?: PaymentData
  ): Promise<void> => {
    financeDb.createTransactionsForReport(reportId, labCode, patientName, tests, paymentData);
  });

  // Enhanced transaction handlers
  ipcMain.handle('finance:getEnhancedTransactions', async (_event, filter?: DateFilter): Promise<EnhancedTransaction[]> => {
    return financeDb.getEnhancedTransactions(filter);
  });

  ipcMain.handle('finance:createEnhancedTransaction', async (_event, transaction: Omit<EnhancedTransaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    return financeDb.createEnhancedTransaction(transaction);
  });

  ipcMain.handle('finance:updateEnhancedTransaction', async (_event, id: string, updates: Partial<EnhancedTransaction>): Promise<void> => {
    financeDb.updateEnhancedTransaction(id, updates);
  });

  // ============================================
  // Account Balance Handlers
  // ============================================

  ipcMain.handle('finance:getAccountBalances', async (): Promise<AccountBalance> => {
    return AccountManager.getBalances();
  });

  ipcMain.handle('finance:updateAccountBalance', async (_event, account: 'cash' | 'bank', amount: number, type: 'credit' | 'debit'): Promise<void> => {
    AccountManager.updateBalance(account, amount, type, `Manual ${type} adjustment`);
  });

  ipcMain.handle('finance:transferBetweenAccounts', async (
    _event, 
    fromAccount: 'cash' | 'bank', 
    toAccount: 'cash' | 'bank', 
    amount: number, 
    description: string, 
    notes?: string
  ): Promise<void> => {
    AccountManager.transferBetweenAccounts(fromAccount, toAccount, amount, description, notes);
  });

  ipcMain.handle('finance:reconcileBalances', async (): Promise<{ 
    before: AccountBalance; 
    after: AccountBalance; 
    differences: { cash: number; bank: number } 
  }> => {
    return AccountManager.reconcileBalances();
  });

  ipcMain.handle('finance:getAccountHistory', async (
    _event, 
    account?: 'cash' | 'bank', 
    limit?: number
  ): Promise<UnifiedTransaction[]> => {
    return AccountManager.getAccountHistory(account, limit);
  });

  ipcMain.handle('finance:validateBalanceIntegrity', async (): Promise<{
    isValid: boolean;
    errors: string[];
    suggestions: string[];
  }> => {
    return AccountManager.validateBalanceIntegrity();
  });

  // ============================================
  // Expense Handlers
  // ============================================

  ipcMain.handle('finance:createExpense', async (_event, expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    return financeDb.createExpense(expense);
  });

  ipcMain.handle('finance:getExpenses', async (_event, filter?: DateFilter): Promise<Expense[]> => {
    return financeDb.getExpenses(filter);
  });

  ipcMain.handle('finance:updateExpense', async (_event, id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>): Promise<void> => {
    financeDb.updateExpense(id, updates);
  });

  ipcMain.handle('finance:deleteExpense', async (_event, id: string): Promise<void> => {
    financeDb.deleteExpense(id);
  });

  ipcMain.handle('finance:getTotalExpenses', async (_event, filter?: DateFilter): Promise<number> => {
    return financeDb.getTotalExpenses(filter);
  });

  // ============================================
  // Purchase Handlers
  // ============================================

  ipcMain.handle('finance:createPurchase', async (_event, purchase: Omit<Purchase, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    return financeDb.createPurchase(purchase);
  });

  ipcMain.handle('finance:getPurchases', async (_event, filter?: DateFilter): Promise<Purchase[]> => {
    return financeDb.getPurchases(filter);
  });

  ipcMain.handle('finance:updatePurchase', async (_event, id: string, updates: Partial<Omit<Purchase, 'id' | 'createdAt'>>): Promise<void> => {
    financeDb.updatePurchase(id, updates);
  });

  ipcMain.handle('finance:deletePurchase', async (_event, id: string): Promise<void> => {
    financeDb.deletePurchase(id);
  });

  ipcMain.handle('finance:getTotalPurchases', async (_event, filter?: DateFilter): Promise<number> => {
    return financeDb.getTotalPurchases(filter);
  });

  // ============================================
  // Fixed Expense Handlers
  // ============================================

  ipcMain.handle('finance:createFixedExpense', async (_event, fixedExpense: Omit<FixedExpense, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    return financeDb.createFixedExpense(fixedExpense);
  });

  ipcMain.handle('finance:getFixedExpenses', async (): Promise<FixedExpense[]> => {
    return financeDb.getFixedExpenses();
  });

  ipcMain.handle('finance:updateFixedExpense', async (_event, id: string, updates: Partial<Omit<FixedExpense, 'id' | 'createdAt'>>): Promise<void> => {
    financeDb.updateFixedExpense(id, updates);
  });

  ipcMain.handle('finance:deleteFixedExpense', async (_event, id: string): Promise<void> => {
    financeDb.deleteFixedExpense(id);
  });

  ipcMain.handle('finance:createFixedExpensePayment', async (_event, payment: Omit<FixedExpensePayment, 'id' | 'createdAt'>): Promise<string> => {
    return financeDb.createFixedExpensePayment(payment);
  });

  ipcMain.handle('finance:getFixedExpensePayments', async (_event, fixedExpenseId?: string, filter?: DateFilter): Promise<FixedExpensePayment[]> => {
    return financeDb.getFixedExpensePayments(fixedExpenseId, filter);
  });

  // ============================================
  // Payroll Handlers
  // ============================================

  ipcMain.handle('finance:createPayrollEmployee', async (_event, employee: Omit<PayrollEmployee, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    return financeDb.createPayrollEmployee(employee);
  });

  ipcMain.handle('finance:getPayrollEmployees', async (): Promise<PayrollEmployee[]> => {
    return financeDb.getPayrollEmployees();
  });

  ipcMain.handle('finance:updatePayrollEmployee', async (_event, id: string, updates: Partial<Omit<PayrollEmployee, 'id' | 'createdAt'>>): Promise<void> => {
    financeDb.updatePayrollEmployee(id, updates);
  });

  ipcMain.handle('finance:deletePayrollEmployee', async (_event, id: string): Promise<void> => {
    financeDb.deletePayrollEmployee(id);
  });

  ipcMain.handle('finance:createPayrollPayment', async (_event, payment: Omit<PayrollPayment, 'id' | 'createdAt'>): Promise<string> => {
    return financeDb.createPayrollPayment(payment);
  });

  ipcMain.handle('finance:getPayrollPayments', async (_event, payrollId?: string, filter?: DateFilter): Promise<PayrollPayment[]> => {
    return financeDb.getPayrollPayments(payrollId, filter);
  });

  ipcMain.handle('finance:getTotalPayroll', async (_event, filter?: DateFilter): Promise<number> => {
    return financeDb.getTotalPayroll(filter);
  });

  // ============================================
  // Unified Transaction Handlers
  // ============================================

  ipcMain.handle('finance:createUnifiedTransaction', async (_event, transaction: Omit<UnifiedTransaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    return financeDb.createUnifiedTransaction(transaction);
  });

  ipcMain.handle('finance:getUnifiedTransactions', async (_event, filter?: DateFilter): Promise<UnifiedTransaction[]> => {
    return financeDb.getUnifiedTransactions(filter);
  });

  // ============================================
  // Profit Calculation Handlers
  // ============================================

  ipcMain.handle('finance:calculateProfit', async (_event, filter: DateFilter, settings: ProfitSettings): Promise<ProfitCalculation> => {
    return ProfitCalculator.calculateProfit(filter, settings);
  });

  ipcMain.handle('finance:calculateDailyProfit', async (_event, date: string, settings: ProfitSettings): Promise<ProfitCalculation> => {
    return ProfitCalculator.calculateDailyProfit(date, settings);
  });

  ipcMain.handle('finance:calculateMonthlyProfit', async (_event, year: number, month: number, settings: ProfitSettings): Promise<ProfitCalculation> => {
    return ProfitCalculator.calculateMonthlyProfit(year, month, settings);
  });

  ipcMain.handle('finance:calculateCurrentMonthProfit', async (_event, settings: ProfitSettings): Promise<ProfitCalculation> => {
    return ProfitCalculator.calculateCurrentMonthProfit(settings);
  });

  ipcMain.handle('finance:calculateLast30DaysProfit', async (_event, settings: ProfitSettings): Promise<ProfitCalculation> => {
    return ProfitCalculator.calculateLast30DaysProfit(settings);
  });

  ipcMain.handle('finance:calculateProfitTrends', async (
    _event, 
    periods: Array<{ label: string; filter: DateFilter }>, 
    settings: ProfitSettings
  ): Promise<Array<ProfitCalculation & { label: string }>> => {
    return ProfitCalculator.calculateProfitTrends(periods, settings);
  });

  ipcMain.handle('finance:calculateMonthlyTrends', async (_event, monthsBack: number, settings: ProfitSettings): Promise<Array<ProfitCalculation & { label: string }>> => {
    return ProfitCalculator.calculateMonthlyTrends(monthsBack, settings);
  });

  ipcMain.handle('finance:getProfitSummary', async (_event, filter: DateFilter, settings: ProfitSettings): Promise<{
    profit: ProfitCalculation;
    profitMargin: number;
    breakEvenPoint: number;
    isProfit: boolean;
    profitPerDay: number;
  }> => {
    return ProfitCalculator.getProfitSummary(filter, settings);
  });

  ipcMain.handle('finance:compareProfitPeriods', async (
    _event, 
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
  }> => {
    return ProfitCalculator.compareProfitPeriods(period1, period2, settings);
  });

  ipcMain.handle('finance:getExpenseBreakdown', async (_event, filter: DateFilter): Promise<{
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
  }> => {
    return ProfitCalculator.getExpenseBreakdown(filter);
  });

  ipcMain.handle('finance:validateProfitSettings', async (_event, settings: ProfitSettings): Promise<{
    isValid: boolean;
    errors: string[];
    warnings: string[];
  }> => {
    return ProfitCalculator.validateSettings(settings);
  });

  ipcMain.handle('finance:getDefaultProfitSettings', async (): Promise<ProfitSettings> => {
    return ProfitCalculator.getDefaultSettings();
  });

  ipcMain.handle('finance:recalculateAllProfit', async (_event, settings: ProfitSettings): Promise<{
    today: ProfitCalculation;
    thisMonth: ProfitCalculation;
    last30Days: ProfitCalculation;
    monthlyTrends: Array<ProfitCalculation & { label: string }>;
  }> => {
    return ProfitCalculator.recalculateAll(settings);
  });

  // ============================================
  // Test Price Handlers
  // ============================================

  ipcMain.handle('finance:getTestPrices', async (): Promise<TestPrice[]> => {
    return financeDb.getTestPrices();
  });

  ipcMain.handle('finance:getTestPrice', async (_event, testName: string): Promise<number> => {
    return financeDb.getTestPrice(testName);
  });

  ipcMain.handle('finance:updateTestPrice', async (_event, id: string, price: number): Promise<void> => {
    financeDb.updateTestPrice(id, price);
  });

  ipcMain.handle('finance:addTestPrice', async (_event, testName: string, price: number): Promise<string> => {
    return financeDb.addTestPrice(testName, price);
  });

  ipcMain.handle('finance:deleteTestPrice', async (_event, id: string): Promise<void> => {
    financeDb.deleteTestPrice(id);
  });

  // Update transaction price (for fixing missing prices)
  ipcMain.handle('finance:updateTransactionPrice', async (_event, transactionId: string, price: number): Promise<void> => {
    financeDb.updateTransactionPrice(transactionId, price);
  });

  // Get transactions with missing prices
  ipcMain.handle('finance:getTransactionsWithMissingPrices', async (): Promise<Transaction[]> => {
    return financeDb.getTransactionsWithMissingPrices();
  });

  // Get test names without configured prices
  ipcMain.handle('finance:getTestsWithoutPrices', async (): Promise<string[]> => {
    return financeDb.getTestsWithoutPrices();
  });

  // Get count of missing price transactions
  ipcMain.handle('finance:getMissingPriceCount', async (): Promise<number> => {
    return financeDb.getMissingPriceCount();
  });

  // Sync template prices
  ipcMain.handle('finance:syncTemplatePrices', async (_event, templateNames: string[]): Promise<void> => {
    financeDb.syncTemplatePrices(templateNames);
  });

  // Reset prices to defaults
  ipcMain.handle('finance:resetPricesToDefaults', async (): Promise<void> => {
    financeDb.resetTestPricesToDefaults();
  });

  // ============================================
  // Export Handlers
  // ============================================

  ipcMain.handle('finance:exportToExcel', async (_event, filter: DateFilter, lang: 'ar' | 'en' = 'ar'): Promise<{ success: boolean; filePath?: string; error?: string }> => {
    try {
      const summary = financeDb.getFinancialSummary(filter);
      const isAr = lang === 'ar';
      
      // ── Labels ──────────────────────────────────────────────────────────────
      const labels = {
        sheetName:       isAr ? 'التقرير المالي'        : 'Financial Report',
        title:           isAr ? 'التقرير المالي'        : 'Financial Report',
        dateRange:       isAr
          ? `نطاق التاريخ: ${summary.dateRange.start.split('T')[0]} إلى ${summary.dateRange.end.split('T')[0]}`
          : `Date Range: ${summary.dateRange.start.split('T')[0]} to ${summary.dateRange.end.split('T')[0]}`,
        totalRevenue:    isAr ? 'إجمالي الإيرادات:'    : 'Total Revenue:',
        totalTx:         isAr ? 'إجمالي المعاملات:'    : 'Total Transactions:',
        colDateTime:     isAr ? 'التاريخ/الوقت'        : 'Date/Time',
        colLabCode:      isAr ? 'كود المختبر'          : 'Lab Code',
        colPatient:      isAr ? 'اسم المريض'           : 'Patient Name',
        colTest:         isAr ? 'اسم الفحص'            : 'Tests',
        colOrigPrice:    isAr ? 'السعر الأصلي'         : 'Original Price',
        colDiscount:     isAr ? 'الخصم'                : 'Discount',
        colFinalPaid:    isAr ? 'المبلغ المدفوع'       : 'Final Paid',
        saveTitle:       isAr ? 'تصدير التقرير المالي' : 'Export Financial Report',
        defaultFileName: `financial-report-${new Date().toISOString().split('T')[0]}.xlsx`,
      };

      // Create workbook
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Laboratory Reporting System';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet(labels.sheetName);

      // RTL view for Arabic
      if (isAr) {
        worksheet.views = [{ rightToLeft: true }];
      }

      // Add title
      worksheet.mergeCells('A1:G1');
      const titleCell = worksheet.getCell('A1');
      titleCell.value = labels.title;
      titleCell.font = { size: 16, bold: true };
      titleCell.alignment = { horizontal: 'center' };

      // Add date range
      worksheet.mergeCells('A2:G2');
      const dateCell = worksheet.getCell('A2');
      dateCell.value = labels.dateRange;
      dateCell.alignment = { horizontal: 'center' };

      // Add summary
      worksheet.getCell('A4').value = labels.totalRevenue;
      worksheet.getCell('B4').value = summary.totalRevenue;
      worksheet.getCell('B4').numFmt = '#,##0';
      
      worksheet.getCell('A5').value = labels.totalTx;
      worksheet.getCell('B5').value = summary.transactionCount;

      // Add headers
      const headerRow = worksheet.addRow([
        labels.colDateTime, labels.colLabCode, labels.colPatient,
        labels.colTest, labels.colOrigPrice, labels.colDiscount, labels.colFinalPaid
      ]);
      headerRow.font = { bold: true };
      headerRow.eachCell(cell => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE0E0E0' }
        };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        cell.alignment = { horizontal: isAr ? 'right' : 'left' };
      });

      // Add data rows
      const dateLocale = isAr ? 'ar-EG' : 'en-US';
      for (const transaction of summary.transactions) {
        const enhancedTx = transaction as EnhancedTransaction;
        const row = worksheet.addRow([
          new Date(transaction.dateTime).toLocaleString(dateLocale),
          transaction.labCode,
          transaction.patientName,
          transaction.testName,
          transaction.testPrice,
          enhancedTx.discount || 0,
          enhancedTx.finalAmount || transaction.testPrice
        ]);
        row.getCell(5).numFmt = '#,##0';
        row.getCell(6).numFmt = '#,##0';
        row.getCell(7).numFmt = '#,##0';
        if (isAr) {
          row.eachCell(cell => { cell.alignment = { horizontal: 'right' }; });
        }
      }

      // Auto-fit columns
      worksheet.columns.forEach(column => {
        column.width = 22;
      });

      // Show save dialog
      const result = await dialog.showSaveDialog({
        title: labels.saveTitle,
        defaultPath: path.join(app.getPath('documents'), labels.defaultFileName),
        filters: [{ name: 'Excel Files', extensions: ['xlsx'] }]
      });

      if (result.canceled || !result.filePath) {
        return { success: false, error: 'Export cancelled' };
      }

      await workbook.xlsx.writeFile(result.filePath);
      return { success: true, filePath: result.filePath };
    } catch (error) {
      console.error('Failed to export to Excel:', error);
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('finance:printReport', async (_event, filter: DateFilter): Promise<void> => {
    const summary = financeDb.getFinancialSummary(filter);
    
    const html = generatePrintableReport(summary);
    
    return new Promise((resolve, reject) => {
      const printWindow = new BrowserWindow({
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
      });

      printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

      printWindow.webContents.on('did-finish-load', () => {
        printWindow.webContents.print(
          {
            silent: false,
            printBackground: true,
            pageSize: 'A4',
            landscape: false,
            margins: {
              marginType: 'custom',
              top: 10,
              bottom: 10,
              left: 10,
              right: 10,
            },
          },
          (success, failureReason) => {
            printWindow.close();
            if (success) {
              resolve();
            } else {
              reject(new Error(failureReason || 'Print failed'));
            }
          }
        );
      });
    });
  });
}

function generatePrintableReport(summary: { totalRevenue: number; transactionCount: number; transactions: Transaction[]; dateRange: { start: string; end: string } }): string {
  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatDateTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString();
  };

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Financial Report</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
    .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 10px; }
    .header h1 { font-size: 18px; margin-bottom: 5px; }
    .header p { color: #666; }
    .summary { display: flex; justify-content: space-around; margin-bottom: 20px; padding: 15px; background: #f5f5f5; border-radius: 5px; }
    .summary-item { text-align: center; }
    .summary-item .label { font-size: 11px; color: #666; }
    .summary-item .value { font-size: 16px; font-weight: bold; color: #333; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background: #f0f0f0; font-weight: bold; }
    tr:nth-child(even) { background: #fafafa; }
    .text-right { text-align: right; }
    .footer { margin-top: 20px; text-align: center; font-size: 10px; color: #999; }
    @media print {
      body { padding: 0; }
      .summary { background: #f5f5f5 !important; -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Financial Report</h1>
    <p>Period: ${formatDate(summary.dateRange.start)} - ${formatDate(summary.dateRange.end)}</p>
  </div>
  
  <div class="summary">
    <div class="summary-item">
      <div class="label">Total Revenue</div>
      <div class="value">${formatCurrency(summary.totalRevenue)}</div>
    </div>
    <div class="summary-item">
      <div class="label">Total Transactions</div>
      <div class="value">${summary.transactionCount}</div>
    </div>
  </div>
  
  <table>
    <thead>
      <tr>
        <th>Date/Time</th>
        <th>Lab Code</th>
        <th>Patient Name</th>
        <th>Tests</th>
        <th class="text-right">Original</th>
        <th class="text-right">Discount</th>
        <th class="text-right">Paid</th>
      </tr>
    </thead>
    <tbody>
      ${summary.transactions.map(t => {
        const enhancedTx = t as EnhancedTransaction;
        return `
        <tr>
          <td>${formatDateTime(t.dateTime)}</td>
          <td>${t.labCode}</td>
          <td>${t.patientName}</td>
          <td>${t.testName}</td>
          <td class="text-right">${formatCurrency(t.testPrice)}</td>
          <td class="text-right">${formatCurrency(enhancedTx.discount || 0)}</td>
          <td class="text-right" style="font-weight: bold;">${formatCurrency(enhancedTx.finalAmount || t.testPrice)}</td>
        </tr>
      `}).join('')}
    </tbody>
  </table>
  
  <div class="footer">
    Generated on ${new Date().toLocaleString()} | Laboratory Reporting System
  </div>
</body>
</html>
  `;
}
  // ============================================
  // Audit and Data Integrity Handlers
  // ============================================

  ipcMain.handle('finance:validateDataConsistency', async (): Promise<{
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
  }> => {
    return financeDb.validateDataConsistency();
  });

  ipcMain.handle('finance:fixMissingTimestamps', async (): Promise<{ fixed: number; errors: string[] }> => {
    return financeDb.fixMissingTimestamps();
  });

  ipcMain.handle('finance:getAuditLog', async (_event, limit?: number): Promise<Array<{
    table: string;
    recordId: string;
    action: string;
    timestamp: string;
    details: string;
  }>> => {
    return financeDb.getAuditLog(limit);
  });

  ipcMain.handle('finance:updateTransaction', async (_event, id: string, updates: Partial<Omit<EnhancedTransaction, 'id' | 'createdAt'>>): Promise<void> => {
    financeDb.updateTransaction(id, updates);
  });