/**
 * Price Management Component
 * 
 * Settings page for managing test prices within the Finance section.
 */

import React, { useState, useEffect } from 'react';
import type { TestPrice } from '../../types/finance';
import { financeT, type FinanceLang } from './financeTranslations';

interface PriceManagementProps {
  onBack: () => void;
  lang?: FinanceLang;
}

export const PriceManagement: React.FC<PriceManagementProps> = ({ onBack, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [prices, setPrices] = useState<TestPrice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [testsWithoutPrices, setTestsWithoutPrices] = useState<string[]>([]);
  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({ isOpen: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  useEffect(() => {
    loadPrices();
  }, []);

  const loadPrices = async () => {
    setIsLoading(true);
    try {
      const [data, missingTests] = await Promise.all([
        window.electronAPI.finance.getTestPrices(),
        window.electronAPI.finance.getTestsWithoutPrices(),
      ]);
      setPrices(data);
      setTestsWithoutPrices(missingTests);
    } catch (error) {
      console.error('Failed to load prices:', error);
    } finally {
      setIsLoading(false);
    }
  };


  const handleEdit = (price: TestPrice) => {
    setEditingId(price.id);
    setEditValue(price.price.toString());
  };

  const handleSave = async (id: string) => {
    const newPrice = parseFloat(editValue);
    if (isNaN(newPrice) || newPrice < 0) {
      setAlertDialog({ isOpen: true, title: t.invalidPrice, message: t.invalidPriceMsg });
      return;
    }

    try {
      await window.electronAPI.finance.updateTestPrice(id, newPrice);
      setPrices(prev => prev.map(p => 
        p.id === id ? { ...p, price: newPrice } : p
      ));
      setEditingId(null);
    } catch (error) {
      console.error('Failed to update price:', error);
      setAlertDialog({ isOpen: true, title: t.exportFailed /* fallback or Error */, message: t.failedToUpdatePrice2 });
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditValue('');
  };



  const handleResetToDefaults = async () => {
    setConfirmDialog({
      isOpen: true,
      title: t.resetToDefaults || 'إعادة تعيين إلى الافتراضية',
      message: t.confirmResetPrices || 'هل أنت متأكد من إعادة تعيين جميع الأسعار إلى القيم الافتراضية؟ سيتم حذف جميع التعديلات الحالية.',
      onConfirm: async () => {
        setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {} });
        try {
          await window.electronAPI.finance.resetPricesToDefaults();
          await loadPrices();
          setAlertDialog({ isOpen: true, title: t.success || 'نجح', message: t.pricesResetToDefaults || 'تم إعادة تعيين الأسعار إلى القيم الافتراضية.' });
        } catch (error) {
          console.error('Failed to reset prices:', error);
          setAlertDialog({ isOpen: true, title: t.error || 'خطأ', message: t.failedToResetPrices || 'فشل في إعادة تعيين الأسعار.' });
        }
      }
    });
  };

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString();
  };

  const filteredPrices = prices.filter(p =>
    p.testName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-screen flex flex-col bg-gray-100" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className={`flex items-center gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
          <button
            type="button"
            onClick={onBack}
            className={`p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md ${isRtl ? 'rotate-180' : ''}`}
            title={t.back}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div className={isRtl ? 'text-right' : ''}>
            <h1 className="text-xl font-semibold text-gray-800">{t.priceManagement}</h1>
            <p className="text-sm text-gray-500">{t.managePricesDesc}</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6">
        {/* Missing Prices Warning */}
        {testsWithoutPrices.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <div className={`flex items-start gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <svg className="w-5 h-5 text-yellow-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div className={isRtl ? 'text-right' : ''}>
                <h3 className="text-sm font-medium text-yellow-800 mb-1">{t.testsWithoutPrices}</h3>
                <div className="flex flex-wrap gap-2 mt-2">
                  {testsWithoutPrices.map(testName => (
                    <span key={testName} className="px-3 py-1 text-sm bg-yellow-100 text-yellow-800 rounded-full">
                      {testName}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search and Reset */}  
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className={`flex gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <div className="flex-1 relative">
              <svg className={`absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder={t.searchTests}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className={`w-full ${isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none ${isRtl ? 'text-right' : ''}`}
              />
            </div>
            <button
              type="button"
              onClick={handleResetToDefaults}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium whitespace-nowrap"
            >
              {t.resetToDefaults || 'إعادة تعيين إلى الافتراضية'}
            </button>
          </div>
        </div>

        {/* Price List */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">{t.loading}</div>
          ) : filteredPrices.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              {searchTerm ? t.noTestsMatch : t.noPricesConfigured}
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className={`px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-right' : 'text-left'}`}>
                    {t.testName2}
                  </th>
                  <th className={`px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-left' : 'text-right'}`}>
                    {t.price}
                  </th>
                  <th className="px-6 py-3 text-center text-sm font-medium text-gray-500 uppercase tracking-wider">
                    {t.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredPrices.map(price => (
                  <tr key={price.id} className="hover:bg-gray-50">
                    <td className={`px-6 py-4 text-sm text-gray-800 ${isRtl ? 'text-right' : 'text-left'}`}>
                      {price.testName}
                    </td>
                    <td className={`px-6 py-4 ${isRtl ? 'text-left' : 'text-right'}`}>
                      {editingId === price.id ? (
                        <input
                          type="number"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          className="w-32 px-2 py-1 text-right border border-gray-300 rounded focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                          autoFocus
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleSave(price.id);
                            if (e.key === 'Escape') handleCancel();
                          }}
                        />
                      ) : (
                        <span className="text-sm font-medium text-green-600">
                          {formatCurrency(price.price)}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {editingId === price.id ? (
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSave(price.id)}
                            className="p-1 text-green-600 hover:text-green-800"
                            title={t.save}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={handleCancel}
                            className="p-1 text-gray-600 hover:text-gray-800"
                            title={t.cancel}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(price)}
                            className="p-1 text-blue-600 hover:text-blue-800"
                            title={t.edit}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Summary */}
        <div className={`mt-4 text-sm text-gray-500 ${isRtl ? 'text-left' : 'text-right'}`}>
          {t.testsConfigured(filteredPrices.length)}
        </div>
      </div>

      {/* Confirm Dialog */}
      {confirmDialog.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
            <h3 className={`text-lg font-semibold text-gray-800 mb-2 ${isRtl ? 'text-right' : ''}`}>{confirmDialog.title}</h3>
            <p className={`text-gray-600 mb-6 ${isRtl ? 'text-right' : ''}`}>{confirmDialog.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                {t.ok}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {} })}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Dialog */}
      {alertDialog.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
            <h3 className={`text-lg font-semibold text-gray-800 mb-2 ${isRtl ? 'text-right' : ''}`}>{alertDialog.title}</h3>
            <p className={`text-gray-600 mb-6 ${isRtl ? 'text-right' : ''}`}>{alertDialog.message}</p>
            <button
              type="button"
              onClick={() => setAlertDialog({ isOpen: false, title: '', message: '' })}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              {t.ok}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PriceManagement;
