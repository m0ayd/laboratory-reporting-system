/**
 * PatientInfoForm Component
 * 
 * Form for entering patient information including Name (Arabic), Sex, Age,
 * Lab Code, Referred By, and Test Date.
 * 
 * Requirements: 5.1, 5.5
 */

import React, { useCallback, useState, ChangeEvent } from 'react';
import type { PatientInfo, Gender, AgeUnit } from '../../types';

export interface PatientInfoFormProps {
  /** Current patient information */
  patientInfo: PatientInfo;
  /** Callback when patient info changes */
  onPatientInfoChange: (info: Partial<PatientInfo>) => void;
  /** Auto-generated lab code */
  labCode: number;
  /** Callback when lab code changes */
  onLabCodeChange?: (labCode: number) => void;
  /** Test date (user-editable) */
  testDate: string;
  /** Callback when test date changes */
  onTestDateChange: (date: string) => void;
  /** Whether the form is disabled */
  disabled?: boolean;
  /** Lab code validation error message */
  labCodeError?: string;
}

/**
 * PatientInfoForm - Form for patient information entry
 * 
 * Features:
 * - Patient Name field (Arabic, RTL)
 * - Sex selection (Male/Female)
 * - Age with unit selection (Years/Months/Days)
 * - Auto-generated Lab Code (read-only display)
 * - Referred By field
 * - Test Date field (تاريخ التحليل)
 */
export const PatientInfoForm: React.FC<PatientInfoFormProps> = ({
  patientInfo,
  onPatientInfoChange,
  labCode,
  onLabCodeChange,
  testDate,
  onTestDateChange,
  disabled = false,
  labCodeError,
}) => {
  /**
   * Handle text input changes
   */
  const handleNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    onPatientInfoChange({ name: e.target.value });
  }, [onPatientInfoChange]);

  const handleReferredByChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    onPatientInfoChange({ referredBy: e.target.value });
  }, [onPatientInfoChange]);

  /**
   * Handle sex selection
   */
  const handleSexChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    onPatientInfoChange({ sex: e.target.value as Gender });
  }, [onPatientInfoChange]);

  /**
   * Handle age input
   */
  const handleAgeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    onPatientInfoChange({ age: isNaN(value) ? 0 : value });
  }, [onPatientInfoChange]);

  /**
   * Handle age unit selection
   */
  const handleAgeUnitChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    onPatientInfoChange({ ageUnit: e.target.value as AgeUnit });
  }, [onPatientInfoChange]);

  /**
   * Handle test date change
   */
  const handleTestDateChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    onTestDateChange(e.target.value);
  }, [onTestDateChange]);

  /**
   * Handle lab code change
   */
  const handleLabCodeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (onLabCodeChange && !isNaN(value) && value > 0) {
      onLabCodeChange(value);
    }
  }, [onLabCodeChange]);

  const inputClasses = `
    w-full px-3 py-2 border border-gray-300 rounded-md text-sm
    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
    disabled:bg-gray-100 disabled:cursor-not-allowed
  `;

  const selectClasses = `
    px-3 py-2 border border-gray-300 rounded-md text-sm
    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
    disabled:bg-gray-100 disabled:cursor-not-allowed
  `;

  const labelClasses = 'block text-sm font-medium text-gray-700 mb-1';

  // Collapsible state
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full flex items-center justify-between text-lg font-semibold text-gray-800 hover:text-blue-600 transition-colors"
      >
        <span>Patient Information</span>
        <svg
          className={`w-5 h-5 transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden transition-all duration-300 ${isCollapsed ? 'max-h-0 mt-0 opacity-0' : 'max-h-[500px] mt-4 opacity-100'}`}>
        {/* Patient Name (Arabic) */}
        <div className="md:col-span-2">
          <label htmlFor="patient-name" className={labelClasses}>
            Patient Name <span className="text-gray-400 font-arabic">(اسم المريض)</span>
          </label>
          <input
            id="patient-name"
            type="text"
            value={patientInfo.name}
            onChange={handleNameChange}
            disabled={disabled}
            placeholder="أدخل اسم المريض"
            dir="rtl"
            className={`${inputClasses} font-arabic text-right`}
          />
        </div>

        {/* Sex */}
        <div>
          <label htmlFor="patient-sex" className={labelClasses}>
            Sex <span className="text-gray-400 font-arabic">(الجنس)</span>
          </label>
          <select
            id="patient-sex"
            value={patientInfo.sex}
            onChange={handleSexChange}
            disabled={disabled}
            className={`${selectClasses} w-full`}
          >
            <option value="male">Male (ذكر)</option>
            <option value="female">Female (أنثى)</option>
          </select>
        </div>

        {/* Age with Unit */}
        <div>
          <label htmlFor="patient-age" className={labelClasses}>
            Age <span className="text-gray-400 font-arabic">(العمر)</span>
          </label>
          <div className="flex gap-2">
            <input
              id="patient-age"
              type="number"
              min="0"
              max="150"
              value={patientInfo.age || ''}
              onChange={handleAgeChange}
              disabled={disabled}
              placeholder="0"
              className={`${inputClasses} flex-1`}
            />
            <select
              id="patient-age-unit"
              value={patientInfo.ageUnit}
              onChange={handleAgeUnitChange}
              disabled={disabled}
              className={selectClasses}
            >
              <option value="years">Years</option>
              <option value="months">Months</option>
              <option value="days">Days</option>
            </select>
          </div>
        </div>

        {/* Lab Code (Editable with validation) */}
        <div>
          <label htmlFor="lab-code" className={labelClasses}>
            Lab Code <span className="text-gray-400 font-arabic">(رقم التحليل)</span>
          </label>
          <input
            id="lab-code"
            type="number"
            min="1"
            value={labCode}
            onChange={handleLabCodeChange}
            disabled={disabled}
            className={`${inputClasses} font-mono font-semibold ${labCodeError ? 'border-red-500 text-red-600 focus:ring-red-500 focus:border-red-500' : 'text-blue-600'}`}
          />
          {labCodeError ? (
            <p className="text-xs text-red-500 mt-1">{labCodeError}</p>
          ) : (
            <p className="text-xs text-gray-400 mt-1">Editable - must be unique</p>
          )}
        </div>

        {/* Referred By */}
        <div>
          <label htmlFor="referred-by" className={labelClasses}>
            Referred By <span className="text-gray-400 font-arabic">(الطبيب المحول)</span>
          </label>
          <input
            id="referred-by"
            type="text"
            value={patientInfo.referredBy || ''}
            onChange={handleReferredByChange}
            disabled={disabled}
            placeholder="Dr. ..."
            className={inputClasses}
          />
        </div>

        {/* Test Date */}
        <div>
          <label htmlFor="test-date" className={labelClasses}>
            Test Date <span className="text-gray-400 font-arabic">(تاريخ التحليل)</span>
          </label>
          <input
            id="test-date"
            type="date"
            value={testDate}
            onChange={handleTestDateChange}
            disabled={disabled}
            className={inputClasses}
          />
        </div>
      </div>
    </div>
  );
};

export default PatientInfoForm;
