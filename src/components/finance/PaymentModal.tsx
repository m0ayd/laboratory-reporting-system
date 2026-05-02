/**
 * PaymentModal Component
 * 
 * Modal that appears when user clicks Save or Print to collect payment information.
 * Shows selected tests, prices, discount, and payment method selection.
 * 
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7
 */

import React, { useState, useEffect, useMemo } from 'react';
import type { TestForPayment, PaymentData } from '../../types/finance';
import { financeT, type FinanceLang } from './financeTranslations';

export interface PaymentModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Tests selected for payment */
  tests: TestForPayment[];
  /** Patient name for display */
  patientName: string;
  /** Lab code for display */
  labCode: number;
  /** Action being performed (save or print) */
  action: 'save' | 'print';
  /** Callback when payment is confirmed */
  onConfirm: (paymentData: PaymentData) => void;
  /** Callback when modal is cancelled */
  onCancel: () => void;
  /** Whether the operation is in progress */
  isProcessing?: boolean;
  /** Language for translation */
  lang?: FinanceLang;
}

/**
 * PaymentModal - Collects payment information before save/print
 */
export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  tests,
  patientName,
  labCode,
  action,
  onConfirm,
  onCancel,
  isProcessing = false,
  lang = 'ar',
}) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  // ============================================
  // State
  // ============================================
  
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'mobile'>('cash');
  const [discount, setDiscount] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');

  // ============================================
  // Calculations
  // ============================================
  
  // Filter out tests with blank/empty values (only show filled tests)
  const filledTests = useMemo(() => {
    return tests.filter(test => test.name && test.name.trim() !== '');
  }, [tests]);

  // Calculate totals
  const subtotal = useMemo(() => {
    return filledTests.reduce((sum, test) => sum + test.price, 0);
  }, [filledTests]);

  const finalAmount = useMemo(() => {
    return Math.max(0, subtotal - discount);
  }, [subtotal, discount]);

  // ============================================
  // Effects
  // ============================================
  
  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setPaymentMethod('cash');
      setDiscount(0);
      setNotes('');
    }
  }, [isOpen]);

  // ============================================
  // Handlers
  // ============================================
  
  const handleConfirm = () => {
    const paymentData: PaymentData = {
      paymentMethod,
      discount,
      finalAmount,
      notes: notes.trim() || undefined,
    };
    onConfirm(paymentData);
  };

  const handleDiscountChange = (value: string) => {
    const numValue = parseFloat(value) || 0;
    // Ensure discount doesn't exceed subtotal
    setDiscount(Math.min(numValue, subtotal));
  };

  // ============================================
  // Render
  // ============================================
  
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden" dir={isRtl ? 'rtl' : 'ltr'}>
        {/* Header */}
        <div className={`bg-blue-600 text-white px-6 py-4 ${isRtl ? 'text-right' : ''}`}>
          <h2 className="text-xl font-semibold">
            {action === 'save' ? t.saveReportPayment : t.printReportPayment}
          </h2>
          <p className="text-blue-100 text-sm mt-1">
            {t.labCodeLabel} {labCode} | {t.patientLabel} {patientName || t.unknown}
          </p>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Selected Tests */}
          <div className="mb-6">
            <h3 className={`text-lg font-medium text-gray-800 mb-3 ${isRtl ? 'text-right' : ''}`}>{t.selectedTests}</h3>
            {filledTests.length === 0 ? (
              <div className="text-gray-500 text-center py-4">
                {t.noTestsFound}
              </div>
            ) : (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className={`px-4 py-3 text-sm font-medium text-gray-700 ${isRtl ? 'text-right' : 'text-left'}`}>{t.testNameHeader}</th>
                      <th className={`px-4 py-3 text-sm font-medium text-gray-700 ${isRtl ? 'text-left' : 'text-right'}`}>{t.priceHeader}</th>
                      <th className="px-4 py-3 text-center text-sm font-medium text-gray-700">{t.statusHeader}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filledTests.map((test, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className={`px-4 py-3 text-sm text-gray-800 ${isRtl ? 'text-right' : 'text-left'}`}>{test.name}</td>
                        <td className={`px-4 py-3 text-sm text-gray-800 font-mono ${isRtl ? 'text-left' : 'text-right'}`}>
                          {test.price.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {test.hasMissingPrice ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              {t.missingPrice}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              {t.priced}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payment Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Payment Method */}
            <div>
              <label className={`block text-sm font-medium text-gray-700 mb-3 ${isRtl ? 'text-right' : ''}`}>
                {t.paymentMethod}
              </label>
              <div className="space-y-2">
                <label className={`flex items-center ${isRtl ? 'flex-row-reverse justify-end' : ''}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cash"
                    checked={paymentMethod === 'cash'}
                    onChange={(e) => setPaymentMethod(e.target.value as 'cash')}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className={`text-sm text-gray-700 ${isRtl ? 'mr-2' : 'ml-2'}`}>{t.cash}</span>
                </label>
                <label className={`flex items-center ${isRtl ? 'flex-row-reverse justify-end' : ''}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="mobile"
                    checked={paymentMethod === 'mobile'}
                    onChange={(e) => setPaymentMethod(e.target.value as 'mobile')}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className={`text-sm text-gray-700 ${isRtl ? 'mr-2' : 'ml-2'}`}>{t.mobileApp}</span>
                </label>
              </div>
            </div>

            {/* Discount */}
            <div>
              <label htmlFor="discount" className={`block text-sm font-medium text-gray-700 mb-2 ${isRtl ? 'text-right' : ''}`}>
                {t.discountLabel}
              </label>
              <input
                type="number"
                id="discount"
                min="0"
                max={subtotal}
                step="0.01"
                value={discount}
                onChange={(e) => handleDiscountChange(e.target.value)}
                className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${isRtl ? 'text-right' : ''}`}
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="mt-6">
            <label htmlFor="notes" className={`block text-sm font-medium text-gray-700 mb-2 ${isRtl ? 'text-right' : ''}`}>
              {t.notesOptionalLabel}
            </label>
            <textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${isRtl ? 'text-right' : ''}`}
              placeholder={t.notesPlaceholder}
            />
          </div>

          {/* Price Summary */}
          <div className="mt-6 bg-gray-50 rounded-lg p-4">
            <div className="space-y-2">
              <div className={`flex justify-between text-sm ${isRtl ? 'flex-row-reverse' : ''}`}>
                <span className="text-gray-600">{t.subtotalLabel}</span>
                <span className="font-mono">{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className={`flex justify-between text-sm ${isRtl ? 'flex-row-reverse' : ''}`}>
                  <span className="text-gray-600">{t.discountRow}</span>
                  <span className="font-mono text-red-600">-{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="border-t border-gray-200 pt-2">
                <div className={`flex justify-between text-lg font-semibold ${isRtl ? 'flex-row-reverse' : ''}`}>
                  <span className="text-gray-800">{t.totalAmount}</span>
                  <span className="font-mono text-blue-600">{finalAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={`bg-gray-50 px-6 py-4 flex items-center ${isRtl ? 'justify-start space-x-reverse' : 'justify-end'} space-x-3`}>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isProcessing || filledTests.length === 0}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isProcessing ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                {t.processing}
              </>
            ) : (
              <>
                {action === 'save' ? t.confirmSave : t.confirmPrint}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;