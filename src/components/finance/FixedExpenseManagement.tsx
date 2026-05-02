/**
 * Fixed Expense Management Component
 * 
 * Manages recurring monthly expenses with payment history.
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { FixedExpense, FixedExpensePayment, DateFilter } from '../../types/finance';
import ConfirmDialog from '../common/ConfirmDialog';
import { financeT, type FinanceLang } from './financeTranslations';

interface FixedExpenseManagementProps {
  onClose?: () => void;
  lang?: FinanceLang;
}

export const FixedExpenseManagement: React.FC<FixedExpenseManagementProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [fixedExpenses, setFixedExpenses] = useState<FixedExpense[]>([]);
  const [payments, setPayments] = useState<FixedExpensePayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; expense: FixedExpense | null }>({ isOpen: false, expense: null });
  
  // Form state
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<FixedExpense | null>(null);
  const [selectedExpense, setSelectedExpense] = useState<FixedExpense | null>(null);
  
  const [expenseFormData, setExpenseFormData] = useState({
    title: '',
    monthlyAmount: '',
  });
  
  const [paymentFormData, setPaymentFormData] = useState({
    fixedExpenseId: '',
    amount: '',
    month: new Date().toISOString().slice(0, 7), // YYYY-MM format
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });
  
  // Filter state
  const [dateFilter, setDateFilter] = useState<DateFilter>({ type: 'last30days' });
  const [expenseFilter, setExpenseFilter] = useState<string>('');

  // Load data
  const loadData = useCallback(async () => {
    if (!window.electronAPI?.finance) return;
    
    setIsLoading(true);
    try {
      const [expenseList, paymentList] = await Promise.all([
        window.electronAPI.finance.getFixedExpenses(),
        window.electronAPI.finance.getFixedExpensePayments(expenseFilter || undefined, dateFilter)
      ]);
      
      setFixedExpenses(expenseList);
      setPayments(paymentList);
      setError('');
    } catch (err) {
      console.error('Failed to load fixed expense data:', err);
      setError(t.failedToLoadFixedExpenseData);
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, expenseFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Calculate total monthly amount
  const totalMonthlyAmount = fixedExpenses.reduce((sum, expense) => sum + expense.monthlyAmount, 0);

  // Calculate total payments for current filter
  const totalPayments = payments.reduce((sum, payment) => sum + payment.amount, 0);

  // Handle expense form submission
  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.electronAPI?.finance) return;

    const monthlyAmount = parseFloat(expenseFormData.monthlyAmount);
    if (isNaN(monthlyAmount) || monthlyAmount <= 0) {
      setError(t.enterValidAmountMonthly);
      return;
    }

    if (!expenseFormData.title.trim()) {
      setError(t.enterTitle);
      return;
    }

    try {
      const expenseData = {
        title: expenseFormData.title.trim(),
        monthlyAmount,
      };

      if (editingExpense) {
        await window.electronAPI.finance.updateFixedExpense(editingExpense.id, expenseData);
      } else {
        await window.electronAPI.finance.createFixedExpense(expenseData);
      }

      // Reset form and reload
      setExpenseFormData({
        title: '',
        monthlyAmount: '',
      });
      setShowExpenseForm(false);
      setEditingExpense(null);
      await loadData();
    } catch (err) {
      console.error('Failed to save fixed expense:', err);
      setError(t.failedToSaveFixedExpense);
    }
  };

  // Handle payment form submission
  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.electronAPI?.finance) return;

    const amount = parseFloat(paymentFormData.amount);
    if (isNaN(amount) || amount <= 0) {
      setError(t.enterValidPayment);
      return;
    }

    if (!paymentFormData.fixedExpenseId) {
      setError(t.selectFixedExpenseFirst);
      return;
    }

    try {
      const paymentData = {
        fixedExpenseId: paymentFormData.fixedExpenseId,
        amount,
        month: paymentFormData.month,
        date: paymentFormData.date,
        notes: paymentFormData.notes || undefined,
      };

      await window.electronAPI.finance.createFixedExpensePayment(paymentData);

      // Reset form and reload
      setPaymentFormData({
        fixedExpenseId: '',
        amount: '',
        month: new Date().toISOString().slice(0, 7),
        date: new Date().toISOString().split('T')[0],
        notes: '',
      });
      setShowPaymentForm(false);
      setSelectedExpense(null);
      await loadData();
    } catch (err) {
      console.error('Failed to save payment:', err);
      setError(t.failedToSavePayment);
    }
  };

  // Handle edit expense
  const handleEditExpense = (expense: FixedExpense) => {
    setEditingExpense(expense);
    setExpenseFormData({
      title: expense.title,
      monthlyAmount: expense.monthlyAmount.toString(),
    });
    setShowExpenseForm(true);
  };

  // Handle delete expense
  const handleDeleteExpense = async (expense: FixedExpense) => {
    setDeleteConfirm({ isOpen: true, expense });
  };

  const handleDeleteConfirmed = async () => {
    if (!window.electronAPI?.finance || !deleteConfirm.expense) return;
    try {
      await window.electronAPI.finance.deleteFixedExpense(deleteConfirm.expense.id);
      setDeleteConfirm({ isOpen: false, expense: null });
      await loadData();
    } catch (err) {
      console.error('Failed to delete fixed expense:', err);
      setError(t.failedToDeleteFixedExpense);
      setDeleteConfirm({ isOpen: false, expense: null });
    }
  };

  // Handle pay expense (quick payment)
  const handlePayExpense = (expense: FixedExpense) => {
    setSelectedExpense(expense);
    setPaymentFormData({
      fixedExpenseId: expense.id,
      amount: expense.monthlyAmount.toString(),
      month: new Date().toISOString().slice(0, 7),
      date: new Date().toISOString().split('T')[0],
      notes: `Monthly payment for ${expense.title}`,
    });
    setShowPaymentForm(true);
  };

  // Cancel forms
  const handleCancelExpense = () => {
    setShowExpenseForm(false);
    setEditingExpense(null);
    setExpenseFormData({
      title: '',
      monthlyAmount: '',
    });
  };

  const handleCancelPayment = () => {
    setShowPaymentForm(false);
    setSelectedExpense(null);
    setPaymentFormData({
      fixedExpenseId: '',
      amount: '',
      month: new Date().toISOString().slice(0, 7),
      date: new Date().toISOString().split('T')[0],
      notes: '',
    });
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return amount.toLocaleString();
  };

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
  };

  // Format month
  const formatMonth = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long' 
    });
  };

  // Get expense title by ID
  const getExpenseTitle = (expenseId: string) => {
    const expense = fixedExpenses.find(exp => exp.id === expenseId);
    return expense?.title || 'Unknown Expense';
  };

  // Check if expense has been paid for current month
  const isExpensePaidThisMonth = (expenseId: string) => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    return payments.some(payment => 
      payment.fixedExpenseId === expenseId && 
      payment.month === currentMonth
    );
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
          <div className={isRtl ? 'text-right' : ''}>
            <h2 className="text-xl font-semibold text-gray-800">{t.fixedExpenseManagement}</h2>
            <p className="text-sm text-gray-600 mt-1">
              {t.monthlyBudget} <span className="font-semibold text-indigo-600">{formatCurrency(totalMonthlyAmount)}</span>
              <span className="mx-4">{t.paidPeriod} <span className="font-semibold text-green-600">{formatCurrency(totalPayments)}</span></span>
            </p>
          </div>
          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button onClick={() => setShowExpenseForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t.addFixedExpense}
            </button>
            <button onClick={() => setShowPaymentForm(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              {t.recordPayment}
            </button>
            {onClose && (
              <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 bg-gray-50 border-b border-gray-200">
        <div className={`flex items-center gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.dateRange}</label>
            <select value={dateFilter.type} onChange={(e) => setDateFilter({ type: e.target.value as any })}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm">
              <option value="today">{t.today}</option>
              <option value="last7days">{t.last7days}</option>
              <option value="last30days">{t.last30days}</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.fixedExpense}</label>
            <select value={expenseFilter} onChange={(e) => setExpenseFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm">
              <option value="">{t.allFixedExpenses}</option>
              {fixedExpenses.map(expense => (
                <option key={expense.id} value={expense.id}>{expense.title}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border-l-4 border-red-400">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* Add/Edit Fixed Expense Form */}
      {showExpenseForm && (
        <div className="p-6 bg-blue-50 border-b border-gray-200">
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>
            {editingExpense ? t.editFixedExpense : t.addNewFixedExpense}
          </h3>
          <form onSubmit={handleExpenseSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.titleRequired}</label>
              <input type="text" value={expenseFormData.title}
                onChange={(e) => setExpenseFormData(prev => ({ ...prev, title: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder={t.fixedExpenseTitlePlaceholder} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.monthlyAmount}</label>
              <input type="number" step="0.01" min="0" value={expenseFormData.monthlyAmount}
                onChange={(e) => setExpenseFormData(prev => ({ ...prev, monthlyAmount: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder={t.enterMonthlyAmount} required />
            </div>
            <div className={`md:col-span-2 flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">
                {editingExpense ? t.updateFixedExpense : t.addFixedExpense}
              </button>
              <button type="button" onClick={handleCancelExpense}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600">
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Payment Form */}
      {showPaymentForm && (
        <div className="p-6 bg-green-50 border-b border-gray-200">
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.recordPayment}</h3>
          <form onSubmit={handlePaymentSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.fixedExpense} *</label>
              <select value={paymentFormData.fixedExpenseId}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, fixedExpenseId: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required>
                <option value="">{t.selectFixedExpense}</option>
                {fixedExpenses.map(expense => (
                  <option key={expense.id} value={expense.id}>
                    {expense.title} ({t.monthly}: {formatCurrency(expense.monthlyAmount)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.amountRequired}</label>
              <input type="number" step="0.01" min="0" value={paymentFormData.amount}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, amount: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.month} *</label>
              <input type="month" value={paymentFormData.month}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, month: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.paymentDate} *</label>
              <input type="date" value={paymentFormData.date}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div className="md:col-span-2 lg:col-span-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.notesOptional}</label>
              <textarea value={paymentFormData.notes}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, notes: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" rows={2} />
            </div>
            <div className={`md:col-span-2 lg:col-span-4 flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">
                {t.recordPayment}
              </button>
              <button type="button" onClick={handleCancelPayment}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600">
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-6">
        {/* Fixed Expenses List */}
        <div>
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.fixedExpensesList}</h3>
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-500 mt-2">{t.loadingFixedExpenses}</p>
            </div>
          ) : fixedExpenses.length === 0 ? (
            <div className="text-center py-8">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500">{t.noFixedExpensesFound}</p>
              <p className="text-sm text-gray-400">{t.addFirstFixedExpense}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {fixedExpenses.map((expense) => {
                const isPaidThisMonth = isExpensePaidThisMonth(expense.id);
                return (
                  <div key={expense.id} className="p-4 border border-gray-200 rounded-lg">
                    <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
                      <div className={isRtl ? 'text-right' : ''}>
                        <div className={`flex items-center gap-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
                          <h4 className="font-medium text-gray-800">{expense.title}</h4>
                          {isPaidThisMonth && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              {t.paidThisMonth}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {t.monthlyAmountDisplay} <span className="font-medium text-indigo-600">{formatCurrency(expense.monthlyAmount)}</span>
                        </p>
                      </div>
                      <div className={`flex items-center gap-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
                        <button onClick={() => handlePayExpense(expense)} className="p-2 text-green-600 hover:text-green-800" title={t.payExpense}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                          </svg>
                        </button>
                        <button onClick={() => handleEditExpense(expense)} className="p-2 text-blue-600 hover:text-blue-800" title={t.edit}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button onClick={() => handleDeleteExpense(expense)} className="p-2 text-red-600 hover:text-red-800" title={t.delete}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment History */}
        <div>
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.paymentHistory}</h3>
          {payments.length === 0 ? (
            <div className="text-center py-8">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500">{t.noPaymentsFound}</p>
              <p className="text-sm text-gray-400">{t.recordFirstPayment}</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {payments.map((payment) => (
                <div key={payment.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
                    <div className={isRtl ? 'text-right' : ''}>
                      <h4 className="font-medium text-gray-800">{getExpenseTitle(payment.fixedExpenseId)}</h4>
                      <p className="text-sm text-gray-600">{formatMonth(payment.month)} • {formatDate(payment.date)}</p>
                      {payment.notes && <p className="text-xs text-gray-500 mt-1">{payment.notes}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-indigo-600">{formatCurrency(payment.amount)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title={t.deleteFixedExpenseTitle}
        message={t.deleteFixedExpenseMsg(deleteConfirm.expense?.title ?? '')}
        confirmText={t.delete}
        variant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteConfirm({ isOpen: false, expense: null })}
      />
    </div>
  );
};

export default FixedExpenseManagement;