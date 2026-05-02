/**
 * Profit Calculator Service
 * 
 * Calculates daily, monthly, and total profit figures with customizable
 * inclusion/exclusion settings and dynamic recalculation.
 * Requirements: 10.1, 10.2, 10.3, 10.4
 */

import { initializeDatabase } from './database';
import { getFinancialSummary, getTotalExpenses, getTotalPurchases, getTotalPayroll, getFixedExpensePayments } from './finance-database';
import type { DateFilter, ProfitCalculation, ProfitSettings } from '../../src/types/finance';

// ============================================
// Profit Calculation Engine
// ============================================

export class ProfitCalculator {
  /**
   * Calculate profit for a given period with customizable settings
   */
  static calculateProfit(filter: DateFilter, settings: ProfitSettings): ProfitCalculation {
    // Get revenue for the period
    const revenueSummary = getFinancialSummary(filter);
    const totalRevenue = revenueSummary.totalRevenue;

    let totalExpenses = 0;
    let totalPurchases = 0;
    let totalPayroll = 0;
    let totalFixedExpenses = 0;

    // Include expenses if enabled
    if (settings.includeExpenses) {
      totalExpenses = getTotalExpenses(filter);
    }

    // Include purchases if enabled
    if (settings.includePurchases) {
      totalPurchases = getTotalPurchases(filter);
    }

    // Include payroll if enabled
    if (settings.includePayroll) {
      totalPayroll = getTotalPayroll(filter);
    }

    // Include fixed expenses if enabled
    if (settings.includeFixedExpenses) {
      const fixedExpensePayments = getFixedExpensePayments(undefined, filter);
      totalFixedExpenses = fixedExpensePayments.reduce((sum, payment) => sum + payment.amount, 0);
    }

    // Calculate net profit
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

  /**
   * Calculate daily profit for a specific date
   */
  static calculateDailyProfit(date: string, settings: ProfitSettings): ProfitCalculation {
    const filter: DateFilter = {
      type: 'custom',
      startDate: date,
      endDate: date,
    };

    return this.calculateProfit(filter, settings);
  }

  /**
   * Calculate monthly profit for a specific month
   */
  static calculateMonthlyProfit(year: number, month: number, settings: ProfitSettings): ProfitCalculation {
    const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    const filter: DateFilter = {
      type: 'custom',
      startDate,
      endDate,
    };

    return this.calculateProfit(filter, settings);
  }

  /**
   * Calculate profit for current month
   */
  static calculateCurrentMonthProfit(settings: ProfitSettings): ProfitCalculation {
    const now = new Date();
    return this.calculateMonthlyProfit(now.getFullYear(), now.getMonth() + 1, settings);
  }

  /**
   * Calculate profit for last 30 days
   */
  static calculateLast30DaysProfit(settings: ProfitSettings): ProfitCalculation {
    const filter: DateFilter = { type: 'last30days' };
    return this.calculateProfit(filter, settings);
  }

  /**
   * Calculate profit trends over multiple periods
   */
  static calculateProfitTrends(
    periods: Array<{ label: string; filter: DateFilter }>,
    settings: ProfitSettings
  ): Array<ProfitCalculation & { label: string }> {
    return periods.map(period => ({
      ...this.calculateProfit(period.filter, settings),
      label: period.label,
    }));
  }

  /**
   * Calculate monthly profit trends for the last N months
   */
  static calculateMonthlyTrends(monthsBack: number, settings: ProfitSettings): Array<ProfitCalculation & { label: string }> {
    const trends: Array<ProfitCalculation & { label: string }> = [];
    const now = new Date();

    for (let i = monthsBack - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      
      const profit = this.calculateMonthlyProfit(year, month, settings);
      const label = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
      
      trends.push({ ...profit, label });
    }

    return trends;
  }

  /**
   * Calculate profit margin percentage
   */
  static calculateProfitMargin(profit: ProfitCalculation): number {
    if (profit.totalRevenue === 0) return 0;
    return (profit.netProfit / profit.totalRevenue) * 100;
  }

  /**
   * Calculate break-even point (revenue needed to cover expenses)
   */
  static calculateBreakEvenPoint(profit: ProfitCalculation): number {
    return profit.totalExpenses + profit.totalPurchases + profit.totalPayroll + profit.totalFixedExpenses;
  }

  /**
   * Get profit summary with key metrics
   */
  static getProfitSummary(filter: DateFilter, settings: ProfitSettings): {
    profit: ProfitCalculation;
    profitMargin: number;
    breakEvenPoint: number;
    isProfit: boolean;
    profitPerDay: number;
  } {
    const profit = this.calculateProfit(filter, settings);
    const profitMargin = this.calculateProfitMargin(profit);
    const breakEvenPoint = this.calculateBreakEvenPoint(profit);
    const isProfit = profit.netProfit > 0;
    
    // Calculate profit per day based on filter type
    let days = 1;
    if (filter.type === 'last7days') days = 7;
    else if (filter.type === 'last30days') days = 30;
    else if (filter.type === 'custom' && filter.startDate && filter.endDate) {
      const start = new Date(filter.startDate);
      const end = new Date(filter.endDate);
      days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    }
    
    const profitPerDay = profit.netProfit / days;

    return {
      profit,
      profitMargin,
      breakEvenPoint,
      isProfit,
      profitPerDay,
    };
  }

  /**
   * Compare profit between two periods
   */
  static compareProfitPeriods(
    period1: DateFilter,
    period2: DateFilter,
    settings: ProfitSettings
  ): {
    period1: ProfitCalculation;
    period2: ProfitCalculation;
    revenueChange: number;
    expenseChange: number;
    profitChange: number;
    profitChangePercent: number;
  } {
    const profit1 = this.calculateProfit(period1, settings);
    const profit2 = this.calculateProfit(period2, settings);

    const revenueChange = profit2.totalRevenue - profit1.totalRevenue;
    const totalExpenses1 = profit1.totalExpenses + profit1.totalPurchases + profit1.totalPayroll + profit1.totalFixedExpenses;
    const totalExpenses2 = profit2.totalExpenses + profit2.totalPurchases + profit2.totalPayroll + profit2.totalFixedExpenses;
    const expenseChange = totalExpenses2 - totalExpenses1;
    const profitChange = profit2.netProfit - profit1.netProfit;
    
    const profitChangePercent = profit1.netProfit !== 0 
      ? (profitChange / Math.abs(profit1.netProfit)) * 100 
      : profit2.netProfit > 0 ? 100 : -100;

    return {
      period1: profit1,
      period2: profit2,
      revenueChange,
      expenseChange,
      profitChange,
      profitChangePercent,
    };
  }

  /**
   * Get expense breakdown by category
   */
  static getExpenseBreakdown(filter: DateFilter): {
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
  } {
    const expenses = getTotalExpenses(filter);
    const purchases = getTotalPurchases(filter);
    const payroll = getTotalPayroll(filter);
    const fixedExpensePayments = getFixedExpensePayments(undefined, filter);
    const fixedExpenses = fixedExpensePayments.reduce((sum, payment) => sum + payment.amount, 0);
    
    const total = expenses + purchases + payroll + fixedExpenses;
    
    const percentages = {
      expenses: total > 0 ? (expenses / total) * 100 : 0,
      purchases: total > 0 ? (purchases / total) * 100 : 0,
      payroll: total > 0 ? (payroll / total) * 100 : 0,
      fixedExpenses: total > 0 ? (fixedExpenses / total) * 100 : 0,
    };

    return {
      expenses,
      purchases,
      payroll,
      fixedExpenses,
      total,
      percentages,
    };
  }

  /**
   * Validate profit calculation settings
   */
  static validateSettings(settings: ProfitSettings): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check if at least one category is included
    if (!settings.includeExpenses && !settings.includePurchases && 
        !settings.includePayroll && !settings.includeFixedExpenses) {
      warnings.push('No expense categories are included in profit calculation');
    }

    // Validate custom categories if provided
    if (settings.customCategories) {
      if (settings.customCategories.length === 0) {
        warnings.push('Custom categories array is empty');
      }
      
      const duplicates = settings.customCategories.filter((item, index) => 
        settings.customCategories!.indexOf(item) !== index
      );
      if (duplicates.length > 0) {
        errors.push(`Duplicate custom categories found: ${duplicates.join(', ')}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Get default profit settings
   */
  static getDefaultSettings(): ProfitSettings {
    return {
      includeExpenses: true,
      includePurchases: true,
      includePayroll: true,
      includeFixedExpenses: true,
      customCategories: [],
    };
  }

  /**
   * Recalculate all cached profit data (for when settings change)
   */
  static recalculateAll(settings: ProfitSettings): {
    today: ProfitCalculation;
    thisMonth: ProfitCalculation;
    last30Days: ProfitCalculation;
    monthlyTrends: Array<ProfitCalculation & { label: string }>;
  } {
    const today = this.calculateDailyProfit(new Date().toISOString().split('T')[0], settings);
    const thisMonth = this.calculateCurrentMonthProfit(settings);
    const last30Days = this.calculateLast30DaysProfit(settings);
    const monthlyTrends = this.calculateMonthlyTrends(6, settings); // Last 6 months

    return {
      today,
      thisMonth,
      last30Days,
      monthlyTrends,
    };
  }
}

// Export for use in other modules
export default ProfitCalculator;