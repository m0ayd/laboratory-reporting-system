/**
 * PatientInfoTable Component
 * 
 * Displays patient information in a compact table layout for reports.
 * Used in both live preview and printed reports.
 * 
 * Requirements: 7.3
 */

import React from 'react';
import type { PatientInfo } from '../../types';

export interface PatientInfoTableProps {
  /** Patient information */
  patientInfo: PatientInfo;
  /** Lab code for the report */
  labCode: number;
  /** Test date */
  testDate?: string;
  /** Optional CSS class name */
  className?: string;
}

/**
 * Format age with unit for display
 */
function formatAge(age: number, ageUnit: string): string {
  const unitLabels: Record<string, string> = {
    years: 'Y',
    months: 'M',
    days: 'D',
  };
  return `${age} ${unitLabels[ageUnit] || ageUnit}`;
}

/**
 * Format date for display
 */
function formatDate(dateString?: string): string {
  if (!dateString) return '-';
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
}

/**
 * PatientInfoTable - Compact patient information display
 * 
 * Features:
 * - Patient name (Arabic, RTL)
 * - Sex, Age, Lab Code
 * - Referred By
 * - Test Date
 */
export const PatientInfoTable: React.FC<PatientInfoTableProps> = ({
  patientInfo,
  labCode,
  testDate,
  className = '',
}) => {
  const sexDisplay = patientInfo.sex === 'male' ? 'Male' : 'Female';
  const ageDisplay = formatAge(patientInfo.age, patientInfo.ageUnit);

  return (
    <div className={`border border-gray-300 rounded bg-gray-50 p-2 mb-3 ${className}`}>
      <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-xs">
        {/* Row 1: Name, Sex, Age */}
        <div className="flex items-center gap-1">
          <span className="font-semibold text-gray-600">Name:</span>
          <span 
            className="font-arabic text-gray-900 truncate"
            dir="rtl"
            title={patientInfo.name}
          >
            {patientInfo.name || '-'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-semibold text-gray-600">Sex:</span>
          <span className="text-gray-900">{sexDisplay}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-semibold text-gray-600">Age:</span>
          <span className="text-gray-900">{ageDisplay}</span>
        </div>

        {/* Row 2: Lab Code, Referred By, Test Date */}
        <div className="flex items-center gap-1">
          <span className="font-semibold text-gray-600">Lab Code:</span>
          <span className="text-blue-700 font-mono font-semibold">{labCode}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-semibold text-gray-600">Ref. By:</span>
          <span className="text-gray-900 truncate" title={patientInfo.referredBy}>
            {patientInfo.referredBy || '-'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-semibold text-gray-600">Test Date:</span>
          <span className="text-gray-900">{formatDate(testDate)}</span>
        </div>
      </div>
    </div>
  );
};

export default PatientInfoTable;
