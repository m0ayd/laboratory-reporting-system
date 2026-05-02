/**
 * Financial Reports Dashboard Component
 * Charts: Recharts (SVG-based, print-friendly, zero-lag rendering)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart, Bar, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts';
import type { DateFilter, DateFilterType, Transaction } from '../../types/finance';
import ConfirmDialog from '../common/ConfirmDialog';
import { financeT, type FinanceLang } from './financeTranslations';

interface FinancialReportsProps {
  onClose?: () => void;
  lang?: FinanceLang;
}

interface ReportData {
  totalRevenue: number;
  totalExpenses: number;
  totalPurchases: number;
  totalPayroll: number;
  netProfit: number;
  transactionCount: number;
  dailyTrends: Array<{ date: string; revenue: number; expenses: number }>;
  categoryBreakdown: Array<{ category: string; amount: number; percentage: number }>;
}

// ── helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number) { return n.toLocaleString(); }
function fmtPct(n: number) { return `${n.toFixed(1)}%`; }

/** Aggregate transactions by calendar day → { date, revenue } */
function buildDailyRevenue(
  transactions: Transaction[],
  daysCount: number,
): Record<string, number> {
  const map: Record<string, number> = {};
  const today = new Date();
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    map[d.toISOString().split('T')[0]] = 0;
  }
  for (const tx of transactions) {
    const day = tx.dateTime.split('T')[0];
    if (day in map) map[day] = (map[day] || 0) + (tx.testPrice ?? 0);
  }
  return map;
}

// ── custom tooltip ────────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-sm">
      <p className="font-semibold text-gray-700 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
};

// ── component ─────────────────────────────────────────────────────────────────

export const FinancialReports: React.FC<FinancialReportsProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [alertDialog, setAlertDialog] = useState({ isOpen: false, message: '' });

  const [dateFilter, setDateFilter] = useState<DateFilter>({ type: 'last30days' });
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const getDateFilter = useCallback((): DateFilter => {
    if (dateFilter.type === 'custom') {
      return {
        type: 'custom',
        startDate: customStartDate ? new Date(customStartDate).toISOString() : undefined,
        endDate: customEndDate ? new Date(customEndDate + 'T23:59:59').toISOString() : undefined,
      };
    }
    return dateFilter;
  }, [dateFilter, customStartDate, customEndDate]);

  const loadReportData = useCallback(async () => {
    if (!window.electronAPI?.finance) return;
    setIsLoading(true);
    setError('');
    try {
      const filter = getDateFilter();
      const daysCount =
        filter.type === 'today' ? 1 :
        filter.type === 'last7days' ? 7 : 30;

      const [transactions, expenses, purchases, payroll, profitData] = await Promise.all([
        window.electronAPI.finance.getTransactions(filter),
        window.electronAPI.finance.getTotalExpenses(filter),
        window.electronAPI.finance.getTotalPurchases(filter),
        window.electronAPI.finance.getTotalPayroll(filter),
        window.electronAPI.finance.getProfitSummary(
          filter,
          await window.electronAPI.finance.getDefaultProfitSettings(),
        ),
      ]);

      // Build real daily revenue from actual transactions
      const revenueByDay = buildDailyRevenue(transactions, daysCount);

      // For expenses we spread total evenly (no per-day expense data in current schema)
      const totalExp = expenses + purchases + payroll;
      const expPerDay = daysCount > 0 ? totalExp / daysCount : 0;

      const dailyTrends = Object.entries(revenueByDay).map(([date, revenue]) => ({
        date: daysCount <= 7 ? date.slice(5) : date.slice(5), // MM-DD
        revenue,
        expenses: Math.round(expPerDay),
      }));

      const totalRevenue = transactions.reduce(
        (s: number, t: Transaction) => s + (t.testPrice ?? 0), 0,
      );

      const categoryBreakdown = [
        { category: 'Expenses', amount: expenses },
        { category: 'Purchases', amount: purchases },
        { category: 'Payroll', amount: payroll },
      ]
        .filter(c => c.amount > 0)
        .map(c => ({
          ...c,
          percentage: totalExp > 0 ? (c.amount / totalExp) * 100 : 0,
        }));

      setReportData({
        totalRevenue,
        totalExpenses: expenses,
        totalPurchases: purchases,
        totalPayroll: payroll,
        netProfit: profitData?.profit?.netProfit ?? 0,
        transactionCount: transactions.length,
        dailyTrends,
        categoryBreakdown,
      });
    } catch (err) {
      console.error('Failed to load report data:', err);
      setError(t.failedToLoadReport);
    } finally {
      setIsLoading(false);
    }
  }, [getDateFilter]);

  useEffect(() => { loadReportData(); }, [loadReportData]);

  // Revenue vs Expenses bar data
  const revVsExpData = useMemo(() => {
    if (!reportData) return [];
    return [
      { name: t.revenue, value: reportData.totalRevenue, fill: '#22c55e' },
      { name: t.expenses, value: reportData.totalExpenses + reportData.totalPurchases + reportData.totalPayroll, fill: '#ef4444' },
      { name: t.netProfit, value: reportData.netProfit, fill: reportData.netProfit >= 0 ? '#3b82f6' : '#f97316' },
    ];
  }, [reportData, t]);

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      const filter = getDateFilter();
      const result = await window.electronAPI?.finance?.exportToExcel?.(filter, lang);
      if (result?.success) {
        setAlertDialog({ isOpen: true, message: t.reportExportedTo(result.filePath || '') });
      } else {
        setAlertDialog({ isOpen: true, message: `${t.exportFailed}: ${result?.error || 'Unknown error'}` });
      }
    } catch { setAlertDialog({ isOpen: true, message: t.failedToExport }); }
    finally { setIsExporting(false); }
  };

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      const filter = getDateFilter();
      await window.electronAPI?.finance?.printReport?.(filter);
    } catch { setAlertDialog({ isOpen: true, message: t.failedToPrint }); }
    finally { setIsPrinting(false); }
  };

  if (isLoading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
        <p className="text-gray-500">{t.loadingReportData}</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <p className="text-red-600 font-medium">{error}</p>
        <button onClick={loadReportData} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">{t.retry}</button>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex flex-col bg-gray-100 h-full" dir={isRtl ? 'rtl' : 'ltr'}>

        {/* Action bar */}
        <div className={`bg-white border-b border-gray-200 px-6 py-3 flex items-center ${isRtl ? 'justify-start' : 'justify-end'} gap-3 flex-shrink-0`}>
          <button type="button" onClick={handleExportPDF} disabled={isExporting}
            className={`px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 flex items-center gap-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExporting ? t.exporting : t.exportExcel}
          </button>
          <button type="button" onClick={handlePrint} disabled={isPrinting}
            className={`px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 flex items-center gap-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            {isPrinting ? t.printing : t.printA4}
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto p-6">

          {/* Filters */}
          <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">{t.dateRange}:</label>
                <select value={dateFilter.type}
                  onChange={e => setDateFilter({ type: e.target.value as DateFilterType })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none">
                  <option value="today">{t.today}</option>
                  <option value="last7days">{t.last7days}</option>
                  <option value="last30days">{t.last30days}</option>
                  <option value="custom">{t.customRange}</option>
                </select>
              </div>
              {dateFilter.type === 'custom' && (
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
                  <button type="button" onClick={loadReportData}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">{t.apply}</button>
                </>
              )}
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            {[
              { label: t.totalRevenue, value: reportData?.totalRevenue ?? 0, color: 'green' },
              { label: t.totalExpenses, value: (reportData?.totalExpenses ?? 0) + (reportData?.totalPurchases ?? 0) + (reportData?.totalPayroll ?? 0), color: 'red' },
              { label: t.netProfit, value: reportData?.netProfit ?? 0, color: (reportData?.netProfit ?? 0) >= 0 ? 'green' : 'red' },
              { label: t.transactions, value: reportData?.transactionCount ?? 0, color: 'blue', isCount: true },
            ].map(card => (
              <div key={card.label} className={`bg-white rounded-lg shadow-sm p-6 ${isRtl ? 'text-right' : ''}`}>
                <p className="text-sm text-gray-500">{card.label}</p>
                <p className={`text-2xl font-bold text-${card.color}-600`}>
                  {card.isCount ? card.value : fmt(card.value)}
                </p>
              </div>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">

            {/* Revenue vs Expenses – Bar chart */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className={`text-base font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.revenueVsExpenses}</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={revVsExpData} margin={{ top: 4, right: 8, left: 8, bottom: 4 }} style={{ direction: 'ltr' }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" name={t.amount} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {revVsExpData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              {/* Colour legend */}
              <div className={`flex justify-center gap-6 mt-2 text-xs text-gray-600 ${isRtl ? 'flex-row-reverse' : ''}`}>
                <span className={`flex items-center ${isRtl ? 'flex-row-reverse space-x-reverse' : ''} gap-1`}><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" />{t.revenue}</span>
                <span className={`flex items-center ${isRtl ? 'flex-row-reverse space-x-reverse' : ''} gap-1`}><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" />{t.expenses}</span>
                <span className={`flex items-center ${isRtl ? 'flex-row-reverse space-x-reverse' : ''} gap-1`}><span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" />{t.netProfit}</span>
              </div>
            </div>

            {/* Expense Breakdown */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className={`text-base font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.expenseBreakdown}</h3>
              {reportData?.categoryBreakdown.length ? (
                <div className="space-y-4 mt-2">
                  {reportData.categoryBreakdown.map((cat, i) => {
                    const colours = ['bg-red-500', 'bg-orange-500', 'bg-purple-500'];
                    const barColours = ['bg-red-200', 'bg-orange-200', 'bg-purple-200'];
                    const fillColours = ['bg-red-500', 'bg-orange-500', 'bg-purple-500'];
                    const catName = cat.category === 'Expenses' ? t.expenses : 
                                    cat.category === 'Purchases' ? t.purchases :
                                    cat.category === 'Payroll' ? t.payroll : cat.category;
                    return (
                      <div key={cat.category}>
                        <div className={`flex justify-between text-sm mb-1 ${isRtl ? 'flex-row-reverse' : ''}`}>
                          <span className={`flex items-center gap-2 ${isRtl ? 'flex-row-reverse space-x-reverse' : ''}`}>
                            <span className={`w-3 h-3 rounded-full ${colours[i % colours.length]}`} />
                            <span className="font-medium text-gray-700">{catName}</span>
                          </span>
                          <span className="text-gray-600">{fmt(cat.amount)} <span className="text-gray-400">({fmtPct(cat.percentage)})</span></span>
                        </div>
                        <div className={`w-full h-2 rounded-full ${barColours[i % barColours.length]}`} dir="ltr">
                          <div className={`h-2 rounded-full ${fillColours[i % fillColours.length]}`}
                            style={{ width: `${cat.percentage}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center text-gray-400 text-sm">{t.noExpenseData}</div>
              )}
            </div>
          </div>

          {/* Daily Trends – Line chart */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className={`text-base font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.dailyTrends}</h3>
            {reportData?.dailyTrends.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={reportData.dailyTrends} margin={{ top: 4, right: 16, left: 8, bottom: 4 }} style={{ direction: 'ltr' }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="revenue" name={t.revenue} stroke="#22c55e"
                    strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="expenses" name={t.expenses} stroke="#ef4444"
                    strokeWidth={2} dot={false} strokeDasharray="4 2" isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center text-gray-400 text-sm">{t.noTrendData}</div>
            )}
          </div>

        </div>
      </div>

      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={t.financeDashboard}
        message={alertDialog.message}
        confirmText={t.ok}
        showCancel={false}
        onConfirm={() => setAlertDialog({ isOpen: false, message: '' })}
        onCancel={() => setAlertDialog({ isOpen: false, message: '' })}
      />
    </>
  );
};

export default FinancialReports;
