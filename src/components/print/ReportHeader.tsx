/**
 * ReportHeader Component
 * 
 * Displays a prestigious, symmetric header with:
 * - Logo on LEFT side
 * - Lab information CENTERED (Arabic name, English name, Specialist info)
 * - Logo on RIGHT side (identical to left)
 * 
 * Three-column layout for a balanced, professional look.
 * 
 * Requirements: 7.2
 */

import React from 'react';
import type { HeaderData } from '../../types';

export interface ReportHeaderProps {
  /** Header data containing lab info and logo */
  header: HeaderData;
  /** Optional CSS class name */
  className?: string;
}

// Logo dimensions - same for both sides
const LOGO_SIZE = 80;

/**
 * Logo component - reusable for both left and right sides
 */
const Logo: React.FC<{ logoPath?: string }> = ({ logoPath }) => {
  if (logoPath) {
    return (
      <img
        src={logoPath}
        alt="Lab Logo"
        className="object-contain"
        style={{ 
          width: LOGO_SIZE,
          height: LOGO_SIZE,
          maxWidth: LOGO_SIZE, 
          maxHeight: LOGO_SIZE,
        }}
      />
    );
  }
  
  return (
    <div 
      className="bg-gray-100 rounded flex items-center justify-center"
      style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
    >
      <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    </div>
  );
};

/**
 * ReportHeader - Symmetric three-column layout
 * 
 * Features:
 * - Logo on both left and right (identical size)
 * - Centered lab information
 * - Professional divider line
 */
export const ReportHeader: React.FC<ReportHeaderProps> = ({
  header,
  className = '',
}) => {
  return (
    <div className={`border-b-[3px] border-blue-900 pb-3 mb-3 ${className}`}>
      {/* Three-column symmetric layout */}
      <div 
        className="flex items-center"
        style={{ justifyContent: 'space-between' }}
      >
        {/* Left Logo */}
        <div 
          className="flex-shrink-0 flex items-center justify-center"
          style={{ width: LOGO_SIZE }}
        >
          <Logo logoPath={header.logoPath} />
        </div>

        {/* Center - Lab Information */}
        <div 
          className="flex-1 text-center"
          style={{ padding: '0 20px' }}
        >
          {/* Arabic Lab Name - Bold, prominent */}
          <h1 
            className="font-bold text-blue-900 font-arabic"
            dir="rtl"
            style={{ 
              fontSize: '20px',
              whiteSpace: 'nowrap',
              lineHeight: '1.3'
            }}
          >
            {header.labName}
          </h1>
          
          {/* English Lab Name - Bold */}
          {header.labNameEnglish && (
            <p 
              className="text-blue-900 font-bold"
              style={{ 
                fontSize: '16px',
                marginTop: '2px',
                lineHeight: '1.3'
              }}
            >
              {header.labNameEnglish}
            </p>
          )}
          
          {/* Specialist Info - Smaller, medium weight */}
          <p 
            className="text-gray-600 whitespace-pre-line font-medium"
            style={{ 
              fontSize: '13px',
              lineHeight: '1.5',
              marginTop: '4px'
            }}
          >
            {header.specialistInfo}
          </p>
        </div>

        {/* Right Logo (identical to left) */}
        <div 
          className="flex-shrink-0 flex items-center justify-center"
          style={{ width: LOGO_SIZE }}
        >
          <Logo logoPath={header.logoPath} />
        </div>
      </div>
    </div>
  );
};

export default ReportHeader;
