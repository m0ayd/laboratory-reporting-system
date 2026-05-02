/**
 * Payroll Management Component
 * 
 * Manages employee salary tracking with monthly payment history.
 * Requirements: 7.1, 7.2, 7.3, 7.4
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { PayrollEmployee, PayrollPayment, DateFilter } from '../../types/finance';
import ConfirmDialog from '../common/ConfirmDialog';
import { financeT, type FinanceLang } from './financeTranslations';

interface PayrollManagementProps {
  onClose?: () => void;
  lang?: FinanceLang;
}

export const PayrollManagement: React.FC<PayrollManagementProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [employees, setEmployees] = useState<PayrollEmployee[]>([]);
  const [payments, setPayments] = useState<PayrollPayment[]>([]);
  const [totalPayroll, setTotalPayroll] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; employee: PayrollEmployee | null }>({ isOpen: false, employee: null });
  
  // Form state
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<PayrollEmployee | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<PayrollEmployee | null>(null);
  
  const [employeeFormData, setEmployeeFormData] = useState({
    employeeName: '',
    monthlySalary: '',
  });
  
  const [paymentFormData, setPaymentFormData] = useState({
    employeeId: '',
    amount: '',
    month: new Date().toISOString().slice(0, 7), // YYYY-MM format
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });
  
  // Filter state
  const [dateFilter, setDateFilter] = useState<DateFilter>({ type: 'last30days' });
  const [employeeFilter, setEmployeeFilter] = useState<string>('');

  // Load data
  const loadData = useCallback(async () => {
    if (!window.electronAPI?.finance) return;
    
    setIsLoading(true);
    try {
      const [employeeList, paymentList, total] = await Promise.all([
        window.electronAPI.finance.getPayrollEmployees(),
        window.electronAPI.finance.getPayrollPayments(employeeFilter || undefined, dateFilter),
        window.electronAPI.finance.getTotalPayroll(dateFilter)
      ]);
      
      setEmployees(employeeList);
      setPayments(paymentList);
      setTotalPayroll(total);
      setError('');
    } catch (err) {
      console.error('Failed to load payroll data:', err);
      setError(t.failedToLoadPayroll);
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, employeeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle employee form submission
  const handleEmployeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.electronAPI?.finance) return;

    const monthlySalary = parseFloat(employeeFormData.monthlySalary);
    if (isNaN(monthlySalary) || monthlySalary <= 0) {
      setError(t.enterValidSalary);
      return;
    }

    if (!employeeFormData.employeeName.trim()) {
      setError(t.enterEmployeeName);
      return;
    }

    try {
      const employeeData = {
        employeeName: employeeFormData.employeeName.trim(),
        monthlySalary,
      };

      if (editingEmployee) {
        await window.electronAPI.finance.updatePayrollEmployee(editingEmployee.id, employeeData);
      } else {
        await window.electronAPI.finance.createPayrollEmployee(employeeData);
      }

      // Reset form and reload
      setEmployeeFormData({
        employeeName: '',
        monthlySalary: '',
      });
      setShowEmployeeForm(false);
      setEditingEmployee(null);
      await loadData();
    } catch (err) {
      console.error('Failed to save employee:', err);
      setError(t.failedToSaveEmployee);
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

    if (!paymentFormData.employeeId) {
      setError(t.selectEmployeeFirst);
      return;
    }

    try {
      const paymentData = {
        payrollId: paymentFormData.employeeId,
        amount,
        month: paymentFormData.month,
        date: paymentFormData.date,
        notes: paymentFormData.notes || undefined,
      };

      await window.electronAPI.finance.createPayrollPayment(paymentData);

      // Reset form and reload
      setPaymentFormData({
        employeeId: '',
        amount: '',
        month: new Date().toISOString().slice(0, 7),
        date: new Date().toISOString().split('T')[0],
        notes: '',
      });
      setShowPaymentForm(false);
      setSelectedEmployee(null);
      await loadData();
    } catch (err) {
      console.error('Failed to save payment:', err);
      setError(t.failedToSavePayment);
    }
  };

  // Handle edit employee
  const handleEditEmployee = (employee: PayrollEmployee) => {
    setEditingEmployee(employee);
    setEmployeeFormData({
      employeeName: employee.employeeName,
      monthlySalary: employee.monthlySalary.toString(),
    });
    setShowEmployeeForm(true);
  };

  // Handle delete employee
  const handleDeleteEmployee = async (employee: PayrollEmployee) => {
    setDeleteConfirm({ isOpen: true, employee });
  };

  const handleDeleteConfirmed = async () => {
    if (!window.electronAPI?.finance || !deleteConfirm.employee) return;
    try {
      await window.electronAPI.finance.deletePayrollEmployee(deleteConfirm.employee.id);
      setDeleteConfirm({ isOpen: false, employee: null });
      await loadData();
    } catch (err) {
      console.error('Failed to delete employee:', err);
      setError(t.failedToDeleteEmployee);
      setDeleteConfirm({ isOpen: false, employee: null });
    }
  };

  // Handle pay employee (quick payment)
  const handlePayEmployee = (employee: PayrollEmployee) => {
    setSelectedEmployee(employee);
    setPaymentFormData({
      employeeId: employee.id,
      amount: employee.monthlySalary.toString(),
      month: new Date().toISOString().slice(0, 7),
      date: new Date().toISOString().split('T')[0],
      notes: `Monthly salary payment for ${employee.employeeName}`,
    });
    setShowPaymentForm(true);
  };

  // Cancel forms
  const handleCancelEmployee = () => {
    setShowEmployeeForm(false);
    setEditingEmployee(null);
    setEmployeeFormData({
      employeeName: '',
      monthlySalary: '',
    });
  };

  const handleCancelPayment = () => {
    setShowPaymentForm(false);
    setSelectedEmployee(null);
    setPaymentFormData({
      employeeId: '',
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

  // Get employee name by ID
  const getEmployeeName = (employeeId: string) => {
    const employee = employees.find(emp => emp.id === employeeId);
    return employee?.employeeName || 'Unknown Employee';
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
          <div className={isRtl ? 'text-right' : ''}>
            <h2 className="text-xl font-semibold text-gray-800">{t.payrollManagement}</h2>
            <p className="text-sm text-gray-600 mt-1">
              {t.totalPayrollLabel} <span className="font-semibold text-purple-600">{formatCurrency(totalPayroll)}</span>
              <span className="mx-4">{t.employeesCount} <span className="font-semibold">{employees.length}</span></span>
            </p>
          </div>
          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button onClick={() => setShowEmployeeForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t.addEmployee}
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
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.employee}</label>
            <select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm">
              <option value="">{t.allEmployees}</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.employeeName}</option>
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

      {/* Add/Edit Employee Form */}
      {showEmployeeForm && (
        <div className="p-6 bg-blue-50 border-b border-gray-200">
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>
            {editingEmployee ? t.editEmployee : t.addNewEmployee}
          </h3>
          <form onSubmit={handleEmployeeSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.employeeName}</label>
              <input type="text" value={employeeFormData.employeeName}
                onChange={(e) => setEmployeeFormData(prev => ({ ...prev, employeeName: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder={t.enterEmployeeName} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.monthlySalary}</label>
              <input type="number" step="0.01" min="0" value={employeeFormData.monthlySalary}
                onChange={(e) => setEmployeeFormData(prev => ({ ...prev, monthlySalary: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder={t.enterMonthlySalary} required />
            </div>
            <div className={`md:col-span-2 flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">
                {editingEmployee ? t.updateEmployee : t.addEmployee}
              </button>
              <button type="button" onClick={handleCancelEmployee}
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
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.employee} *</label>
              <select value={paymentFormData.employeeId}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, employeeId: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md" required>
                <option value="">{t.selectEmployee}</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeName} ({t.monthlySalaryShort} {formatCurrency(emp.monthlySalary)})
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
        {/* Employees List */}
        <div>
          <h3 className={`text-lg font-medium text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.employees}</h3>
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-500 mt-2">{t.loadingEmployees}</p>
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-8">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
              </svg>
              <p className="text-gray-500">{t.noEmployeesFound}</p>
              <p className="text-sm text-gray-400">{t.addFirstEmployee}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {employees.map((employee) => (
                <div key={employee.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
                    <div className={isRtl ? 'text-right' : ''}>
                      <h4 className="font-medium text-gray-800">{employee.employeeName}</h4>
                      <p className="text-sm text-gray-600">
                        {t.monthlySalaryDisplay} <span className="font-medium text-purple-600">{formatCurrency(employee.monthlySalary)}</span>
                      </p>
                    </div>
                    <div className={`flex items-center gap-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
                      <button onClick={() => handlePayEmployee(employee)} className="p-2 text-green-600 hover:text-green-800" title={t.payEmployee}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                        </svg>
                      </button>
                      <button onClick={() => handleEditEmployee(employee)} className="p-2 text-blue-600 hover:text-blue-800" title={t.edit}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button onClick={() => handleDeleteEmployee(employee)} className="p-2 text-red-600 hover:text-red-800" title={t.delete}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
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
                      <h4 className="font-medium text-gray-800">{getEmployeeName(payment.payrollId)}</h4>
                      <p className="text-sm text-gray-600">{formatMonth(payment.month)} • {formatDate(payment.date)}</p>
                      {payment.notes && <p className="text-xs text-gray-500 mt-1">{payment.notes}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-purple-600">{formatCurrency(payment.amount)}</p>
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
        title={t.deleteEmployeeTitle}
        message={t.deleteEmployeeMsg(deleteConfirm.employee?.employeeName ?? '')}
        confirmText={t.delete}
        variant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteConfirm({ isOpen: false, employee: null })}
      />
    </div>
  );
};

export default PayrollManagement;