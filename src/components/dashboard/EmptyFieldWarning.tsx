/**
 * EmptyFieldWarning Component
 * 
 * Shows a warning alert when saving/printing with empty patient fields.
 * Allows the action to proceed after warning acknowledgment.
 * 
 * Requirements: 5.2
 */

import React, { useCallback } from 'react';
import type { PatientInfo } from '../../types';

export interface EmptyFieldWarningProps {
  /** Whether the warning dialog is visible */
  isOpen: boolean;
  /** Callback to close the dialog */
  onClose: () => void;
  /** Callback when user confirms to proceed */
  onProceed: () => void;
  /** The action being performed (save/print) */
  action: 'save' | 'print';
  /** List of empty field names */
  emptyFields: string[];
}

/**
 * Checks which patient info fields are empty
 */
export function getEmptyPatientFields(patientInfo: PatientInfo): string[] {
  const emptyFields: string[] = [];
  
  if (!patientInfo.name || patientInfo.name.trim() === '') {
    emptyFields.push('Patient Name');
  }
  
  if (!patientInfo.age || patientInfo.age <= 0) {
    emptyFields.push('Age');
  }
  
  // Sex always has a default value, so we don't check it
  
  return emptyFields;
}

/**
 * Checks if patient info has any empty required fields
 */
export function hasEmptyPatientFields(patientInfo: PatientInfo): boolean {
  return getEmptyPatientFields(patientInfo).length > 0;
}

/**
 * EmptyFieldWarning - Warning dialog for empty patient fields
 * 
 * Features:
 * - Shows list of empty fields
 * - Allows user to cancel and fill fields
 * - Allows user to proceed anyway
 * - Non-blocking (action can proceed after warning)
 */
export const EmptyFieldWarning: React.FC<EmptyFieldWarningProps> = ({
  isOpen,
  onClose,
  onProceed,
  action,
  emptyFields,
}) => {
  const handleProceed = useCallback(() => {
    onProceed();
    onClose();
  }, [onProceed, onClose]);

  if (!isOpen) {
    return null;
  }

  const actionText = action === 'save' ? 'Save' : 'Print';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black bg-opacity-50"
        onClick={onClose}
      />
      
      {/* Dialog */}
      <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 bg-amber-50 border-b border-amber-100">
          <div className="flex-shrink-0">
            <svg 
              className="w-6 h-6 text-amber-500" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-amber-800">
            Missing Patient Information
          </h3>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          <p className="text-gray-600 mb-3">
            The following patient fields are empty:
          </p>
          
          <ul className="list-disc list-inside mb-4 text-gray-700">
            {emptyFields.map((field, index) => (
              <li key={index} className="py-0.5">{field}</li>
            ))}
          </ul>
          
          <p className="text-gray-600">
            Do you want to {actionText.toLowerCase()} the report anyway?
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 px-6 py-4 bg-gray-50 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleProceed}
            className="px-4 py-2 text-sm font-medium text-white bg-amber-500 rounded-md hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            {actionText} Anyway
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmptyFieldWarning;
