/**
 * Advanced Filters Component
 * 
 * Provides comprehensive filtering capabilities for financial data.
 * Requirements: 11.1, 11.2, 11.3, 11.4
 */

import React, { useState, useEffect } from 'react';
import type { DateFilter, DateFilterType } from '../../types/finance';

export interface AdvancedFilterState {
  dateFilter: DateFilter;
  transactionType: string;
  category: string;
  paymentMethod: string;
  amountRange: {
    min: string;
    max: string;
  };
}

interface AdvancedFiltersProps {
  filters: AdvancedFilterState;
  onFiltersChange: (filters: AdvancedFilterState) => void;
  onApplyFilters: () => void;
  onClearFilters: () => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}

const TRANSACTION_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'revenue', label: 'Revenue' },
  { value: 'expense', label: 'Expense' },
  { value: 'purchase', label: 'Purchase' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'fixed_expense', label: 'Fixed Expense' },
];

const EXPENSE_CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'Electricity', label: 'Electricity' },
  { value: 'Maintenance', label: 'Maintenance' },
  { value: 'Cleaning', label: 'Cleaning' },
  { value: 'Office Supplies', label: 'Office Supplies' },
  { value: 'Equipment', label: 'Equipment' },
  { value: 'Other', label: 'Other' },
];

const PAYMENT_METHODS = [
  { value: '', label: 'All Methods' },
  { value: 'cash', label: 'Cash' },
  { value: 'mobile', label: 'Mobile App' },
];

export const AdvancedFilters: React.FC<AdvancedFiltersProps> = ({
  filters,
  onFiltersChange,
  onApplyFilters,
  onClearFilters,
  isExpanded,
  onToggleExpanded,
}) => {
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // Initialize custom dates when filter changes
  useEffect(() => {
    if (filters.dateFilter.type === 'custom') {
      setCustomStartDate(filters.dateFilter.startDate ? new Date(filters.dateFilter.startDate).toISOString().split('T')[0] : '');
      setCustomEndDate(filters.dateFilter.endDate ? new Date(filters.dateFilter.endDate).toISOString().split('T')[0] : '');
    }
  }, [filters.dateFilter]);

  const handleDateFilterChange = (type: DateFilterType) => {
    let dateFilter: DateFilter = { type };
    
    if (type === 'custom') {
      dateFilter = {
        type: 'custom',
        startDate: customStartDate ? new Date(customStartDate).toISOString() : undefined,
        endDate: customEndDate ? new Date(customEndDate + 'T23:59:59').toISOString() : undefined,
      };
    }

    onFiltersChange({
      ...filters,
      dateFilter,
    });
  };

  const handleCustomDateChange = (field: 'start' | 'end', value: string) => {
    if (field === 'start') {
      setCustomStartDate(value);
    } else {
      setCustomEndDate(value);
    }

    if (filters.dateFilter.type === 'custom') {
      const startDate = field === 'start' ? value : customStartDate;
      const endDate = field === 'end' ? value : customEndDate;

      onFiltersChange({
        ...filters,
        dateFilter: {
          type: 'custom',
          startDate: startDate ? new Date(startDate).toISOString() : undefined,
          endDate: endDate ? new Date(endDate + 'T23:59:59').toISOString() : undefined,
        },
      });
    }
  };

  const handleFilterChange = (field: keyof AdvancedFilterState, value: any) => {
    onFiltersChange({
      ...filters,
      [field]: value,
    });
  };

  const hasActiveFilters = () => {
    return (
      filters.dateFilter.type !== 'last30days' ||
      filters.transactionType !== '' ||
      filters.category !== '' ||
      filters.paymentMethod !== '' ||
      filters.amountRange.min !== '' ||
      filters.amountRange.max !== ''
    );
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      {/* Filter Header */}
      <div className="px-4 py-3 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onToggleExpanded}
            className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900"
          >
            <svg 
              className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            Advanced Filters
            {hasActiveFilters() && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Active
              </span>
            )}
          </button>
          
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onApplyFilters}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Apply
            </button>
            {hasActiveFilters() && (
              <button
                type="button"
                onClick={onClearFilters}
                className="px-3 py-1 text-sm text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter Content */}
      {isExpanded && (
        <div className="p-4 space-y-4">
          {/* Date Range Filter */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date Range
              </label>
              <select
                value={filters.dateFilter.type}
                onChange={e => handleDateFilterChange(e.target.value as DateFilterType)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              >
                <option value="today">Today</option>
                <option value="last7days">Last 7 Days</option>
                <option value="last30days">Last 30 Days</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Transaction Type
              </label>
              <select
                value={filters.transactionType}
                onChange={e => handleFilterChange('transactionType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              >
                {TRANSACTION_TYPES.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Category
              </label>
              <select
                value={filters.category}
                onChange={e => handleFilterChange('category', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              >
                {EXPENSE_CATEGORIES.map(category => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payment Method
              </label>
              <select
                value={filters.paymentMethod}
                onChange={e => handleFilterChange('paymentMethod', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              >
                {PAYMENT_METHODS.map(method => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Date Range */}
          {filters.dateFilter.type === 'custom' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={e => handleCustomDateChange('start', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={e => handleCustomDateChange('end', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          )}

          {/* Amount Range Filter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Minimum Amount
              </label>
              <input
                type="number"
                placeholder="0"
                value={filters.amountRange.min}
                onChange={e => handleFilterChange('amountRange', { ...filters.amountRange, min: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Maximum Amount
              </label>
              <input
                type="number"
                placeholder="No limit"
                value={filters.amountRange.max}
                onChange={e => handleFilterChange('amountRange', { ...filters.amountRange, max: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedFilters;