/**
 * Expense Management Component
 * 
 * Manages expense records with CRUD operations and predefined categories.
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { Expense, DateFilter } from '../../types/finance';
import ConfirmDialog from '../common/ConfirmDialog';
import { financeT, type FinanceLang } from './financeTranslations';

// Predefined expense categories
const EXPENSE_CATEGORIES = [
  'Electricity',
  'Maintenance', 
  'Cleaning',
  'Office Supplies',
  'Equipment',
  'Other'
];

interface ExpenseManagementProps {
  onClose?: () => void;
  lang?: FinanceLang;
}

export const ExpenseManagement: React.FC<ExpenseManagementProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalExpenses, setTotalExpenses] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; expense: Expense | null }>({ isOpen: false, expense: null });
  
  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formData, setFormData] = useState({
    amount: '',
    category: 'Electricity',
    customCategory: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });
  
  // Filter state
  const [dateFilter, setDateFilter] = useState<DateFilter>({ type: 'last30days' });
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  // Load expenses
  const loadExpenses = useCallback(async () => {
    if (!window.electronAPI?.finance) return;
    
    setIsLoading(true);
    try {
      const [expenseList, total] = await Promise.all([
        window.electronAPI.finance.getExpenses(dateFilter),
        window.electronAPI.finance.getTotalExpenses(dateFilter)
      ]);
      
      // Apply category filter if set
      const filteredExpenses = categoryFilter 
        ? expenseList.filter(expense => expense.category === categoryFilter)
        : expenseList;
      
      setExpenses(filteredExpenses);
      setTotalExpenses(total);
      setError('');
    } catch (err) {
      console.error('Failed to load expenses:', err);
      setError(t.failedToLoadExpenses);
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, categoryFilter]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.electronAPI?.finance) return;

    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      setError(t.enterValidAmount);
      return;
    }

    const category = formData.category === 'Other' && formData.customCategory 
      ? formData.customCategory 
      : formData.category;

    try {
      const expenseData = {
        amount,
        category,
        date: formData.date,
        notes: formData.notes || undefined,
      };

      if (editingExpense) {
        await window.electronAPI.finance.updateExpense(editingExpense.id, expenseData);
      } else {
        await window.electronAPI.finance.createExpense(expenseData);
      }

      // Reset form and reload
      setFormData({
        amount: '',
        category: 'Electricity',
        customCategory: '',
        date: new Date().toISOString().split('T')[0],
        notes: '',
      });
      setShowForm(false);
      setEditingExpense(null);
      await loadExpenses();
    } catch (err) {
      console.error('Failed to save expense:', err);
      setError(t.failedToSaveExpense);
    }
  };

  // Handle edit
  const handleEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      amount: expense.amount.toString(),
      category: EXPENSE_CATEGORIES.includes(expense.category) ? expense.category : 'Other',
      customCategory: EXPENSE_CATEGORIES.includes(expense.category) ? '' : expense.category,
      date: expense.date,
      notes: expense.notes || '',
    });
    setShowForm(true);
  };

  // Handle delete
  const handleDelete = async (expense: Expense) => {
    setDeleteConfirm({ isOpen: true, expense });
  };

  const handleDeleteConfirmed = async () => {
    if (!window.electronAPI?.finance || !deleteConfirm.expense) return;
    try {
      await window.electronAPI.finance.deleteExpense(deleteConfirm.expense.id);
      setDeleteConfirm({ isOpen: false, expense: null });
      await loadExpenses();
    } catch (err) {
      console.error('Failed to delete expense:', err);
      setError(t.failedToDeleteExpense);
      setDeleteConfirm({ isOpen: false, expense: null });
    }
  };

  // Cancel form
  const handleCancel = () => {
    setShowForm(false);
    setEditingExpense(null);
    setFormData({
      amount: '',
      category: 'Electricity',
      customCategory: '',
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

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
          <div className={isRtl ? 'text-right' : ''}>
            <h2 className="text-xl font-semibold text-gray-800">{t.expenseManagement}</h2>
            <p className="text-sm text-gray-600 mt-1">
              {t.totalExpensesLabel} <span className="font-semibold text-red-600">{formatCurrency(totalExpenses)}</span>
            </p>
          </div>
          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t.addExpense}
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
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.category}</label>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm">
              <option value="">{t.allCategories}</option>
              {EXPENSE_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{t.expenseCategories[cat] || cat}</option>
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

      {/* Add/Edit Form */}
      {showForm && (
        <div className="p-6 bg-blue-50 border-b border-gray-200">
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>
            {editingExpense ? t.editExpense : t.addNewExpense}
          </h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.amountRequired}</label>
              <input type="number" step="0.01" min="0" value={formData.amount}
                onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.categoryRequired}</label>
              <select value={formData.category}
                onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required>
                {EXPENSE_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{t.expenseCategories[cat] || cat}</option>
                ))}
              </select>
            </div>
            {formData.category === 'Other' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.customCategory}</label>
                <input type="text" value={formData.customCategory}
                  onChange={(e) => setFormData(prev => ({ ...prev, customCategory: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.dateRequired}</label>
              <input type="date" value={formData.date}
                onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div className="md:col-span-2 lg:col-span-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.notesOptional}</label>
              <textarea value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" rows={2} />
            </div>
            <div className={`md:col-span-2 lg:col-span-4 flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">
                {editingExpense ? t.updateExpense : t.addExpense}
              </button>
              <button type="button" onClick={handleCancel}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600">
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Expenses List */}
      <div className="p-6">
        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-gray-500 mt-2">{t.loadingExpenses}</p>
          </div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-8">
            <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-gray-500">{t.noExpenses}</p>
            <p className="text-sm text-gray-400">{t.addFirstExpense}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.date}</th>
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.category}</th>
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-left' : 'text-right'}`}>{t.amount}</th>
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.notes}</th>
                  <th className="py-3 px-4 font-medium text-gray-700 text-center">{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-600">{formatDate(expense.date)}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        {t.expenseCategories[expense.category] || expense.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-red-600">{formatCurrency(expense.amount)}</td>
                    <td className="py-3 px-4 text-sm text-gray-600 max-w-xs truncate">{expense.notes || '-'}</td>
                    <td className="py-3 px-4 text-center">
                      <div className={`flex items-center ${isRtl ? 'justify-start' : 'justify-center'} gap-2`}>
                        <button onClick={() => handleEdit(expense)} className="p-1 text-blue-600 hover:text-blue-800" title={t.edit}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button onClick={() => handleDelete(expense)} className="p-1 text-red-600 hover:text-red-800" title={t.delete}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title={t.deleteExpenseTitle}
        message={t.deleteExpenseMsg(deleteConfirm.expense?.category ?? '', deleteConfirm.expense?.amount ?? '')}
        confirmText={t.delete}
        variant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteConfirm({ isOpen: false, expense: null })}
      />
    </div>
  );
};

export default ExpenseManagement;