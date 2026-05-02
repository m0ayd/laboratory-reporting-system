/**
 * AbnormalValueDisplay Component
 * 
 * Displays test result values with visual highlighting when abnormal.
 * Shows direction indicators (↑ high, ↓ low) for values outside reference ranges.
 * 
 * Requirements: 6.1, 6.2
 */

import React from 'react';

export interface AbnormalValueDisplayProps {
  /** The value to display */
  value: string;
  /** Whether the value is abnormal */
  isAbnormal: boolean;
  /** Direction of abnormality ('high' or 'low') */
  abnormalDirection?: 'high' | 'low';
  /** Optional unit to display after the value */
  unit?: string;
  /** Optional reference range to display */
  referenceRange?: string;
  /** Whether to show the direction indicator */
  showDirectionIndicator?: boolean;
  /** Optional CSS class name */
  className?: string;
}

/**
 * Direction indicator symbols
 */
const DIRECTION_INDICATORS = {
  high: '↑',
  low: '↓',
} as const;

/**
 * AbnormalValueDisplay - Displays values with abnormal highlighting
 * 
 * Features:
 * - Red/bold styling for abnormal values
 * - Direction indicator (↑ high, ↓ low)
 * - Optional unit display
 * - Optional reference range display
 */
export const AbnormalValueDisplay: React.FC<AbnormalValueDisplayProps> = ({
  value,
  isAbnormal,
  abnormalDirection,
  unit,
  referenceRange,
  showDirectionIndicator = true,
  className = '',
}) => {
  // Base classes for the value display
  const valueClasses = isAbnormal
    ? 'text-red-600 font-bold'
    : 'text-gray-900';

  // Get direction indicator if abnormal
  const directionIndicator = isAbnormal && abnormalDirection && showDirectionIndicator
    ? DIRECTION_INDICATORS[abnormalDirection]
    : null;

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {/* Main value with conditional styling */}
      <span className={valueClasses}>
        {value}
        {directionIndicator && (
          <span className="ml-0.5 text-red-600" aria-label={`${abnormalDirection} value`}>
            {directionIndicator}
          </span>
        )}
      </span>

      {/* Unit display */}
      {unit && (
        <span className="text-gray-600 text-sm ml-1">
          {unit}
        </span>
      )}

      {/* Reference range display */}
      {referenceRange && (
        <span className="text-gray-500 text-sm ml-2">
          ({referenceRange})
        </span>
      )}
    </span>
  );
};

/**
 * Compact version for table cells
 */
export interface AbnormalValueCellProps {
  /** The value to display */
  value: string;
  /** Whether the value is abnormal */
  isAbnormal: boolean;
  /** Direction of abnormality ('high' or 'low') */
  abnormalDirection?: 'high' | 'low';
  /** Optional CSS class name */
  className?: string;
}

export const AbnormalValueCell: React.FC<AbnormalValueCellProps> = ({
  value,
  isAbnormal,
  abnormalDirection,
  className = '',
}) => {
  const valueClasses = isAbnormal
    ? 'text-red-600 font-bold'
    : '';

  const directionIndicator = isAbnormal && abnormalDirection
    ? DIRECTION_INDICATORS[abnormalDirection]
    : null;

  return (
    <span className={`${valueClasses} ${className}`}>
      {value}
      {directionIndicator && (
        <span className="ml-0.5" aria-label={`${abnormalDirection} value`}>
          {directionIndicator}
        </span>
      )}
    </span>
  );
};

export default AbnormalValueDisplay;
