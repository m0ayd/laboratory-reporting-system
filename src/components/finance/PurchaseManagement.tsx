/**
 * Purchase Management Component
 * 
 * Manages purchase records with CRUD operations.
 * Requirements: 4.1, 4.2, 4.3, 4.4
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { Purchase, DateFilter } from '../../types/finance';
import ConfirmDialog from '../common/ConfirmDialog';
import { financeT, type FinanceLang } from './financeTranslations';

interface PurchaseManagementProps {
  onClose?: () => void;
  lang?: FinanceLang;
}

export const PurchaseManagement: React.FC<PurchaseManagementProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [totalPurchases, setTotalPurchases] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; purchase: Purchase | null }>({ isOpen: false, purchase: null });
  
  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [formData, setFormData] = useState({
    itemName: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });
  
  // Filter state
  const [dateFilter, setDateFilter] = useState<DateFilter>({ type: 'last30days' });
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Load purchases
  const loadPurchases = useCallback(async () => {
    if (!window.electronAPI?.finance) return;
    
    setIsLoading(true);
    try {
      const [purchaseList, total] = await Promise.all([
        window.electronAPI.finance.getPurchases(dateFilter),
        window.electronAPI.finance.getTotalPurchases(dateFilter)
      ]);
      
      // Apply search filter if set
      const filteredPurchases = searchTerm 
        ? purchaseList.filter(purchase => 
            purchase.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (purchase.notes && purchase.notes.toLowerCase().includes(searchTerm.toLowerCase()))
          )
        : purchaseList;
      
      setPurchases(filteredPurchases);
      setTotalPurchases(total);
      setError('');
    } catch (err) {
      console.error('Failed to load purchases:', err);
      setError(t.failedToLoadPurchases);
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, searchTerm]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.electronAPI?.finance) return;

    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      setError(t.enterValidAmount);
      return;
    }

    if (!formData.itemName.trim()) {
      setError(t.enterItemName);
      return;
    }

    try {
      const purchaseData = {
        itemName: formData.itemName.trim(),
        amount,
        date: formData.date,
        notes: formData.notes || undefined,
      };

      if (editingPurchase) {
        await window.electronAPI.finance.updatePurchase(editingPurchase.id, purchaseData);
      } else {
        await window.electronAPI.finance.createPurchase(purchaseData);
      }

      // Reset form and reload
      setFormData({
        itemName: '',
        amount: '',
        date: new Date().toISOString().split('T')[0],
        notes: '',
      });
      setShowForm(false);
      setEditingPurchase(null);
      await loadPurchases();
    } catch (err) {
      console.error('Failed to save purchase:', err);
      setError(t.failedToSavePurchase);
    }
  };

  // Handle edit
  const handleEdit = (purchase: Purchase) => {
    setEditingPurchase(purchase);
    setFormData({
      itemName: purchase.itemName,
      amount: purchase.amount.toString(),
      date: purchase.date,
      notes: purchase.notes || '',
    });
    setShowForm(true);
  };

  // Handle delete
  const handleDelete = async (purchase: Purchase) => {
    setDeleteConfirm({ isOpen: true, purchase });
  };

  const handleDeleteConfirmed = async () => {
    if (!window.electronAPI?.finance || !deleteConfirm.purchase) return;
    try {
      await window.electronAPI.finance.deletePurchase(deleteConfirm.purchase.id);
      setDeleteConfirm({ isOpen: false, purchase: null });
      await loadPurchases();
    } catch (err) {
      console.error('Failed to delete purchase:', err);
      setError(t.failedToDeletePurchase);
      setDeleteConfirm({ isOpen: false, purchase: null });
    }
  };

  // Cancel form
  const handleCancel = () => {
    setShowForm(false);
    setEditingPurchase(null);
    setFormData({
      itemName: '',
      amount: '',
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
            <h2 className="text-xl font-semibold text-gray-800">{t.purchaseManagement}</h2>
            <p className="text-sm text-gray-600 mt-1">
              {t.totalPurchasesLabel} <span className="font-semibold text-orange-600">{formatCurrency(totalPurchases)}</span>
            </p>
          </div>
          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t.addPurchase}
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
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.search}</label>
            <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchByItemNotes}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" />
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
            {editingPurchase ? t.editPurchase : t.addNewPurchase}
          </h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.itemName}</label>
              <input type="text" value={formData.itemName}
                onChange={(e) => setFormData(prev => ({ ...prev, itemName: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.amountRequired}</label>
              <input type="number" step="0.01" min="0" value={formData.amount}
                onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.dateRequired}</label>
              <input type="date" value={formData.date}
                onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.notesOptional}</label>
              <textarea value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" rows={2} />
            </div>
            <div className={`md:col-span-2 lg:col-span-3 flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">
                {editingPurchase ? t.updatePurchase : t.addPurchase}
              </button>
              <button type="button" onClick={handleCancel}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600">
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Purchases List */}
      <div className="p-6">
        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-gray-500 mt-2">{t.loadingPurchases}</p>
          </div>
        ) : purchases.length === 0 ? (
          <div className="text-center py-8">
            <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <p className="text-gray-500">{t.noPurchasesFound}</p>
            <p className="text-sm text-gray-400">{t.addFirstPurchase}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.date}</th>
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.itemName.replace(' *','')}</th>
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-left' : 'text-right'}`}>{t.amount}</th>
                  <th className={`py-3 px-4 font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.notes}</th>
                  <th className="py-3 px-4 font-medium text-gray-700 text-center">{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-600">{formatDate(purchase.date)}</td>
                    <td className="py-3 px-4 font-medium text-gray-800">{purchase.itemName}</td>
                    <td className="py-3 px-4 text-right font-medium text-orange-600">{formatCurrency(purchase.amount)}</td>
                    <td className="py-3 px-4 text-sm text-gray-600 max-w-xs truncate">{purchase.notes || '-'}</td>
                    <td className="py-3 px-4 text-center">
                      <div className={`flex items-center ${isRtl ? 'justify-start' : 'justify-center'} gap-2`}>
                        <button onClick={() => handleEdit(purchase)} className="p-1 text-blue-600 hover:text-blue-800" title={t.edit}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button onClick={() => handleDelete(purchase)} className="p-1 text-red-600 hover:text-red-800" title={t.delete}>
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
        title={t.deletePurchaseTitle}
        message={t.deletePurchaseMsg(deleteConfirm.purchase?.itemName ?? '', deleteConfirm.purchase?.amount ?? '')}
        confirmText={t.delete}
        variant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteConfirm({ isOpen: false, purchase: null })}
      />
    </div>
  );
};

export default PurchaseManagement;