/**
 * TestResultsTable Component
 * 
 * Displays test results in a table format with abnormal value highlighting.
 * Used in both live preview and printed reports.
 * 
 * Performance: Wrapped in React.memo to prevent unnecessary re-renders.
 * 
 * Requirements: 6.1, 6.2, 7.5
 */

import React, { useMemo } from 'react';
import type { PrintableTest, ReportField } from '../../types';
import { AbnormalValueCell } from '../common/AbnormalValueDisplay';

export interface TestResultsTableProps {
  /** Test data to display */
  test: PrintableTest;
  /** Optional CSS class name */
  className?: string;
}

/**
 * Get the display value for a field
 */
function getFieldDisplayValue(field: ReportField): string {
  if (field.isOverridden) {
    return field.value;
  }
  return field.calculatedValue || field.value;
}

/**
 * HCG reference ranges by pregnancy week
 */
const HCG_RANGES = [
  { week: '3', range: '5.8 – 71.2' },
  { week: '4', range: '9.5 – 750' },
  { week: '5', range: '217 – 7,138' },
  { week: '6', range: '158 – 31,795' },
  { week: '7', range: '3,697 – 163,563' },
  { week: '8', range: '32,062 – 149,571' },
  { week: '9', range: '63,803 – 151,410' },
  { week: '10', range: '46,509 – 186,977' },
  { week: '12', range: '27,832 – 210,612' },
  { week: '14', range: '13,950 – 62,530' },
  { week: '15', range: '12,039 – 70,971' },
  { week: '16', range: '9,040 – 56,451' },
  { week: '17', range: '8,175 – 55,868' },
  { week: '18', range: '8,099 – 58,176' },
];

/**
 * Check if this is an HCG/Pregnancy test
 */
function isHCGTest(test: PrintableTest): boolean {
  const name = test.templateName.toLowerCase();
  const category = test.category.toLowerCase();
  return name.includes('hcg') || name.includes('pregnancy') || category.includes('pregnancy');
}

/**
 * HCG Test Table - Special layout for pregnancy hormone test
 */
const HCGTestTable: React.FC<{ test: PrintableTest; filledFields: ReportField[]; className?: string }> = ({
  test,
  filledFields,
  className = '',
}) => {
  const hcgField = filledFields[0];
  const displayValue = hcgField ? getFieldDisplayValue(hcgField) : '';

  return (
    <div className={`mb-2 ${className}`}>
      {/* Test Header */}
      <div className="bg-primary text-white px-2 py-1 text-[10pt] font-semibold flex justify-between items-center bg-opacity-90">
        <span>{test.templateName}</span>
        <span className="text-[8pt] font-normal opacity-90">({test.category})</span>
      </div>

      {/* Main Result Table */}
      <table className="w-full border border-gray-300 border-t-0 text-[9pt] mb-2">
        <thead>
          <tr className="bg-gray-100">
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-left font-semibold text-gray-700 w-2/5">
              Test
            </th>
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-1/3">
              Result
            </th>
            <th className="border-b border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-1/4">
              Unit
            </th>
          </tr>
        </thead>
        <tbody>
          <tr className="bg-white">
            <td className="border-r border-gray-200 px-1.5 py-0.5 text-gray-800">
              {hcgField?.fieldName || 'Q.B-HCG'}
            </td>
            <td className="border-r border-gray-200 px-1.5 py-0.5 text-center font-bold">
              {displayValue}
            </td>
            <td className="border-gray-200 px-1.5 py-0.5 text-center text-gray-600">
              {hcgField?.unit || 'mIU/mL'}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Reference Range Section */}
      <div className="border border-gray-300 rounded overflow-hidden">
        {/* Reference Ranges Header */}
        <div className="bg-primary text-white px-2 py-1 text-[9pt] font-semibold text-center bg-opacity-80">
          Reference Ranges
        </div>
        
        {/* Non-pregnant */}
        <div className="bg-gray-50 px-2 py-1 text-[8pt] border-b border-gray-300 text-gray-700">
          <strong>Non-pregnant woman:</strong> &lt; 2.0 mIU/mL
        </div>
        
        {/* Pregnant Women Section */}
        <div className="p-1">
          <div className="bg-gray-100 px-2 py-0.5 text-[8pt] font-semibold mb-1 text-gray-600">
            Pregnant Women
          </div>
          <table className="w-full text-[7pt] border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="border border-gray-300 px-1 py-0.5 text-center font-semibold text-gray-700 w-1/3">
                  Weeks of Pregnancy
                </th>
                <th className="border border-gray-300 px-1 py-0.5 text-center font-semibold text-gray-700 w-2/3">
                  Total B.hCG Level Range
                </th>
              </tr>
            </thead>
            <tbody>
              {HCG_RANGES.map((r, i) => (
                <tr key={r.week} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className="border border-gray-200 px-1 py-0.5 text-center">{r.week}</td>
                  <td className="border border-gray-200 px-1 py-0.5 text-center">{r.range}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/**
 * Check if test has sections (like CBC)
 */
function hasSections(test: PrintableTest): boolean {
  return !!(test.sections && test.sections.length > 0);
}

/**
 * Group fields by section
 */
function groupFieldsBySection(test: PrintableTest, filledFields: ReportField[]): { section: { id: string; name: string } | null; fields: ReportField[] }[] {
  if (!test.sections || test.sections.length === 0) {
    return [{ section: null, fields: filledFields }];
  }

  const groups: { section: { id: string; name: string } | null; fields: ReportField[] }[] = [];
  
  test.sections.forEach(section => {
    const sectionFields = filledFields.filter(f => f.sectionId === section.id);
    if (sectionFields.length > 0) {
      groups.push({ section, fields: sectionFields });
    }
  });

  // Add any fields without a section
  const unsectionedFields = filledFields.filter(f => !f.sectionId);
  if (unsectionedFields.length > 0) {
    groups.push({ section: null, fields: unsectionedFields });
  }

  return groups;
}

/**
 * Sectioned Test Table - For tests with sections like CBC
 */
const SectionedTestTable: React.FC<{ test: PrintableTest; filledFields: ReportField[]; className?: string }> = ({
  test,
  filledFields,
  className = '',
}) => {
  const groupedFields = useMemo(() => groupFieldsBySection(test, filledFields), [test, filledFields]);

  return (
    <div className={`mb-2 ${className}`}>
      {/* Test Header */}
      <div className="bg-blue-800 text-white px-2 py-1 text-[10pt] font-semibold flex justify-between items-center">
        <span>{test.templateName}</span>
        <span className="text-[8pt] font-normal opacity-90">({test.category})</span>
      </div>

      {/* Results Table with Sections */}
      <table className="w-full border border-gray-300 border-t-0 text-[9pt]">
        <thead>
          <tr className="bg-gray-100">
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-left font-semibold text-gray-700 w-2/5">
              Test
            </th>
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-1/5">
              Result
            </th>
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-[15%]">
              Unit
            </th>
            <th className="border-b border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-1/4">
              Reference Range
            </th>
          </tr>
        </thead>
        <tbody>
          {groupedFields.map((group, groupIndex) => (
            <React.Fragment key={group.section?.id || 'unsectioned'}>
              {/* Section Header */}
              {group.section && (
                <tr className="bg-blue-100">
                  <td colSpan={4} className="px-2 py-1 font-semibold text-blue-800 text-[9pt] border-b border-gray-300">
                    {group.section.name}
                  </td>
                </tr>
              )}
              {/* Section Fields */}
              {group.fields.map((field, index) => {
                const displayValue = getFieldDisplayValue(field);
                const isLastInGroup = index === group.fields.length - 1;
                const isLastGroup = groupIndex === groupedFields.length - 1;
                const isLastRow = isLastInGroup && isLastGroup;
                
                return (
                  <tr key={field.fieldId} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className={`${!isLastRow ? 'border-b' : ''} border-r border-gray-200 px-1.5 py-0.5 text-gray-800 pl-3`}>
                      {field.fieldName}
                    </td>
                    <td className={`${!isLastRow ? 'border-b' : ''} border-r border-gray-200 px-1.5 py-0.5 text-center`}>
                      <AbnormalValueCell
                        value={displayValue}
                        isAbnormal={field.isAbnormal}
                        abnormalDirection={field.abnormalDirection}
                      />
                    </td>
                    <td className={`${!isLastRow ? 'border-b' : ''} border-r border-gray-200 px-1.5 py-0.5 text-center text-gray-600`}>
                      {field.unit || '-'}
                    </td>
                    <td className={`${!isLastRow ? 'border-b' : ''} border-gray-200 px-1.5 py-0.5 text-center text-gray-500 text-[8pt]`}>
                      {field.referenceRange || '-'}
                    </td>
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * TestResultsTable - Displays test results with abnormal highlighting
 * 
 * Features:
 * - Test name header with category
 * - Field name, result, unit, reference range columns
 * - Abnormal value highlighting (red/bold with direction indicator)
 * - Ink saver: Only shows fields with values
 * - Special HCG layout with pregnancy week reference table
 * - Section support for complex tests like CBC
 * - React.memo for performance optimization
 */
export const TestResultsTable: React.FC<TestResultsTableProps> = React.memo(({
  test,
  className = '',
}) => {
  // Filter out empty fields (ink saver feature) - memoized
  const filledFields = useMemo(() => {
    return test.fields.filter(field => {
      const displayValue = getFieldDisplayValue(field);
      return displayValue && displayValue.trim() !== '';
    });
  }, [test.fields]);
  
  // If no fields have values, don't render the test at all
  if (filledFields.length === 0) {
    return null;
  }

  // Special layout for HCG test
  if (isHCGTest(test)) {
    return <HCGTestTable test={test} filledFields={filledFields} className={className} />;
  }

  // Sectioned layout for tests with sections (like CBC)
  if (hasSections(test)) {
    return <SectionedTestTable test={test} filledFields={filledFields} className={className} />;
  }

  return (
    <div className={`mb-2 ${className}`}>
      {/* Test Header */}
      <div className="bg-blue-800 text-white px-2 py-1 text-[10pt] font-semibold flex justify-between items-center">
        <span>{test.templateName}</span>
        <span className="text-[8pt] font-normal opacity-90">({test.category})</span>
      </div>

      {/* Results Table */}
      <table className="w-full border border-gray-300 border-t-0 text-[9pt]">
        <thead>
          <tr className="bg-gray-100">
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-left font-semibold text-gray-700 w-2/5">
              Test
            </th>
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-1/5">
              Result
            </th>
            <th className="border-b border-r border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-[15%]">
              Unit
            </th>
            <th className="border-b border-gray-300 px-1.5 py-0.5 text-center font-semibold text-gray-700 w-1/4">
              Reference Range
            </th>
          </tr>
        </thead>
        <tbody>
          {filledFields.map((field, index) => {
            const displayValue = getFieldDisplayValue(field);
            const isLastRow = index === filledFields.length - 1;
            
            return (
              <tr key={field.fieldId} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className={`${!isLastRow ? 'border-b' : ''} border-r border-gray-200 px-1.5 py-0.5 text-gray-800`}>
                  {field.fieldName}
                </td>
                <td className={`${!isLastRow ? 'border-b' : ''} border-r border-gray-200 px-1.5 py-0.5 text-center`}>
                  <AbnormalValueCell
                    value={displayValue}
                    isAbnormal={field.isAbnormal}
                    abnormalDirection={field.abnormalDirection}
                  />
                </td>
                <td className={`${!isLastRow ? 'border-b' : ''} border-r border-gray-200 px-1.5 py-0.5 text-center text-gray-600`}>
                  {field.unit || '-'}
                </td>
                <td className={`${!isLastRow ? 'border-b' : ''} border-gray-200 px-1.5 py-0.5 text-center text-gray-500 text-[8pt]`}>
                  {field.referenceRange || '-'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});

export default TestResultsTable;
