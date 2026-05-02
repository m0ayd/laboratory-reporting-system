/**
 * ReportFooter Component
 * 
 * Displays the report footer with address (Arabic), phone, email, and print date.
 * Used in both live preview and printed reports.
 * Footer is positioned at the absolute bottom of the A4 page.
 * 
 * Requirements: 7.4
 */

import React from 'react';
import type { FooterData } from '../../types';

export interface ReportFooterProps {
  /** Footer data containing contact info and print date */
  footer: FooterData;
  /** Current page number */
  pageNumber: number;
  /** Total number of pages */
  totalPages: number;
  /** Optional CSS class name */
  className?: string;
  /** Page number format: 'default' = "Page X of Y", 'underscore' = "X_Y" */
  pageNumberFormat?: 'default' | 'underscore';
}

/**
 * Format print date for display
 */
function formatPrintDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateString;
  }
}

/**
 * ReportFooter - Displays contact info, signature line, and print date
 * 
 * Features:
 * - Arabic address with RTL rendering (right-aligned)
 * - Phone and email
 * - Signature line
 * - Auto-generated print date
 * - Page numbering (Page X of Y)
 * - Fixed at bottom of A4 page
 */
export const ReportFooter: React.FC<ReportFooterProps> = ({
  footer,
  pageNumber,
  totalPages,
  className = '',
  pageNumberFormat = 'default',
}) => {
  const pageNumberText = pageNumberFormat === 'underscore' 
    ? `${pageNumber}_${totalPages}` 
    : `Page ${pageNumber} of ${totalPages}`;

  return (
    <div className={className}>
      {/* Footer Box - matching header style */}
      <div className="border border-gray-300 rounded bg-gray-50 py-2">
        <div className="flex justify-between items-start text-xs">
          {/* Left section - Address and Contact (right-aligned for Arabic) */}
          <div className="flex-1 text-right pr-2">
            <p 
              className="font-arabic text-gray-600 m-0 p-0"
              dir="rtl"
              style={{ textAlign: 'right' }}
            >
              {footer.address}
            </p>
            <p className="text-gray-600 mt-0.5 text-right">
              Phone: {footer.phone}
            </p>
            {footer.email && (
              <p className="text-gray-600 text-right">
                Email: {footer.email}
              </p>
            )}
          </div>

          {/* Center - Signature Line */}
          <div className="flex-1 flex flex-col items-center">
            <div className="w-32 border-t border-gray-400 mt-4 pt-1 text-center text-gray-500">
              Signature
            </div>
          </div>

          {/* Right section - Print Date (left-aligned) */}
          <div className="flex-1 text-left pl-2">
            <p className="text-gray-600">
              Print Date: {formatPrintDate(footer.printDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Page Number */}
      <div className="text-center text-xs text-gray-500 mt-1">
        {pageNumberText}
      </div>
    </div>
  );
};

export default ReportFooter;
