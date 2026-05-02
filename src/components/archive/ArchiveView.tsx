/**
 * ArchiveView Component
 * 
 * Displays archived reports in a searchable table with actions for:
 * - Opening/viewing reports
 * - Editing reports (load into dashboard)
 * - Reprinting reports
 * - Deleting reports with confirmation
 * 
 * Performance optimizations:
 * - Database-level pagination with lazy loading
 * - Debounced search to prevent excessive API calls
 * - Memory management with constant memory usage
 * - Optimized rendering with React.memo
 * - Configurable performance parameters
 * 
 * Requirements: 9.1, 9.2, 9.4, 9.5, 9.6
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { Report, ReportFilter, PaginatedReportQuery, PaginatedReportResult, ReportSummary, PerformanceConfig } from '../../types';
import { ConfirmDialog } from '../common/ConfirmDialog';

// Default pagination settings (will be overridden by performance config)
const DEFAULT_ITEMS_PER_PAGE = 50;
const DEFAULT_SEARCH_DEBOUNCE_MS = 300;

export interface ArchiveViewProps {
  /** Callback to navigate back */
  onBack?: () => void;
  /** Callback when user wants to edit a report */
  onEditReport?: (report: Report) => void;
  /** Callback when user wants to view a report */
  onViewReport?: (report: Report) => void;
}

/**
 * Custom hook for debounced search with configurable delay
 */
function useDebounceSearch(value: string, delay: number): string {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * ArchiveView - Searchable archive of saved reports with optimized performance
 */
export const ArchiveView: React.FC<ArchiveViewProps> = ({
  onBack,
  onEditReport,
  onViewReport,
}) => {
  // ============================================
  // Performance Configuration
  // ============================================
  
  const [performanceConfig, setPerformanceConfig] = useState<PerformanceConfig>({
    pageSize: DEFAULT_ITEMS_PER_PAGE,
    debounceMs: DEFAULT_SEARCH_DEBOUNCE_MS,
    queryTimeoutMs: 5000,
    enablePerformanceLogging: true
  });

  // Load performance configuration on mount
  useEffect(() => {
    const loadPerformanceConfig = async () => {
      if (window.electronAPI) {
        try {
          const config = await window.electronAPI.database.getPerformanceConfig();
          setPerformanceConfig(config);
        } catch (error) {
          console.warn('Failed to load performance config, using defaults:', error);
        }
      }
    };
    loadPerformanceConfig();
  }, []);
  // ============================================
  // State
  // ============================================
  
  const [reportSummaries, setReportSummaries] = useState<ReportSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Search filters
  const [searchName, setSearchName] = useState('');
  const [searchLabCode, setSearchLabCode] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  
  // Debounced search values with configurable delay
  const debouncedSearchName = useDebounceSearch(searchName, performanceConfig.debounceMs);
  const debouncedSearchLabCode = useDebounceSearch(searchLabCode, performanceConfig.debounceMs);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  
  // Delete confirmation dialog
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    reportSummary: ReportSummary | null;
  }>({ isOpen: false, reportSummary: null });
  
  // Reprint state
  const [reprintingId, setReprintingId] = useState<string | null>(null);
  
  // Alert dialog state
  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({ isOpen: false, title: '', message: '' });

  // ============================================
  // Load Reports with Pagination
  // ============================================
  
  const loadReports = useCallback(async (page: number = 1) => {
    if (!window.electronAPI) {
      setError('Database not available');
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Build filter from search criteria
      const filter: ReportFilter = {};
      
      const searchTerm = debouncedSearchName.trim();
      if (searchTerm) {
        // Pure number → search by lab code; otherwise search by patient name
        if (/^\d+$/.test(searchTerm)) {
          const labCodeNum = parseInt(searchTerm, 10);
          if (!isNaN(labCodeNum)) {
            filter.labCode = labCodeNum;
          }
        } else {
          filter.patientName = searchTerm;
        }
      }
      
      if (dateFrom) {
        filter.dateFrom = dateFrom;
      }
      
      if (dateTo) {
        filter.dateTo = dateTo;
      }
      
      // Build pagination query with configurable page size
      const query: PaginatedReportQuery = {
        limit: performanceConfig.pageSize,
        offset: (page - 1) * performanceConfig.pageSize,
        filters: Object.keys(filter).length > 0 ? filter : undefined,
        sortBy: 'createdAt',
        sortOrder: 'DESC'
      };
      
      const result: PaginatedReportResult = await window.electronAPI.database.getReportsPaginated(query);
      
      // Clear previous data and set new data
      setReportSummaries(result.reports);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
      setCurrentPage(result.currentPage);
      
    } catch (err) {
      console.error('Failed to load reports:', err);
      setError('Failed to load reports. Please try again.');
      // Clear data on error
      setReportSummaries([]);
      setTotalCount(0);
      setTotalPages(0);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearchName, debouncedSearchLabCode, dateFrom, dateTo]);

  // Load reports on mount and when debounced filters change
  useEffect(() => {
    loadReports(1);
  }, [loadReports]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchName, debouncedSearchLabCode, dateFrom, dateTo]);

  // ============================================
  // Actions
  // ============================================
  
  /**
   * Handle search form submit
   */
  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    loadReports(1);
  }, [loadReports]);

  /**
   * Clear all search filters
   */
  const handleClearFilters = useCallback(() => {
    setSearchName('');
    setSearchLabCode('');
    setDateFrom('');
    setDateTo('');
  }, []);

  /**
   * Handle page navigation
   */
  const handlePageChange = useCallback((newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      loadReports(newPage);
    }
  }, [loadReports, totalPages]);

  /**
   * Open delete confirmation dialog
   */
  const handleDeleteClick = useCallback((reportSummary: ReportSummary) => {
    setDeleteConfirm({ isOpen: true, reportSummary });
  }, []);

  /**
   * Confirm and execute delete
   */
  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteConfirm.reportSummary || !window.electronAPI) return;
    
    try {
      await window.electronAPI.database.deleteReport(deleteConfirm.reportSummary.id);
      
      // Reload current page to reflect changes
      loadReports(currentPage);
      
      setDeleteConfirm({ isOpen: false, reportSummary: null });
    } catch (err) {
      console.error('Failed to delete report:', err);
      setAlertDialog({
        isOpen: true,
        title: 'خطأ',
        message: 'فشل في حذف التقرير. يرجى المحاولة مرة أخرى.',
      });
    }
  }, [deleteConfirm.reportSummary, loadReports, currentPage]);

  /**
   * Cancel delete
   */
  const handleDeleteCancel = useCallback(() => {
    setDeleteConfirm({ isOpen: false, reportSummary: null });
  }, []);

  /**
   * Load full report data for editing
   */
  const handleEditReport = useCallback(async (reportSummary: ReportSummary) => {
    if (!window.electronAPI || !onEditReport) return;
    
    try {
      const fullReport = await window.electronAPI.database.getFullReportById(reportSummary.id);
      if (fullReport) {
        onEditReport(fullReport);
      } else {
        setAlertDialog({
          isOpen: true,
          title: 'خطأ',
          message: 'لم يتم العثور على التقرير.',
        });
      }
    } catch (err) {
      console.error('Failed to load full report:', err);
      setAlertDialog({
        isOpen: true,
        title: 'خطأ',
        message: 'فشل في تحميل التقرير. يرجى المحاولة مرة أخرى.',
      });
    }
  }, [onEditReport]);

  /**
   * Load full report data for viewing
   */
  const handleViewReport = useCallback(async (reportSummary: ReportSummary) => {
    if (!window.electronAPI || !onViewReport) return;
    
    try {
      const fullReport = await window.electronAPI.database.getFullReportById(reportSummary.id);
      if (fullReport) {
        onViewReport(fullReport);
      } else {
        setAlertDialog({
          isOpen: true,
          title: 'خطأ',
          message: 'لم يتم العثور على التقرير.',
        });
      }
    } catch (err) {
      console.error('Failed to load full report:', err);
      setAlertDialog({
        isOpen: true,
        title: 'خطأ',
        message: 'فشل في تحميل التقرير. يرجى المحاولة مرة أخرى.',
      });
    }
  }, [onViewReport]);

  /**
   * Reprint a report
   */
  const handleReprint = useCallback(async (reportSummary: ReportSummary) => {
    if (!window.electronAPI) return;
    
    setReprintingId(reportSummary.id);
    
    try {
      // Load full report data first
      const fullReport = await window.electronAPI.database.getFullReportById(reportSummary.id);
      if (!fullReport) {
        throw new Error('Report not found');
      }
      
      // Import print engine functions
      const { calculatePages, generatePrintHTML } = await import('../../services/printEngine');
      
      // Get settings for print
      const settings = await window.electronAPI.database.getSettings();
      
      // Get templates for the report tests
      const templates = await window.electronAPI.database.getTemplates();
      
      // Build selected tests from report
      const selectedTests = fullReport.tests.map((test: any) => {
        const template = templates.find(t => t.id === test.templateId);
        return {
          templateId: test.templateId,
          template: template || {
            id: test.templateId,
            name: test.templateName,
            category: test.category,
            isComplex: false,
            fields: [],
            createdAt: '',
            updatedAt: '',
          },
          fields: test.fields,
        };
      });
      
      // Calculate pages and generate HTML
      const pages = calculatePages(fullReport, selectedTests, settings);
      
      // Update print date
      const printDate = new Date().toISOString();
      const pagesWithPrintDate = pages.map(page => ({
        ...page,
        footer: { ...page.footer, printDate },
      }));
      
      const html = generatePrintHTML(pagesWithPrintDate, settings.reportTheme);
      
      // Update report with new print date
      const updatedReport = { ...fullReport, printDate, updatedAt: new Date().toISOString() };
      await window.electronAPI.database.updateReport(updatedReport);
      
      // Print
      await window.electronAPI.print(html);
      
      // Reload current page to reflect updated print date
      loadReports(currentPage);
      
    } catch (err) {
      console.error('Failed to reprint report:', err);
      setAlertDialog({
        isOpen: true,
        title: 'خطأ',
        message: 'فشل في إعادة طباعة التقرير. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setReprintingId(null);
    }
  }, [loadReports, currentPage]);

  // ============================================
  // Format Helpers
  // ============================================
  
  const formatDate = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  // ============================================
  // Memoized Components for Performance
  // ============================================
  
  const ReportRow = React.memo<{ reportSummary: ReportSummary }>(({ reportSummary }) => (
    <tr key={reportSummary.id} className="hover:bg-gray-50">
      <td className="px-6 py-4 whitespace-nowrap">
        <span className="font-mono font-semibold text-blue-600">
          {reportSummary.labCode}
        </span>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <span className="font-arabic text-gray-900" dir="rtl">
          {reportSummary.patient_name || '-'}
        </span>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
        {reportSummary.testCount} test{reportSummary.testCount !== 1 ? 's' : ''}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
        {formatDate(reportSummary.testDate)}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
        {reportSummary.printDate ? formatDate(reportSummary.printDate) : '-'}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
        <div className="flex justify-end gap-2">
          {/* View Button */}
          {onViewReport && (
            <button
              type="button"
              onClick={() => handleViewReport(reportSummary)}
              className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
              title="View Report"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </button>
          )}
          
          {/* Edit Button */}
          {onEditReport && (
            <button
              type="button"
              onClick={() => handleEditReport(reportSummary)}
              className="p-1.5 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded"
              title="Edit Report"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
          
          {/* Reprint Button */}
          <button
            type="button"
            onClick={() => handleReprint(reportSummary)}
            disabled={reprintingId === reportSummary.id}
            className="p-1.5 text-gray-600 hover:text-purple-600 hover:bg-purple-50 rounded disabled:opacity-50"
            title="Reprint Report"
          >
            {reprintingId === reportSummary.id ? (
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
            )}
          </button>
          
          {/* Delete Button — only for unprinted reports */}
          {!reportSummary.printDate && (
            <button
              type="button"
              onClick={() => handleDeleteClick(reportSummary)}
              className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded"
              title="حذف التقرير (غير مطبوع)"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
        </div>
      </td>
    </tr>
  ));

  // ============================================
  // Render
  // ============================================
  
  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md"
              aria-label="Back"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <h1 className="text-xl font-semibold text-gray-800">Report Archive</h1>
        </div>
        <div className="text-sm text-gray-500">
          {totalCount} report{totalCount !== 1 ? 's' : ''} found
        </div>
      </header>

      {/* Search Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-4 items-end">
          {/* Patient Name / Lab Code — unified search */}
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="searchName" className="block text-sm font-medium text-gray-700 mb-1">
              Patient Name / Lab Code
            </label>
            <input
              type="text"
              id="searchName"
              value={searchName}
              onChange={(e) => {
                const val = e.target.value;
                setSearchName(val);
                // If the value is a pure number, also set lab code search
                if (/^\d+$/.test(val.trim())) {
                  setSearchLabCode(val.trim());
                } else {
                  setSearchLabCode('');
                }
              }}
              placeholder="Search by name or lab code..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Date From */}
          <div className="w-40">
            <label htmlFor="dateFrom" className="block text-sm font-medium text-gray-700 mb-1">
              From Date
            </label>
            <input
              type="date"
              id="dateFrom"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Date To */}
          <div className="w-40">
            <label htmlFor="dateTo" className="block text-sm font-medium text-gray-700 mb-1">
              To Date
            </label>
            <input
              type="date"
              id="dateTo"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Search
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
            >
              Clear
            </button>
          </div>
        </form>
      </div>

      {/* Reports Table */}
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <svg className="animate-spin h-8 w-8 mx-auto text-blue-600" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <p className="mt-2 text-gray-600">Loading reports...</p>
            </div>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center text-red-600">
              <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => loadReports(1)}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Retry
              </button>
            </div>
          </div>
        ) : reportSummaries.length === 0 ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center text-gray-500">
              <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p>No reports found</p>
              <p className="text-sm mt-1">Try adjusting your search filters</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Lab Code
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Patient Name
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tests
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Test Date
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Print Date
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {reportSummaries.map((reportSummary) => (
                  <ReportRow key={reportSummary.id} reportSummary={reportSummary} />
                ))}
              </tbody>
            </table>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="bg-gray-50 px-6 py-3 flex items-center justify-between border-t border-gray-200">
                <div className="text-sm text-gray-500">
                  Showing {((currentPage - 1) * performanceConfig.pageSize) + 1} to {Math.min(currentPage * performanceConfig.pageSize, totalCount)} of {totalCount} reports
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {deleteConfirm.isOpen && deleteConfirm.reportSummary && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Delete Report</h3>
            </div>
            
            <p className="text-gray-600 mb-2">
              Are you sure you want to permanently delete this report?
            </p>
            <div className="bg-gray-50 rounded-md p-3 mb-4">
              <p className="text-sm">
                <span className="font-medium">Lab Code:</span>{' '}
                <span className="font-mono text-blue-600">{deleteConfirm.reportSummary.labCode}</span>
              </p>
              <p className="text-sm">
                <span className="font-medium">Patient:</span>{' '}
                <span className="font-arabic" dir="rtl">{deleteConfirm.reportSummary.patient_name || 'N/A'}</span>
              </p>
              <p className="text-sm">
                <span className="font-medium">Date:</span>{' '}
                {formatDate(deleteConfirm.reportSummary.testDate)}
              </p>
            </div>
            <p className="text-sm text-red-600 mb-4">
              This action cannot be undone.
            </p>
            
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleDeleteCancel}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Dialog */}
      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={alertDialog.title}
        message={alertDialog.message}
        confirmText="حسناً"
        variant="warning"
        showCancel={false}
        onConfirm={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
        onCancel={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

export default ArchiveView;
