/**
 * Print Engine Service
 * 
 * Handles A4 layout calculation, page grouping, and print operations.
 * Manages multi-page reports with CSS-based pagination for proper page breaks.
 * 
 * Multi-page behavior:
 * - Global Header (Lab Name, Logo, Patient Info) appears ONLY on first page
 * - Footer (Signature, Address, Date) is fixed at bottom of EVERY page via CSS
 * - Tables split gracefully across pages with repeating table headers
 * - Uses CSS page-break rules for natural content flow
 * 
 * Requirements: 4.5, 4.6, 7.1, 7.5, 7.6, 7.7, 16.1, 16.2
 */

import {
  Report,
  PatientInfo,
  ReportField,
  Settings,
  HeaderData,
  FooterData,
  PrintableTest,
  PrintPage,
  SelectedTest,
} from '../types';
import { NOTO_SANS_ARABIC_REGULAR_BASE64, NOTO_SANS_ARABIC_BOLD_BASE64 } from '../assets/notoSansArabicBase64';
import { getThemeById, FONT_FACE_CSS } from './printThemes';

// A4 dimensions in mm
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

// Page margins in mm
const PAGE_MARGIN_MM = 10;

// Content area dimensions
const CONTENT_WIDTH_MM = A4_WIDTH_MM - (PAGE_MARGIN_MM * 2);
const CONTENT_HEIGHT_MM = A4_HEIGHT_MM - (PAGE_MARGIN_MM * 2);

// Estimated heights in mm for layout calculation (reduced for better fit)
const HEADER_HEIGHT_MM = 25;
const PATIENT_INFO_HEIGHT_MM = 18;
const FOOTER_HEIGHT_MM = 22;
const PAGE_NUMBER_HEIGHT_MM = 5;

// Available height for tests per page
const AVAILABLE_TEST_HEIGHT_MM = CONTENT_HEIGHT_MM - HEADER_HEIGHT_MM - PATIENT_INFO_HEIGHT_MM - FOOTER_HEIGHT_MM - PAGE_NUMBER_HEIGHT_MM;

// Estimated heights for test elements (reduced for better fit)
const TEST_HEADER_HEIGHT_MM = 8;
const FIELD_ROW_HEIGHT_MM = 5;
const TEST_SPACING_MM = 4;

/**
 * Estimates the height of a test in mm based on its filled fields.
 * Only counts fields that have values (ink saver feature).
 */
function estimateTestHeight(test: PrintableTest): number {
  // Count only filled fields
  const filledFieldCount = test.fields.filter(field => {
    const displayValue = field.isOverridden ? field.value : (field.calculatedValue || field.value);
    return displayValue && displayValue.trim() !== '';
  }).length;
  
  // If no fields have values, return 0 (test won't be rendered)
  if (filledFieldCount === 0) {
    return 0;
  }
  
  return TEST_HEADER_HEIGHT_MM + (filledFieldCount * FIELD_ROW_HEIGHT_MM) + TEST_SPACING_MM;
}

/**
 * Calculates pages for a report, grouping non-complex tests to minimize pages
 * and forcing full-page layout for complex tests.
 * 
 * Requirements: 4.5, 4.6, 7.1
 * 
 * @param report - The report to paginate
 * @param selectedTests - The selected tests with their templates
 * @param settings - Lab settings for header/footer data
 * @returns Array of PrintPage objects
 */
export function calculatePages(
  report: Report,
  selectedTests: SelectedTest[],
  settings: Settings
): PrintPage[] {
  const pages: PrintPage[] = [];
  
  // Convert selected tests to printable tests
  const printableTests: PrintableTest[] = selectedTests.map(st => ({
    templateName: st.template.name,
    category: st.template.category,
    fields: st.fields.map(f => ({
      ...f,
      sectionId: st.template.fields.find(tf => tf.id === f.fieldId)?.sectionId,
    })),
    isComplex: st.template.isComplex,
    sections: st.template.sections,
  }));

  // Create header and footer data
  const header: HeaderData = {
    labName: settings.labName,
    labNameEnglish: settings.labNameEnglish,
    specialistInfo: settings.specialistInfo,
    logoPath: settings.logoPath,
  };

  const footer: FooterData = {
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    printDate: report.printDate || new Date().toISOString(),
  };

  // Process tests in their ORIGINAL selection order
  let currentPageTests: PrintableTest[] = [];
  let currentHeight = 0;
  
  // Header and patient info only on first page
  const headerHeight = HEADER_HEIGHT_MM + PATIENT_INFO_HEIGHT_MM;
  
  for (const test of printableTests) {
    const testHeight = estimateTestHeight(test);
    if (testHeight === 0) continue;

    // Use a larger available height for early pages since footer is only on last page
    // For calculation purposes, we still leave a small buffer
    const maxPageHeight = pages.length === 0 
      ? CONTENT_HEIGHT_MM - headerHeight 
      : CONTENT_HEIGHT_MM;

    // If test is complex, it gets its own page or starts a new one
    if (test.isComplex) {
      if (currentPageTests.length > 0) {
        pages.push({
          pageNumber: 0, totalPages: 0, header, patientInfo: report.patientInfo,
          tests: currentPageTests, footer, labCode: report.labCode, testDate: report.testDate,
        });
        currentPageTests = [];
        currentHeight = 0;
      }
      pages.push({
        pageNumber: 0, totalPages: 0, header, patientInfo: report.patientInfo,
        tests: [test], footer, labCode: report.labCode, testDate: report.testDate,
      });
      continue;
    }

    // Normal test: check if it fits
    if (currentHeight + testHeight <= maxPageHeight - 10) { // 10mm safety margin
      currentPageTests.push(test);
      currentHeight += testHeight;
    } else {
      // Start a new page
      if (currentPageTests.length > 0) {
        pages.push({
          pageNumber: 0, totalPages: 0, header, patientInfo: report.patientInfo,
          tests: currentPageTests, footer, labCode: report.labCode, testDate: report.testDate,
        });
      }
      currentPageTests = [test];
      currentHeight = testHeight;
    }
  }

  // Add the final page
  if (currentPageTests.length > 0) {
    pages.push({
      pageNumber: 0, totalPages: 0, header, patientInfo: report.patientInfo,
      tests: currentPageTests, footer, labCode: report.labCode, testDate: report.testDate,
    });
  }

  // Ensure at least one page is returned (useful for Live Preview empty state)
  if (pages.length === 0) {
    pages.push({
      pageNumber: 0,
      totalPages: 0,
      header,
      patientInfo: report.patientInfo,
      tests: [],
      footer,
      labCode: report.labCode,
      testDate: report.testDate,
    });
  }

  // Set page numbers
  const totalPages = pages.length;
  for (let i = 0; i < pages.length; i++) {
    pages[i].pageNumber = i + 1;
    pages[i].totalPages = totalPages;
  }

  return pages;
}



/**
 * Generates the print HTML for a set of pages with embedded Arabic font CSS.
 * Uses CSS-based pagination for proper multi-page handling with:
 * - Header only on first page
 * - Footer fixed at bottom of every page
 * - Table headers repeat on each page when tables span multiple pages
 * 
 * Requirements: 7.1, 7.5, 7.6, 7.7, 16.1, 16.2
 * 
 * @param pages - The pages to render
 * @returns HTML string ready for printing
 */
export function generatePrintHTML(pages: PrintPage[], themeId?: string): string {
  if (pages.length === 0) return '';
  
  const firstPage = pages[0];
  const totalPages = pages.length;
  const allTests: PrintableTest[] = pages.flatMap(page => page.tests);

  // Use theme CSS if specified, otherwise fall back to built-in CSS
  let css: string;
  if (themeId && themeId !== 'classic') {
    const theme = getThemeById(themeId);
    const fontFaces = FONT_FACE_CSS(NOTO_SANS_ARABIC_REGULAR_BASE64, NOTO_SANS_ARABIC_BOLD_BASE64);
    css = fontFaces + theme.getCSS();
  } else {
    css = getPrintCSS();
  }
  
  const contentHTML = generateContinuousPageHTML(
    firstPage.header,
    firstPage.patientInfo,
    firstPage.labCode,
    firstPage.testDate,
    allTests,
    firstPage.footer,
    totalPages
  );
  
  return `
<!DOCTYPE html>
<html lang="ar" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Laboratory Report</title>
  <style>${css}</style>
</head>
<body>
  ${contentHTML}
</body>
</html>
  `.trim();
}

/**
 * Returns the CSS for print styling with embedded Arabic font support.
 * Uses base64-encoded Noto Sans Arabic fonts for reliable print rendering.
 * Includes CSS rules for proper multi-page pagination:
 * - thead repeats on each page
 * - tfoot for footer placement
 * - page-break rules for graceful content splitting
 */
function getPrintCSS(): string {
  return `
    /* Embedded Arabic Font - Noto Sans Arabic (base64 encoded for print reliability) */
    @font-face {
      font-family: 'Noto Sans Arabic';
      src: url(data:font/woff2;base64,${NOTO_SANS_ARABIC_REGULAR_BASE64}) format('woff2');
      font-weight: 400;
      font-style: normal;
    }

    @font-face {
      font-family: 'Noto Sans Arabic';
      src: url(data:font/woff2;base64,${NOTO_SANS_ARABIC_BOLD_BASE64}) format('woff2');
      font-weight: 700;
      font-style: normal;
    }

    /* Reset and base styles */
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    html, body {
      height: auto;
    }

    body {
      font-family: Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.4;
      color: #000;
    }

    /* Arabic font - using embedded Noto Sans Arabic */
    .arabic-text {
      font-family: 'Noto Sans Arabic', 'Segoe UI', 'Tahoma', Arial, sans-serif;
      direction: rtl;
      text-align: right;
    }

    /* Main report container using table for footer positioning */
    .report-container {
      width: 100%;
      min-height: 100%;
    }

    /* Header Section - Compact and professional, only on first page */
    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #1e3a8a;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }

    .header-left {
      flex-shrink: 0;
      width: 80px;
      display: flex;
      align-items: center;
    }

    .header-center {
      flex: 1;
      text-align: center;
      padding: 0 16px;
    }

    .header-right {
      flex-shrink: 0;
      width: 80px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .lab-name {
      font-size: 20px;
      font-weight: bold;
      color: #1e3a8a;
      font-family: 'Noto Sans Arabic', 'Segoe UI', 'Tahoma', Arial, sans-serif;
      direction: rtl;
      white-space: nowrap;
      line-height: 1.3;
    }

    .lab-name-english {
      font-size: 16px;
      font-weight: bold;
      color: #1e3a8a;
      margin-top: 2px;
      line-height: 1.3;
    }

    .specialist-info {
      font-size: 13px;
      font-weight: 500;
      color: #4b5563;
      margin-top: 4px;
      white-space: pre-line;
      line-height: 1.5;
    }

    .logo-container {
      width: 80px;
      height: 80px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .logo-container img {
      max-width: 80px;
      max-height: 80px;
      object-fit: contain;
    }

    .logo-placeholder {
      width: 80px;
      height: 80px;
      background: #f3f4f6;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Patient Info Section - matching React component exactly */
    .patient-info {
      border: 1px solid #d1d5db;
      border-radius: 4px;
      padding: 8px;
      margin-bottom: 12px;
      background: #f9fafb;
    }

    .patient-info-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px 16px;
      font-size: 9pt;
    }

    .patient-field {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .patient-label {
      font-weight: 600;
      color: #4b5563;
    }

    .patient-value {
      color: #111827;
    }

    .patient-name-value {
      font-family: 'Noto Sans Arabic', 'Segoe UI', 'Tahoma', Arial, sans-serif;
      direction: rtl;
    }

    .lab-code-value {
      color: #1d4ed8;
      font-family: monospace;
      font-weight: 600;
    }

    /* Test Results Section - matching React TestResultsTable exactly */
    .test-section {
      margin-bottom: 8px;
      page-break-inside: auto;
    }

    .test-header-bar {
      background: #1e40af;
      color: white;
      padding: 4px 8px;
      font-weight: 600;
      font-size: 10pt;
      display: flex;
      justify-content: space-between;
      align-items: center;
      page-break-after: avoid;
    }

    .test-category {
      font-size: 8pt;
      font-weight: normal;
      opacity: 0.9;
    }

    .test-fields {
      border: 1px solid #d1d5db;
      border-top: none;
    }

    .test-fields table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
    }

    /* CRITICAL: Table header repeats on each page when table spans multiple pages */
    .test-fields thead {
      display: table-header-group;
    }

    .test-fields tbody {
      display: table-row-group;
    }

    .test-fields th {
      background: #f3f4f6;
      padding: 2px 6px;
      text-align: left;
      font-weight: 600;
      color: #374151;
      border-bottom: 1px solid #d1d5db;
      border-right: 1px solid #d1d5db;
    }

    .test-fields th:last-child {
      border-right: none;
    }

    .test-fields th.text-center {
      text-align: center;
    }

    .test-fields td {
      padding: 2px 6px;
      border-bottom: 1px solid #e5e7eb;
      border-right: 1px solid #e5e7eb;
    }

    .test-fields td:last-child {
      border-right: none;
    }

    .test-fields tr:last-child td {
      border-bottom: none;
    }

    .test-fields tr:nth-child(even) {
      background: #f9fafb;
    }

    /* Prevent rows from breaking across pages */
    .test-fields tr {
      page-break-inside: avoid;
    }

    .field-name {
      color: #1f2937;
      width: 40%;
    }

    .field-value {
      text-align: center;
      width: 20%;
    }

    .field-unit {
      text-align: center;
      color: #4b5563;
      width: 15%;
    }

    .field-range {
      text-align: center;
      color: #6b7280;
      font-size: 8pt;
      width: 25%;
    }

    /* Abnormal value highlighting */
    .abnormal {
      color: #dc2626;
      font-weight: bold;
    }

    /* Footer Section - fixed at bottom of every page */
    .report-footer {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
    }

    .footer-box {
      border: 1px solid #d1d5db;
      border-radius: 4px;
      background: #f9fafb;
      padding: 8px 0;
    }

    .footer-content {
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      color: #4b5563;
    }

    .footer-left {
      flex: 1;
      text-align: right;
      padding-right: 8px;
    }

    .footer-center {
      flex: 1;
      text-align: center;
    }

    .footer-right {
      flex: 1;
      text-align: left;
      padding-left: 8px;
    }

    .footer-address {
      font-family: 'Noto Sans Arabic', 'Segoe UI', 'Tahoma', Arial, sans-serif;
      direction: rtl;
      text-align: right;
      margin: 0;
      padding: 0;
    }

    .signature-line {
      margin-top: 12px;
      border-top: 1px solid #9ca3af;
      width: 120px;
      text-align: center;
      padding-top: 4px;
      font-size: 8pt;
      color: #6b7280;
      margin-left: auto;
      margin-right: auto;
    }

    /* Page Number */
    .page-number {
      text-align: center;
      font-size: 9pt;
      color: #6b7280;
      margin-top: 4px;
    }

    /* Print-specific styles */
    @media print {
      @page {
        size: A4 portrait;
        margin: ${PAGE_MARGIN_MM}mm;
      }

      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      /* A4 page container with fixed height for footer positioning */
      .print-wrapper {
        position: relative;
        width: 100%;
        min-height: ${A4_HEIGHT_MM - (PAGE_MARGIN_MM * 2) - 1}mm;
        padding-bottom: ${FOOTER_HEIGHT_MM + 5}mm; /* Space for footer */
      }

      .print-header-section {
        display: block;
      }

      .print-content-section {
        display: block;
      }

      .print-footer-section {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
      }

      /* Page break controls */
      .test-section {
        page-break-inside: auto;
      }

      .test-header-bar {
        page-break-after: avoid;
      }

      .test-fields tr {
        page-break-inside: avoid;
      }

      /* Repeat table headers on each page */
      thead {
        display: table-header-group;
      }

      tfoot {
        display: table-footer-group;
      }
    }

    /* Screen preview styles - iframe fills its container, scaling done externally */
    @media screen {
      body {
        background: white;
        padding: 0;
      }

      .print-wrapper {
        position: relative;
        width: 100%;
        min-height: ${A4_HEIGHT_MM}mm;
        padding: ${PAGE_MARGIN_MM}mm;
        padding-bottom: ${FOOTER_HEIGHT_MM + PAGE_MARGIN_MM + 5}mm;
        margin: 0;
        background: white;
      }
    }
  `;
}

/**
 * Generates HTML for a continuous document that uses CSS for pagination.
 * Header and patient info appear only once at the top.
 * Footer is placed in a table-footer-group to appear at the bottom of every page.
 * Tables use thead for repeating headers across pages.
 */
function generateContinuousPageHTML(
  header: HeaderData,
  patientInfo: PatientInfo,
  labCode: number,
  testDate: string | undefined,
  tests: PrintableTest[],
  footer: FooterData,
  _totalPages: number // Reserved for future page numbering feature
): string {
  const printDate = new Date(footer.printDate).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return `
    <div class="print-wrapper">
      <!-- Main Content Table -->
      <table style="width: 100%; border-collapse: collapse; border: none; margin: 0; padding: 0;">
        <tbody style="display: table-row-group;">
          <tr>
            <td style="padding: 0; vertical-align: top;">
              <!-- Header Section - appears only on first page -->
              <div class="print-header-section">
                ${generateHeaderHTML(header)}
                ${generatePatientInfoHTML(patientInfo, labCode, testDate)}
              </div>
              
              <!-- Content Section - flows across pages -->
              <div class="print-content-section">
                ${tests.map(test => generateTestHTML(test)).join('\n')}
              </div>
            </td>
          </tr>
        </tbody>
        <!-- Note: tfoot and fixed spacer removed from every page to maximize space -->
      </table>
      
      <!-- Footer Section - only at the very end of the report content -->
      <div class="print-footer-container">
        <div class="report-footer">
          <div class="footer-box">
            <div class="footer-content">
              <div class="footer-left">
                <div class="footer-address arabic-text">${escapeHTML(footer.address)}</div>
                <div>Phone: ${escapeHTML(footer.phone)}</div>
                ${footer.email ? `<div>Email: ${escapeHTML(footer.email)}</div>` : ''}
              </div>
              <div class="footer-center">
                <div class="signature-line">Signature</div>
              </div>
              <div class="footer-right">
                <div>Print Date: ${printDate}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Generates HTML for the report header - Symmetric three-column layout.
 * Logo appears on BOTH left and right sides for a balanced, professional look.
 */
function generateHeaderHTML(header: HeaderData): string {
  const logoHTML = header.logoPath 
    ? `<div class="logo-container"><img src="${escapeHTML(header.logoPath)}" alt="Lab Logo" /></div>`
    : `<div class="logo-placeholder"></div>`;

  return `
    <div class="report-header">
      <div class="header-left">
        ${logoHTML}
      </div>
      <div class="header-center">
        <div class="lab-name arabic-text">${escapeHTML(header.labName)}</div>
        ${header.labNameEnglish ? `<div class="lab-name-english">${escapeHTML(header.labNameEnglish)}</div>` : ''}
        <div class="specialist-info">${escapeHTML(header.specialistInfo)}</div>
      </div>
      <div class="header-right">
        ${logoHTML}
      </div>
    </div>
  `;
}

/**
 * Generates HTML for patient information - matching React PatientInfoTable exactly.
 */
function generatePatientInfoHTML(patientInfo: PatientInfo, labCode: number, testDate?: string): string {
  const ageUnit = patientInfo.ageUnit === 'years' ? 'Y' : patientInfo.ageUnit === 'months' ? 'M' : 'D';
  const ageDisplay = `${patientInfo.age} ${ageUnit}`;
  const sexDisplay = patientInfo.sex === 'male' ? 'Male' : 'Female';
  
  // Format test date
  let testDateDisplay = '-';
  if (testDate) {
    try {
      const date = new Date(testDate);
      testDateDisplay = date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      testDateDisplay = testDate;
    }
  }

  return `
    <div class="patient-info">
      <div class="patient-info-grid">
        <div class="patient-field">
          <span class="patient-label">Name:</span>
          <span class="patient-value patient-name-value">${escapeHTML(patientInfo.name || '-')}</span>
        </div>
        <div class="patient-field">
          <span class="patient-label">Sex:</span>
          <span class="patient-value">${sexDisplay}</span>
        </div>
        <div class="patient-field">
          <span class="patient-label">Age:</span>
          <span class="patient-value">${escapeHTML(ageDisplay)}</span>
        </div>
        <div class="patient-field">
          <span class="patient-label">Lab Code:</span>
          <span class="patient-value lab-code-value">${labCode}</span>
        </div>
        <div class="patient-field">
          <span class="patient-label">Ref. By:</span>
          <span class="patient-value">${escapeHTML(patientInfo.referredBy || '-')}</span>
        </div>
        <div class="patient-field">
          <span class="patient-label">Test Date:</span>
          <span class="patient-value">${testDateDisplay}</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Generates HTML for a test section - matching React TestResultsTable exactly.
 * Only includes fields that have values (ink saver feature).
 * Uses thead for repeating table headers across pages.
 * Special handling for HCG test with pregnancy week reference table.
 * Supports sectioned tests like CBC with section headers.
 */
function generateTestHTML(test: PrintableTest): string {
  // Filter out empty fields (ink saver feature)
  const filledFields = test.fields.filter(field => {
    const displayValue = field.isOverridden ? field.value : (field.calculatedValue || field.value);
    return displayValue && displayValue.trim() !== '';
  });
  
  // If no fields have values, don't render the test at all
  if (filledFields.length === 0) {
    return '';
  }
  
  // Check if this is an HCG test (special layout)
  const isHCGTest = test.templateName.toLowerCase().includes('hcg') || 
                    test.templateName.toLowerCase().includes('pregnancy') ||
                    test.category.toLowerCase().includes('pregnancy');
  
  if (isHCGTest) {
    return generateHCGTestHTML(test, filledFields);
  }
  
  // Check if this test has sections (like CBC)
  if (test.sections && test.sections.length > 0) {
    return generateSectionedTestHTML(test, filledFields);
  }
  
  const fieldsHTML = filledFields.map((field, index) => generateFieldRowHTML(field, index, filledFields.length)).join('\n');

  return `
    <div class="test-section">
      <div class="test-header-bar">
        <span>${escapeHTML(test.templateName)}</span>
        <span class="test-category">(${escapeHTML(test.category)})</span>
      </div>
      <div class="test-fields">
        <table>
          <thead>
            <tr>
              <th class="field-name">Test</th>
              <th class="text-center field-value">Result</th>
              <th class="text-center field-unit">Unit</th>
              <th class="text-center field-range">Reference Range</th>
            </tr>
          </thead>
          <tbody>
            ${fieldsHTML}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/**
 * Generates HTML for a sectioned test (like CBC) with section headers.
 */
function generateSectionedTestHTML(test: PrintableTest, filledFields: ReportField[]): string {
  // Group fields by section
  const groupedFields: { section: { id: string; name: string } | null; fields: ReportField[] }[] = [];
  
  if (test.sections) {
    test.sections.forEach(section => {
      const sectionFields = filledFields.filter(f => f.sectionId === section.id);
      if (sectionFields.length > 0) {
        groupedFields.push({ section, fields: sectionFields });
      }
    });
  }
  
  // Add any fields without a section
  const unsectionedFields = filledFields.filter(f => !f.sectionId);
  if (unsectionedFields.length > 0) {
    groupedFields.push({ section: null, fields: unsectionedFields });
  }
  
  // Generate rows with section headers
  let rowsHTML = '';
  let globalIndex = 0;
  const totalFields = filledFields.length;
  
  groupedFields.forEach((group) => {
    // Add section header row
    if (group.section) {
      rowsHTML += `
        <tr style="background: #dbeafe;">
          <td colspan="4" style="padding: 4px 8px; font-weight: 600; color: #1e40af; font-size: 9pt; border-bottom: 1px solid #d1d5db;">
            ${escapeHTML(group.section.name)}
          </td>
        </tr>
      `;
    }
    
    // Add field rows
    group.fields.forEach((field, index) => {
      const displayValue = field.isOverridden ? field.value : (field.calculatedValue || field.value);
      const isLastRow = globalIndex === totalFields - 1;
      const rowClass = index % 2 === 0 ? '' : 'style="background: #f9fafb;"';
      
      let valueContent = escapeHTML(displayValue || '');
      if (field.isAbnormal) {
        const arrow = field.abnormalDirection === 'high' ? ' ↑' : field.abnormalDirection === 'low' ? ' ↓' : '';
        valueContent = `<span style="color: #dc2626; font-weight: bold;">${valueContent}${arrow}</span>`;
      }
      
      rowsHTML += `
        <tr ${rowClass}>
          <td class="field-name" style="padding-left: 16px; ${isLastRow ? 'border-bottom: none;' : ''}">${escapeHTML(field.fieldName)}</td>
          <td class="field-value" style="text-align: center; ${isLastRow ? 'border-bottom: none;' : ''}">${valueContent}</td>
          <td class="field-unit" style="text-align: center; ${isLastRow ? 'border-bottom: none;' : ''}">${escapeHTML(field.unit || '-')}</td>
          <td class="field-range" style="text-align: center; ${isLastRow ? 'border-bottom: none;' : ''}">${escapeHTML(field.referenceRange || '-')}</td>
        </tr>
      `;
      globalIndex++;
    });
  });

  return `
    <div class="test-section">
      <div class="test-header-bar">
        <span>${escapeHTML(test.templateName)}</span>
        <span class="test-category">(${escapeHTML(test.category)})</span>
      </div>
      <div class="test-fields">
        <table>
          <thead>
            <tr>
              <th class="field-name">Test</th>
              <th class="text-center field-value">Result</th>
              <th class="text-center field-unit">Unit</th>
              <th class="text-center field-range">Reference Range</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/**
 * Generates special HTML layout for HCG test with pregnancy week reference table.
 */
function generateHCGTestHTML(test: PrintableTest, filledFields: ReportField[]): string {
  // Get the HCG field (usually just one)
  const hcgField = filledFields[0];
  const displayValue = hcgField?.isOverridden ? hcgField.value : (hcgField?.calculatedValue || hcgField?.value || '');
  
  // HCG reference ranges by pregnancy week
  const hcgRanges = [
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

  const rangeRowsHTML = hcgRanges.map((r, i) => `
    <tr ${i % 2 === 1 ? 'class="row-even"' : ''}>
      <td style="padding: 2px 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${r.week}</td>
      <td style="padding: 2px 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${r.range}</td>
    </tr>
  `).join('');

  return `
    <div class="test-section">
      <div class="test-header-bar">
        <span>${escapeHTML(test.templateName)}</span>
        <span class="test-category">(${escapeHTML(test.category)})</span>
      </div>
      <div class="test-fields">
        <!-- Main Result Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
          <thead>
            <tr>
              <th style="width: 40%; text-align: left;">Test</th>
              <th style="width: 30%; text-align: center;">Result</th>
              <th style="width: 30%; text-align: center;">Unit</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding: 4px 8px; border-bottom: 1px solid #e5e7eb;">${escapeHTML(hcgField?.fieldName || 'Q.B-HCG')}</td>
              <td style="padding: 4px 8px; border-bottom: 1px solid #e5e7eb; text-align: center; font-weight: bold;">${escapeHTML(displayValue)}</td>
              <td style="padding: 4px 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${escapeHTML(hcgField?.unit || 'mIU/mL')}</td>
            </tr>
          </tbody>
        </table>
        
        <!-- Reference Range Section -->
        <div style="margin-top: 8px; border: 1px solid #d1d5db; border-radius: 4px; overflow: hidden;">
          <!-- Reference header using theme class -->
          <div class="test-header-bar" style="text-align: center; font-size: 10pt;">
            Reference Ranges
          </div>
          <div style="padding: 6px 8px; border-bottom: 1px solid #d1d5db; font-size: 9pt; background: #f9fafb;">
            <strong>Non-pregnant woman:</strong> &lt; 2.0 mIU/mL
          </div>
          
          <!-- Pregnant women table -->
          <div style="padding: 4px;">
            <div style="font-weight: 600; font-size: 9pt; padding: 4px 8px; background: #f3f4f6; margin-bottom: 4px; border-bottom: 1px solid #d1d5db;">
              Pregnant Women
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 8pt;">
              <thead>
                <tr>
                  <th style="width: 40%; text-align: center;">Weeks of Pregnancy</th>
                  <th style="width: 60%; text-align: center;">Total B.hCG Level Range</th>
                </tr>
              </thead>
              <tbody>
                ${rangeRowsHTML}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Generates HTML for a field row - matching React TestResultsTable exactly.
 */
function generateFieldRowHTML(field: ReportField, index: number, totalFields: number): string {
  const displayValue = field.isOverridden ? field.value : (field.calculatedValue || field.value);
  const isLastRow = index === totalFields - 1;
  const rowClass = index % 2 === 0 ? '' : 'style="background: #f9fafb;"';
  
  let valueContent = escapeHTML(displayValue || '');
  if (field.isAbnormal) {
    const arrow = field.abnormalDirection === 'high' ? ' ↑' : field.abnormalDirection === 'low' ? ' ↓' : '';
    valueContent = `<span style="color: #dc2626; font-weight: bold;">${valueContent}${arrow}</span>`;
  }

  return `
    <tr ${rowClass}>
      <td class="field-name" ${isLastRow ? 'style="border-bottom: none;"' : ''}>${escapeHTML(field.fieldName)}</td>
      <td class="field-value" ${isLastRow ? 'style="border-bottom: none; text-align: center;"' : 'style="text-align: center;"'}>${valueContent}</td>
      <td class="field-unit" ${isLastRow ? 'style="border-bottom: none; text-align: center;"' : 'style="text-align: center;"'}>${escapeHTML(field.unit || '-')}</td>
      <td class="field-range" ${isLastRow ? 'style="border-bottom: none; text-align: center;"' : 'style="text-align: center;"'}>${escapeHTML(field.referenceRange || '-')}</td>
    </tr>
  `;
}

/**
 * Escapes HTML special characters to prevent XSS.
 */
function escapeHTML(str: string): string {
  const htmlEntities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return str.replace(/[&<>"']/g, char => htmlEntities[char] || char);
}

/**
 * Prints the report using Electron's print API.
 * This function should be called from the renderer process.
 * 
 * Requirements: 7.1, 16.1, 16.2
 * 
 * @param pages - The pages to print
 * @returns Promise that resolves when print is complete or rejects on error
 */
export async function print(pages: PrintPage[]): Promise<void> {
  const html = generatePrintHTML(pages);
  
  // Check if we're in Electron environment
  if (typeof window !== 'undefined' && window.electronAPI) {
    return window.electronAPI.print(html);
  }
  
  // Fallback for browser environment (preview)
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  } else {
    throw new Error('Unable to open print window. Please check popup blocker settings.');
  }
}

// Export constants for testing
export const LAYOUT_CONSTANTS = {
  A4_WIDTH_MM,
  A4_HEIGHT_MM,
  PAGE_MARGIN_MM,
  CONTENT_WIDTH_MM,
  CONTENT_HEIGHT_MM,
  HEADER_HEIGHT_MM,
  PATIENT_INFO_HEIGHT_MM,
  FOOTER_HEIGHT_MM,
  PAGE_NUMBER_HEIGHT_MM,
  AVAILABLE_TEST_HEIGHT_MM,
  TEST_HEADER_HEIGHT_MM,
  FIELD_ROW_HEIGHT_MM,
  TEST_SPACING_MM,
};

// Export the PrintEngine interface for type checking
export interface PrintEngine {
  calculatePages(report: Report, selectedTests: SelectedTest[], settings: Settings): PrintPage[];
  generatePrintHTML(pages: PrintPage[], themeId?: string): string;
  print(pages: PrintPage[]): Promise<void>;
}

// Default export as an object implementing the interface
export const printEngine: PrintEngine = {
  calculatePages,
  generatePrintHTML,
  print,
};

export default printEngine;
