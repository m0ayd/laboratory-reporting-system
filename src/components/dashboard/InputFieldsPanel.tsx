/**
 * InputFieldsPanel Component
 * 
 * Middle panel of the 3-panel dashboard layout for entering test results.
 * Renders dynamic fields based on selected templates, uses EditableCombobox
 * for dropdown fields, and displays calculated values with formula results.
 * 
 * Requirements: 4.2, 4.3, 15.1
 */

import React, { useCallback, useState } from 'react';
import type { 
  SelectedTest, 
  TemplateField, 
  ReportField,
  PatientInfo,
  ReferenceRange
} from '../../types';
import { EditableCombobox } from '../common/EditableCombobox';
import { 
  evaluate, 
  getDisplayValue 
} from '../../services/formulaEngine';
import { 
  getApplicableRange, 
  isAbnormal 
} from '../../services/referenceRangeEngine';

export interface InputFieldsPanelProps {
  /** Selected tests with their field data */
  selectedTests: SelectedTest[];
  /** Callback when a field value changes */
  onFieldChange: (testId: string, fieldId: string, value: string) => void;
  /** Callback when a formula result is overridden */
  onFormulaOverride: (testId: string, fieldId: string, value: string) => void;
  /** Current patient information for reference range calculation */
  patientInfo: PatientInfo;
  /** Loading state */
  isLoading?: boolean;
}

/**
 * Get all field values from a test for formula evaluation
 */
function getFieldValuesMap(fields: ReportField[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of fields) {
    values[field.fieldName] = field.value;
  }
  return values;
}

/**
 * InputFieldsPanel - Middle panel for entering test results
 * 
 * Features:
 * - Dynamic field rendering based on selected templates
 * - EditableCombobox for dropdown fields
 * - Formula calculation and display
 * - Abnormal value highlighting
 * - Support for alphanumeric input (no strict numeric validation)
 * - React.memo for performance optimization
 */
export const InputFieldsPanel: React.FC<InputFieldsPanelProps> = React.memo(({
  selectedTests,
  onFieldChange,
  onFormulaOverride,
  patientInfo,
  isLoading = false,
}) => {
  /**
   * Calculate the display value for a field, considering formulas and overrides
   */
  const getFieldDisplayValue = useCallback((
    field: ReportField,
    templateField: TemplateField,
    allFields: ReportField[]
  ): string => {
    // If field has a formula and is not overridden, try to calculate
    if (templateField.formula && !field.isOverridden) {
      const fieldValues = getFieldValuesMap(allFields);
      const result = evaluate(templateField.formula, fieldValues);
      
      if (result.success && result.roundedValue) {
        return result.roundedValue;
      }
    }
    
    // Return the stored value (manual or calculated)
    return getDisplayValue(field.value, field.calculatedValue, field.isOverridden);
  }, []);

  /**
   * Get reference range for a field based on patient demographics
   */
  const getFieldReferenceRange = useCallback((
    templateField: TemplateField
  ): ReferenceRange | null => {
    if (!templateField.referenceRanges || templateField.referenceRanges.length === 0) {
      return null;
    }
    
    return getApplicableRange(
      templateField,
      patientInfo.sex,
      patientInfo.age,
      patientInfo.ageUnit
    );
  }, [patientInfo]);

  /**
   * Check if a field value is abnormal
   */
  const checkFieldAbnormality = useCallback((
    value: string,
    templateField: TemplateField
  ): { isAbnormal: boolean; direction?: 'high' | 'low' } => {
    const range = getFieldReferenceRange(templateField);
    return isAbnormal(value, range);
  }, [getFieldReferenceRange]);

  /**
   * Handle field value change
   */
  const handleFieldChange = useCallback((
    testId: string,
    fieldId: string,
    templateField: TemplateField,
    newValue: string,
    _currentField: ReportField,
    allFields: ReportField[]
  ) => {
    // Check if this field has a formula
    if (templateField.formula) {
      // Get field values for formula evaluation
      const fieldValues = getFieldValuesMap(allFields);
      const result = evaluate(templateField.formula, fieldValues);
      
      // If formula can be evaluated and user entered different value, it's an override
      if (result.success && result.roundedValue && newValue !== result.roundedValue) {
        onFormulaOverride(testId, fieldId, newValue);
        return;
      }
    }
    
    // Regular field change
    onFieldChange(testId, fieldId, newValue);
  }, [onFieldChange, onFormulaOverride]);

  /**
   * Render a single field input based on its type
   */
  /**
   * Render the interactive part of a field for use in a table cell
   */
  const renderFieldCell = useCallback((
    test: SelectedTest,
    templateField: TemplateField,
    reportField: ReportField
  ) => {
    const displayValue = getFieldDisplayValue(reportField, templateField, test.fields);
    const abnormalResult = checkFieldAbnormality(displayValue, templateField);
    
    const commonProps = {
      id: `${test.templateId}-${templateField.id}`,
      name: `${test.templateId}-${templateField.id}`,
    };

    // Dropdown field
    if (templateField.type === 'dropdown' && templateField.dropdownOptions) {
      return (
        <EditableCombobox
          {...commonProps}
          value={displayValue}
          options={templateField.dropdownOptions}
          onChange={(value) => handleFieldChange(
            test.templateId,
            templateField.id,
            templateField,
            value,
            reportField,
            test.fields
          )}
          placeholder="Select..."
          className="w-full"
        />
      );
    }

    // Standard input
    return (
      <div className="relative">
        <input
          {...commonProps}
          type="text"
          value={displayValue}
          onChange={(e) => handleFieldChange(
            test.templateId,
            templateField.id,
            templateField,
            e.target.value,
            reportField,
            test.fields
          )}
          placeholder="..."
          className={`
            w-full px-2 py-1 border rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500
            ${abnormalResult.isAbnormal 
              ? 'border-red-300 bg-red-50 text-red-700 font-semibold' 
              : 'border-gray-300'
            }
          `}
        />
        {templateField.formula && (
          <span 
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-blue-500 pointer-events-none"
            title={`Formula: ${templateField.formula}`}
          >
            ƒx
          </span>
        )}
      </div>
    );
  }, [getFieldDisplayValue, checkFieldAbnormality, handleFieldChange]);

  /**
   * Helper to render a group of fields as a standardized table
   */
  const renderFieldsTable = useCallback((
    test: SelectedTest,
    fields: TemplateField[]
  ) => {
    return (
      <div className="border border-gray-200 rounded-md overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-gray-700 border-b w-1/3">الفحص (Parameter)</th>
              <th className="px-3 py-2 text-left font-medium text-gray-700 border-b w-1/4">النتيجة (Result)</th>
              <th className="px-3 py-2 text-left font-medium text-gray-700 border-b w-1/6">الوحدة</th>
              <th className="px-3 py-2 text-left font-medium text-gray-700 border-b">المدى الطبيعي</th>
            </tr>
          </thead>
          <tbody>
            {fields.map(templateField => {
              // Handle complex table fields specifically
              if (templateField.type === 'table' && templateField.tableRows) {
                return (
                  <tr key={templateField.id}>
                    <td colSpan={4} className="p-0">
                      {/* Nested table for complex rows */}
                      <table className="w-full text-xs">
                        <tbody>
                          {templateField.tableRows.map(row => {
                            const rowFieldId = `${templateField.id}_${row.id}`;
                            const rowReportField = test.fields.find(f => f.fieldId === rowFieldId);
                            const rowValue = rowReportField?.value ?? '';
                            
                            const syntheticField = { ...templateField, referenceRanges: row.referenceRanges };
                            const applicableRange = getApplicableRange(
                              syntheticField,
                              patientInfo.sex,
                              patientInfo.age,
                              patientInfo.ageUnit
                            );
                            const abnormal = rowValue ? isAbnormal(rowValue, applicableRange) : { isAbnormal: false };

                            return (
                              <tr key={row.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                                <td className="px-3 py-1.5 text-gray-700 font-medium w-1/3 pl-6 italic">• {row.parameter}</td>
                                <td className="px-2 py-1 w-1/4">
                                  <input
                                    type="text"
                                    value={rowValue}
                                    onChange={e => onFieldChange(test.templateId, rowFieldId, e.target.value)}
                                    className={`w-full px-2 py-1 border rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                                      abnormal.isAbnormal ? 'border-red-300 bg-red-50 text-red-700 font-semibold' : 'border-gray-300'
                                    }`}
                                    placeholder="..."
                                  />
                                </td>
                                <td className="px-3 py-1.5 text-gray-500 w-1/6">{row.unit}</td>
                                <td className="px-3 py-1.5 text-gray-500">{applicableRange?.displayText || ''}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                );
              }

              const reportField = test.fields.find(f => f.fieldId === templateField.id);
              if (!reportField) return null;

              const range = getFieldReferenceRange(templateField);
              const displayValue = getFieldDisplayValue(reportField, templateField, test.fields);
              const abnormal = checkFieldAbnormality(displayValue, templateField);

              return (
                <tr key={templateField.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                  <td className="px-3 py-1.5 text-gray-700 font-medium">
                    {templateField.name}
                    {templateField.nameArabic && (
                      <span className="text-gray-400 block text-[10px] font-arabic" dir="rtl">
                        {templateField.nameArabic}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1">
                    <div className="flex items-center gap-1">
                      {renderFieldCell(test, templateField, reportField)}
                      {abnormal.isAbnormal && abnormal.direction && (
                        <span className="text-red-600 font-bold" title={abnormal.direction}>
                          {abnormal.direction === 'high' ? '↑' : '↓'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-1.5 text-gray-500 text-xs">{templateField.unit || '-'}</td>
                  <td className="px-3 py-1.5 text-gray-500 text-[10px]" title={range?.displayText}>
                    {range ? range.displayText : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }, [
    patientInfo, 
    getFieldDisplayValue, 
    checkFieldAbnormality, 
    getFieldReferenceRange, 
    renderFieldCell, 
    onFieldChange
  ]);


  if (isLoading) {
    return (
      <div className="flex flex-col bg-white">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800">Input Fields</h2>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  if (selectedTests.length === 0) {
    return (
      <div className="flex flex-col bg-white">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800">Input Fields</h2>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-center text-gray-500">
            <svg 
              className="w-12 h-12 mx-auto mb-3 text-gray-300" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={1.5} 
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
            <p>Select tests from the left panel</p>
            <p className="text-sm mt-1">to enter results</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800">Input Fields</h2>
        <p className="text-sm text-gray-500 mt-1">
          {selectedTests.length} test{selectedTests.length !== 1 ? 's' : ''} selected
        </p>
      </div>

      {/* Fields List */}
      <div className="p-4 space-y-6">
        {selectedTests.map(test => (
          <CollapsibleTestSection
            key={test.templateId}
            test={test}
            renderFieldsTable={renderFieldsTable}
          />
        ))}
      </div>
    </div>
  );
});

/**
 * CollapsibleTestSection - A test section that can be collapsed
 * Wrapped in React.memo for performance
 */
interface CollapsibleTestSectionProps {
  test: SelectedTest;
  renderFieldsTable: (test: SelectedTest, fields: TemplateField[]) => React.ReactNode;
}

const CollapsibleTestSection: React.FC<CollapsibleTestSectionProps> = React.memo(({
  test,
  renderFieldsTable,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
      {/* Test Header - Clickable to collapse */}
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center justify-between hover:bg-gray-100 transition-colors"
      >
        <div className="text-left">
          <h3 className="font-bold text-gray-800 tracking-tight">{test.template.name}</h3>
          {test.template.nameArabic && (
            <p className="text-sm text-gray-500 font-arabic font-semibold" dir="rtl">
              {test.template.nameArabic}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded">
            {test.template.category}
          </span>
          <svg
            className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${isCollapsed ? '' : 'rotate-180'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Test Fields - Collapsible Table Layout */}
      <div className={`overflow-hidden transition-all duration-300 ${isCollapsed ? 'max-h-0' : 'max-h-[5000px]'}`}>
        <div className="p-4 bg-white">
          {/* Render with sections if template has sections */}
          {test.template.sections && test.template.sections.length > 0 ? (
            <div className="space-y-6">
              {test.template.sections.map(section => {
                const sectionFields = test.template.fields
                  .filter(f => f.sectionId === section.id)
                  .sort((a, b) => a.order - b.order);
                
                if (sectionFields.length === 0) return null;
                
                return (
                  <div key={section.id} className="space-y-2">
                    {/* Section Header */}
                    <div className="flex items-center gap-2 border-b border-blue-100 pb-1">
                      <h4 className="font-bold text-blue-700 text-sm">{section.name}</h4>
                      {section.nameArabic && (
                        <span className="text-xs text-blue-400 font-arabic" dir="rtl">
                          ({section.nameArabic})
                        </span>
                      )}
                    </div>
                    
                    {/* Section Fields Table */}
                    {renderFieldsTable(test, sectionFields)}
                  </div>
                );
              })}
            </div>
          ) : (
            /* Non-sectioned layout - One unified table */
            renderFieldsTable(test, test.template.fields.sort((a, b) => a.order - b.order))
          )}
        </div>
      </div>
    </div>
  );
});

export default InputFieldsPanel;
