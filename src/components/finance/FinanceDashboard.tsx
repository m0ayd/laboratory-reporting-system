/**
 * Finance Dashboard Component
 * 
 * Enhanced main dashboard for the Finance section showing revenue reports,
 * transaction history, financial summaries, and navigation to all financial modules.
 * Requirements: 3.4, 3.5, 12.1
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { DateFilter, DateFilterType, FinancialSummary, Transaction, AccountBalance } from '../../types/finance';
import ExpenseManagement from './ExpenseManagement';
import PurchaseManagement from './PurchaseManagement';
import PayrollManagement from './PayrollManagement';
import FixedExpenseManagement from './FixedExpenseManagement';
import FinancialReports from './FinancialReports';
import { useFinanceLang } from './useFinanceLang';
import { financeT, type FinanceLang } from './financeTranslations';

type ActiveModule = 'dashboard' | 'expenses' | 'purchases' | 'payroll' | 'fixed-expenses' | 'reports';

interface FinanceDashboardProps {
  onNavigateToPrices: () => void;
  onNavigateToSettings: () => void;
  onBack: () => void;
}

export const FinanceDashboard: React.FC<FinanceDashboardProps> = ({
  onNavigateToPrices,
  onNavigateToSettings,
  onBack,
}) => {
  const [t, lang, toggleLang] = useFinanceLang();
  const isRtl = lang === 'ar';

  // Navigation state
  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  
  // Dashboard state
  const [filterType, setFilterType] = useState<DateFilterType>('today');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [accountBalances, setAccountBalances] = useState<AccountBalance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [missingPriceCount, setMissingPriceCount] = useState(0);
  const [editingTransaction, setEditingTransaction] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({ isOpen: false, title: '', message: '' });
  const [selectedTransaction, setSelectedTransaction] = useState<any>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [txPage, setTxPage] = useState(0);
  const TX_PER_PAGE = 10;
  
  // Financial totals
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [totalPurchases, setTotalPurchases] = useState(0);
  const [totalPayroll, setTotalPayroll] = useState(0);
  const [profitData, setProfitData] = useState<any>(null);

  const getDateFilter = useCallback((): DateFilter => {
    return { type: filterType, startDate: customStartDate, endDate: customEndDate };
  }, [filterType, customStartDate, customEndDate]);

  const loadSummary = useCallback(async () => {
    if (!window.electronAPI?.finance) return;
    
    setIsLoading(true);
    setTxPage(0);
    try {
      const filter = getDateFilter();
      const [
        data, 
        missingCount, 
        balances, 
        expenses, 
        purchases, 
        payroll,
        profitSettings,
      ] = await Promise.all([
        window.electronAPI.finance.getFinancialSummary(filter),
        window.electronAPI.finance.getMissingPriceCount(),
        window.electronAPI.finance.getAccountBalances(),
        window.electronAPI.finance.getTotalExpenses(filter),
        window.electronAPI.finance.getTotalPurchases(filter),
        window.electronAPI.finance.getTotalPayroll(filter),
        window.electronAPI.finance.getDefaultProfitSettings(),
      ]);
      
      setSummary(data);
      setMissingPriceCount(missingCount);
      setAccountBalances(balances);
      setTotalExpenses(expenses);
      setTotalPurchases(purchases);
      setTotalPayroll(payroll);
      
      const profit = await window.electronAPI.finance.getProfitSummary(filter, profitSettings);
      setProfitData(profit);
    } catch (error) {
      console.error('Failed to load financial summary:', error);
    } finally {
      setIsLoading(false);
    }
  }, [getDateFilter]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const filter = getDateFilter();
      const result = await window.electronAPI.finance.exportToExcel(filter, lang);
      if (result.success) {
        setAlertDialog({ isOpen: true, title: t.exportSuccessful, message: t.reportExportedTo(result.filePath!) });
      } else if (result.error !== t.exportCancelled) {
        setAlertDialog({ isOpen: true, title: t.exportFailed, message: result.error || '' });
      }
    } catch (error) {
      console.error('Failed to export:', error);
      setAlertDialog({ isOpen: true, title: 'Error', message: t.failedToExport });
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      const filter = getDateFilter();
      await window.electronAPI.finance.printReport(filter);
    } catch (error) {
      console.error('Failed to print:', error);
      setAlertDialog({ isOpen: true, title: 'Error', message: t.failedToPrint });
    } finally {
      setIsPrinting(false);
    }
  };

  const handleEditPrice = (transaction: Transaction) => {
    setEditingTransaction(transaction.id);
    setEditPrice(transaction.testPrice > 0 ? transaction.testPrice.toString() : '');
  };

  const handleSavePrice = async (transactionId: string, testName: string) => {
    const price = parseFloat(editPrice);
    if (isNaN(price) || price < 0) {
      setAlertDialog({ isOpen: true, title: t.invalidPrice, message: t.enterValidPrice });
      return;
    }

    try {
      await window.electronAPI.finance.updateTransactionPrice(transactionId, price);
      const existingPrice = await window.electronAPI.finance.getTestPrice(testName);
      if (existingPrice === 0) {
        await window.electronAPI.finance.addTestPrice(testName, price);
      }
      await loadSummary();
      setEditingTransaction(null);
      setEditPrice('');
    } catch (error) {
      console.error('Failed to update price:', error);
      setAlertDialog({ isOpen: true, title: 'Error', message: t.failedToUpdatePrice });
    }
  };

  const handleCancelEdit = () => {
    setEditingTransaction(null);
    setEditPrice('');
  };

  const formatCurrency = (amount: number) => amount.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');

  const formatDateTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleModuleChange = (module: ActiveModule) => setActiveModule(module);

  const isMounted = useRef(false);
  useEffect(() => {
    if (!isMounted.current) { isMounted.current = true; return; }
    if (activeModule === 'dashboard') loadSummary();
  }, [activeModule]);

  // Pass lang to sub-modules
  const langProp = lang;

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'expenses':
        return <ExpenseManagement onClose={() => setActiveModule('dashboard')} lang={langProp} />;
      case 'purchases':
        return <PurchaseManagement onClose={() => setActiveModule('dashboard')} lang={langProp} />;
      case 'payroll':
        return <PayrollManagement onClose={() => setActiveModule('dashboard')} lang={langProp} />;
      case 'fixed-expenses':
        return <FixedExpenseManagement onClose={() => setActiveModule('dashboard')} lang={langProp} />;
      case 'reports':
        return <FinancialReports onClose={() => setActiveModule('dashboard')} lang={langProp} />;
      default:
        return renderDashboard();
    }
  };

  const renderDashboard = () => (
    <>
      {/* Missing Price Warning */}
      {missingPriceCount > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <svg className="w-6 h-6 text-yellow-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div className={`flex-1 ${isRtl ? 'text-right' : ''}`}>
              <h3 className="text-sm font-medium text-yellow-800">{t.missingPrices(missingPriceCount)}</h3>
              <p className="text-sm text-yellow-700">{t.missingPricesHint}</p>
            </div>
            <button type="button" onClick={onNavigateToPrices}
              className="px-3 py-1 text-sm bg-yellow-600 text-white rounded hover:bg-yellow-700 flex-shrink-0">
              {t.managePrices}
            </button>
          </div>
        </div>
      )}

      {/* Filter Section */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className={`flex flex-wrap items-center gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">{t.period}</label>
            <select value={filterType} onChange={e => setFilterType(e.target.value as DateFilterType)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none">
              <option value="today">{t.today}</option>
              <option value="last7days">{t.last7days}</option>
              <option value="last30days">{t.last30days}</option>
              <option value="custom">{t.customRange}</option>
            </select>
          </div>

          {filterType === 'custom' && (
            <>
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">{t.from}</label>
                <input type="date" value={customStartDate} onChange={e => setCustomStartDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none" />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">{t.to}</label>
                <input type="date" value={customEndDate} onChange={e => setCustomEndDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none" />
              </div>
              <button type="button" onClick={loadSummary}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                {t.apply}
              </button>
            </>
          )}

          <div className="flex-1" />

          <button type="button" onClick={handleExportExcel}
            disabled={isExporting || !summary?.transactions.length}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExporting ? t.exporting : t.exportExcel}
          </button>

          <button type="button" onClick={handlePrint}
            disabled={isPrinting || !summary?.transactions.length}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            {isPrinting ? t.printing : t.printReport}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
            <div className={isRtl ? 'text-right' : ''}>
              <p className="text-sm text-gray-500">{t.totalRevenue}</p>
              <p className="text-2xl font-bold text-green-600">
                {isLoading ? '...' : formatCurrency(summary?.totalRevenue || 0)}
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
            <div className={isRtl ? 'text-right' : ''}>
              <p className="text-sm text-gray-500">{t.totalExpenses}</p>
              <p className="text-2xl font-bold text-red-600">
                {isLoading ? '...' : formatCurrency(totalExpenses + totalPurchases + totalPayroll)}
              </p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
            <div className={isRtl ? 'text-right' : ''}>
              <p className="text-sm text-gray-500">{t.netProfit}</p>
              <p className={`text-2xl font-bold ${profitData?.isProfit ? 'text-green-600' : 'text-red-600'}`}>
                {isLoading ? '...' : formatCurrency(profitData?.profit?.netProfit || 0)}
              </p>
            </div>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${profitData?.isProfit ? 'bg-green-100' : 'bg-red-100'}`}>
              <svg className={`w-6 h-6 ${profitData?.isProfit ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
            <div className={isRtl ? 'text-right' : ''}>
              <p className="text-sm text-gray-500">{t.cashBalance}</p>
              <p className="text-lg font-bold text-blue-600">
                {isLoading ? '...' : formatCurrency(accountBalances?.cash || 0)}
              </p>
              <p className="text-sm text-gray-500 mt-1">{t.bankBalance}</p>
              <p className="text-lg font-bold text-blue-600">
                {isLoading ? '...' : formatCurrency(accountBalances?.bank || 0)}
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Module Navigation */}
      <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
        <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.financialModules}</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <button onClick={() => handleModuleChange('expenses')}
            className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-red-300 transition-colors flex flex-col items-center gap-2">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
            <span className="text-sm font-medium text-gray-700">{t.expenses}</span>
            <span className="text-xs text-red-600 font-semibold">{formatCurrency(totalExpenses)}</span>
          </button>
          
          <button onClick={() => handleModuleChange('purchases')}
            className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-orange-300 transition-colors flex flex-col items-center gap-2">
            <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <span className="text-sm font-medium text-gray-700">{t.purchases}</span>
            <span className="text-xs text-orange-600 font-semibold">{formatCurrency(totalPurchases)}</span>
          </button>
          
          <button onClick={() => handleModuleChange('payroll')}
            className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-purple-300 transition-colors flex flex-col items-center gap-2">
            <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
            </svg>
            <span className="text-sm font-medium text-gray-700">{t.payroll}</span>
            <span className="text-xs text-purple-600 font-semibold">{formatCurrency(totalPayroll)}</span>
          </button>
          
          <button onClick={() => handleModuleChange('fixed-expenses')}
            className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-indigo-300 transition-colors flex flex-col items-center gap-2">
            <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="text-sm font-medium text-gray-700">{t.fixedExpenses}</span>
            <span className="text-xs text-indigo-600 font-semibold">{t.monthly}</span>
          </button>
          
          <button onClick={() => handleModuleChange('reports')}
            className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-blue-300 transition-colors flex flex-col items-center gap-2">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span className="text-sm font-medium text-gray-700">{t.reports}</span>
            <span className="text-xs text-blue-600 font-semibold">{t.analytics}</span>
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className={isRtl ? 'text-right' : ''}>
            <h2 className="text-lg font-semibold text-gray-800">{t.recentTransactions}</h2>
            {summary?.transactions.length ? (
              <p className="text-xs text-gray-500 mt-0.5">
                {summary.transactions.length} {t.transactions} — {txPage * TX_PER_PAGE + 1}–{Math.min((txPage + 1) * TX_PER_PAGE, summary.transactions.length)}
              </p>
            ) : null}
          </div>
        </div>
        
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">{t.loading}</div>
        ) : !summary?.transactions.length ? (
          <div className="p-8 text-center text-gray-500">{t.noTransactionsFound}</div>
        ) : (
          <>
            <div className="overflow-x-auto" dir={isRtl ? 'rtl' : 'ltr'}>
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-right' : 'text-left'}`}>{t.status}</th>
                    <th className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-right' : 'text-left'}`}>{t.dateTime}</th>
                    <th className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-right' : 'text-left'}`}>{t.labCode}</th>
                    <th className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-right' : 'text-left'}`}>{t.patientName}</th>
                    <th className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-right' : 'text-left'}`}>{t.testName}</th>
                    <th className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${isRtl ? 'text-left' : 'text-right'}`}>{t.price}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {summary.transactions
                    .slice(txPage * TX_PER_PAGE, (txPage + 1) * TX_PER_PAGE)
                    .map(transaction => {
                      const enhancedTx = transaction as any;
                      const hasDiscount = (enhancedTx.discount || 0) > 0;
                      const finalAmount = enhancedTx.finalAmount || transaction.testPrice;

                      return (
                        <tr
                          key={transaction.id}
                          onClick={() => { setSelectedTransaction(enhancedTx); setIsDetailModalOpen(true); }}
                          className={`hover:bg-gray-50 cursor-pointer transition-colors ${transaction.hasMissingPrice ? 'bg-yellow-50/50' : ''}`}
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            {transaction.hasMissingPrice ? (
                              <button type="button" onClick={e => { e.stopPropagation(); handleEditPrice(transaction); }}
                                className="text-yellow-600 hover:text-yellow-800" title={t.missingPrice}>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                              </button>
                            ) : (
                              <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{formatDateTime(transaction.dateTime)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-blue-600">{transaction.labCode}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-800">{transaction.patientName}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            <div className="flex flex-col">
                              <span>{transaction.testName}</span>
                              {enhancedTx.tests && enhancedTx.tests.length > 3 && (
                                <span className="text-xs text-blue-500">{t.viewAllTests(enhancedTx.tests.length)}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            {editingTransaction === transaction.id ? (
                              <div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                                <input type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)}
                                  className="w-24 px-2 py-1 text-right border border-gray-300 rounded focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                                  autoFocus
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') handleSavePrice(transaction.id, transaction.testName);
                                    if (e.key === 'Escape') handleCancelEdit();
                                  }} />
                                <button type="button" onClick={() => handleSavePrice(transaction.id, transaction.testName)}
                                  className="p-1 text-green-600 hover:text-green-800">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                  </svg>
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-col items-end">
                                {hasDiscount && (
                                  <span className="text-[10px] font-bold text-orange-500 leading-none mb-1"
                                    title={`${t.originalPrice}: ${formatCurrency(transaction.testPrice)}`}>$ OFF</span>
                                )}
                                <span className={`text-sm font-bold ${transaction.hasMissingPrice ? 'text-yellow-600' : 'text-green-600'}`}>
                                  {transaction.hasMissingPrice
                                    ? <span className="underline italic">{t.pending}</span>
                                    : formatCurrency(finalAmount)}
                                </span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {summary.transactions.length > TX_PER_PAGE && (
              <div className={`px-6 py-3 border-t border-gray-200 flex items-center justify-between bg-gray-50 ${isRtl ? 'flex-row-reverse' : ''}`}>
                <button type="button" onClick={() => setTxPage(p => Math.max(0, p - 1))} disabled={txPage === 0}
                  className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1">
                  {isRtl ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  )}
                  {t.previous}
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.ceil(summary.transactions.length / TX_PER_PAGE) }, (_, i) => (
                    <button key={i} type="button" onClick={() => setTxPage(i)}
                      className={`w-8 h-8 text-sm rounded-md ${i === txPage
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                      {i + 1}
                    </button>
                  ))}
                </div>

                <button type="button" onClick={() => setTxPage(p => Math.min(Math.ceil(summary.transactions.length / TX_PER_PAGE) - 1, p + 1))}
                  disabled={txPage >= Math.ceil(summary.transactions.length / TX_PER_PAGE) - 1}
                  className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1">
                  {t.next}
                  {isRtl ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );

  return (
    <div className="h-screen flex flex-col bg-gray-100" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className={`flex items-center gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
          <button type="button"
            onClick={activeModule === 'dashboard' ? onBack : () => setActiveModule('dashboard')}
            className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md"
            title={activeModule === 'dashboard' ? t.back : t.financeDashboard}>
            {isRtl ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            )}
          </button>
          <div className={isRtl ? 'text-right' : ''}>
            <h1 className="text-xl font-semibold text-gray-800">
              {activeModule === 'dashboard' ? t.financeDashboard :
               activeModule === 'expenses' ? t.expenses :
               activeModule === 'purchases' ? t.purchases :
               activeModule === 'payroll' ? t.payroll :
               activeModule === 'fixed-expenses' ? t.fixedExpenses :
               activeModule === 'reports' ? t.financialReports : t.financeDashboard}
            </h1>
            <p className="text-sm text-gray-500">
              {activeModule === 'dashboard' ? t.revenueTracking :
               activeModule === 'expenses' ? t.manageExpenses :
               activeModule === 'purchases' ? t.trackPurchases :
               activeModule === 'payroll' ? t.employeeSalary :
               activeModule === 'fixed-expenses' ? t.monthlyRecurring :
               activeModule === 'reports' ? t.financialAnalytics : t.financialManagement}
            </p>
          </div>
        </div>
        
        <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
          {/* Language Toggle Button */}
          <button
            type="button"
            onClick={toggleLang}
            className="px-3 py-2 text-sm font-semibold border-2 border-blue-500 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors flex items-center gap-1.5"
            title={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
            </svg>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>

          {activeModule === 'dashboard' && (
            <>
              <button type="button" onClick={onNavigateToPrices}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2 relative">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {t.priceList}
              </button>
              <button type="button" onClick={onNavigateToSettings}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {t.settings}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6">
        {renderActiveModule()}
      </div>

      {/* Detail Modal */}
      {isDetailModalOpen && selectedTransaction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-0 max-w-lg w-full max-h-[90vh] overflow-hidden animate-in fade-in zoom-in duration-200"
            dir={isRtl ? 'rtl' : 'ltr'}>
            <div className="bg-blue-600 px-6 py-4 flex items-center justify-between text-white">
              <h3 className="font-bold text-lg">{t.saleDetails} - #{selectedTransaction.labCode}</h3>
              <button onClick={() => setIsDetailModalOpen(false)} className="hover:bg-blue-500 p-1 rounded-full transition-colors">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-170px)]">
              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                  <p className="text-gray-500">{t.patient}</p>
                  <p className="font-bold text-gray-800">{selectedTransaction.patientName}</p>
                </div>
                <div>
                  <p className="text-gray-500">{t.date}</p>
                  <p className="font-bold text-gray-800">{formatDateTime(selectedTransaction.dateTime)}</p>
                </div>
                <div>
                  <p className="text-gray-500">{t.paymentMethod}</p>
                  <p className="font-bold uppercase text-blue-600">{selectedTransaction.paymentMethod || (lang === 'ar' ? 'نقدي' : 'cash')}</p>
                </div>
                {selectedTransaction.notes && (
                  <div className="col-span-2">
                    <p className="text-gray-500">{t.notes}</p>
                    <p className="italic text-gray-700">{selectedTransaction.notes}</p>
                  </div>
                )}
              </div>

              <div className="border border-gray-100 rounded-lg overflow-hidden mb-6">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className={`px-4 py-2 text-gray-600 uppercase text-[10px] font-bold ${isRtl ? 'text-right' : 'text-left'}`}>{t.testNameHeader}</th>
                      <th className={`px-4 py-2 text-gray-600 uppercase text-[10px] font-bold ${isRtl ? 'text-left' : 'text-right'}`}>{t.originalPrice}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {selectedTransaction.tests ? selectedTransaction.tests.map((test: any, idx: number) => (
                      <tr key={idx}>
                        <td className="px-4 py-2 text-gray-800">{test.name}</td>
                        <td className="px-4 py-2 text-right font-mono">{formatCurrency(test.price)}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td className="px-4 py-2 text-gray-800">{selectedTransaction.testName}</td>
                        <td className="px-4 py-2 text-right font-mono">{formatCurrency(selectedTransaction.testPrice)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-2 border-t border-gray-100 pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">{t.subtotal}</span>
                  <span className="font-mono">{formatCurrency(selectedTransaction.testPrice)}</span>
                </div>
                {selectedTransaction.discount > 0 && (
                  <div className="flex justify-between text-sm text-orange-600">
                    <span>{t.discount}</span>
                    <span className="font-mono">-{formatCurrency(selectedTransaction.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center mt-2 p-3 bg-green-50 rounded-lg">
                  <span className="font-bold text-gray-800">{t.finalTotal}</span>
                  <span className="text-xl font-bold text-green-700 font-mono">
                    {formatCurrency(selectedTransaction.finalAmount || selectedTransaction.testPrice)}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="px-6 py-4 bg-gray-50 flex justify-end">
              <button type="button" onClick={() => setIsDetailModalOpen(false)}
                className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium">
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Dialog */}
      {alertDialog.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
            <h3 className="text-lg font-semibold text-gray-800 mb-2">{alertDialog.title}</h3>
            <p className="text-gray-600 mb-6 whitespace-pre-line">{alertDialog.message}</p>
            <button type="button"
              onClick={() => setAlertDialog({ isOpen: false, title: '', message: '' })}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              {t.ok}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinanceDashboard;
