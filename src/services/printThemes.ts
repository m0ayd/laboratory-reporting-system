/**
 * Print Themes
 * Each theme overrides the CSS classes used by the actual HTML structure in printEngine.ts.
 *
 * Actual HTML classes used:
 *   .report-header, .header-left, .header-center, .header-right
 *   .lab-name, .lab-name-english, .specialist-info, .logo-container img
 *   .patient-info, .patient-info-grid, .patient-field, .patient-label, .patient-value
 *   .test-section, .test-header-bar, .test-category, .test-fields table/th/td
 *   .field-name, .field-value, .field-unit, .field-range, .abnormal
 *   .report-footer, .footer-box, .footer-content, .footer-left/center/right
 *   .footer-address, .signature-line, .page-number
 *   .print-wrapper, .print-header-section, .print-content-section, .print-footer-section
 */

export interface PrintTheme {
  id: string;
  name: string;
  description: string;
  category: 'simple' | 'advanced';
  previewColors: string[];
  getCSS: () => string;
}

export const FONT_FACE_CSS = (regularB64: string, boldB64: string) => `
  @font-face { font-family:'Noto Sans Arabic'; src:url(data:font/woff2;base64,${regularB64}) format('woff2'); font-weight:400; }
  @font-face { font-family:'Noto Sans Arabic'; src:url(data:font/woff2;base64,${boldB64}) format('woff2'); font-weight:700; }
`;

// ─── Shared base (page layout, fonts, reset) ─────────────────────────────────

const BASE = (pageMarginMm = 10) => `
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:Arial,sans-serif; font-size:11pt; line-height:1.4; color:#000; height:auto; }
  .arabic-text { font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; text-align:right; }
  .report-container { width:100%; min-height:100%; }
  .header-left { flex-shrink:0; width:80px; display:flex; align-items:center; }
  .header-center { flex:1; text-align:center; padding:0 16px; }
  .header-center > * { text-align:center !important; margin:0 auto; display:block; }
  .header-right { flex-shrink:0; width:80px; display:flex; align-items:center; justify-content:center; }
  .logo-container img { max-width:80px; max-height:80px; object-fit:contain; }
  .logo-placeholder { width:80px; height:80px; background:#f3f4f6; border-radius:4px; }
  .specialist-info { font-size:11px; color:#4b5563; margin-top:4px; white-space:pre-line; text-align:center !important; }
  .patient-info-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:4px 16px; font-size:9pt; }
  .patient-field { display:flex; align-items:center; gap:4px; }
  .patient-label { font-weight:600; color:#4b5563; }
  .patient-value { color:#111827; }
  .patient-name-value { font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-code-value { color:#1d4ed8; font-family:monospace; font-weight:600; }
  .test-fields { border:1px solid #d1d5db; border-top:none; }
  .test-fields table { width:100%; border-collapse:collapse; font-size:9pt; }
  .test-fields thead { display:table-header-group; }
  .test-fields tbody { display:table-row-group; }
  .test-fields th { background:#f3f4f6; padding:2px 6px; text-align:left; font-weight:600; color:#374151; border-bottom:1px solid #d1d5db; border-right:1px solid #d1d5db; }
  .test-fields th:last-child { border-right:none; }
  .test-fields td { padding:2px 6px; border-bottom:1px solid #e5e7eb; border-right:1px solid #e5e7eb; }
  .test-fields td:last-child { border-right:none; }
  .test-fields tr:last-child td { border-bottom:none; }
  .test-fields tr:nth-child(even) { background:#f9fafb; }
  .test-fields tr { page-break-inside:avoid; }
  .field-name { color:#1f2937; width:40%; }
  .field-value { text-align:center; width:20%; }
  .field-unit { text-align:center; color:#4b5563; width:15%; }
  .field-range { text-align:center; color:#6b7280; font-size:8pt; width:25%; }
  .test-section { margin-bottom:8px; page-break-inside:auto; }
  .test-category { font-size:8pt; font-weight:normal; opacity:.9; }
  .report-footer { position:relative; margin-top:20px; }
  .footer-box { border:1px solid #d1d5db; border-radius:4px; background:#f9fafb; padding:8px 0; }
  .footer-content { display:flex; justify-content:space-between; font-size:9pt; color:#4b5563; }
  .footer-left { flex:1; text-align:right; padding-right:8px; }
  .footer-center { flex:1; text-align:center; }
  .footer-right { flex:1; text-align:left; padding-left:8px; }
  .footer-address { font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; text-align:right; }
  .signature-line { margin-top:12px; border-top:1px solid #9ca3af; width:120px; text-align:center; padding-top:4px; font-size:8pt; color:#6b7280; margin-left:auto; margin-right:auto; }
  .page-number { text-align:center; font-size:9pt; color:#6b7280; margin-top:4px; }
  @media print {
    @page { size:A4 portrait; margin:${pageMarginMm}mm; }
    body { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .print-wrapper { position:relative; width:100%; min-height:${296-(pageMarginMm*2)}mm; padding-bottom:5mm; display:flex; flex-direction:column; }
    .print-footer-container { margin-top:auto; }
    .report-footer { position:relative !important; padding-top:20px; }
    .test-section { page-break-inside:auto; }
    .test-header-bar { page-break-after:avoid; }
    thead { display:table-header-group; }
    tfoot { display:none; }
  }
  @media screen {
    body { background:white; }
    .print-wrapper { position:relative; width:100%; min-height:297mm; padding:${pageMarginMm}mm; padding-bottom:10mm; margin:0; background:white; }
  }
`;

// ─── SIMPLE THEMES ────────────────────────────────────────────────────────────

// 1. Classic — blue accent (default)
const classicCSS = () => `
  ${BASE()}
  .report-header { display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #1e3a8a; padding-bottom:10px; margin-bottom:10px; }
  .lab-name { font-size:20px; font-weight:bold; color:#1e3a8a; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-name-english { font-size:16px; font-weight:bold; color:#1e3a8a; margin-top:2px; }
  .patient-info { border:1px solid #d1d5db; border-radius:4px; padding:8px; margin-bottom:12px; background:#f0f4ff; }
  .test-header-bar { background:#1e40af; color:white; padding:4px 8px; font-weight:600; font-size:10pt; display:flex; justify-content:space-between; align-items:center; }
`;

// 2. Modern — teal header bar
const modernCSS = () => `
  ${BASE()}
  .report-header { display:flex; justify-content:space-between; align-items:center; background:#0891b2; color:#fff; padding:12px 16px; margin-bottom:14px; }
  .lab-name { font-size:18px; font-weight:bold; color:#fff; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-name-english { font-size:14px; font-weight:bold; color:#e0f2fe; margin-top:2px; }
  .specialist-info { font-size:10px; color:#bae6fd; margin-top:3px; white-space:pre-line; }
  .patient-info { border-left:4px solid #0891b2; background:#f8fafc; padding:8px 12px; margin-bottom:12px; }
  .test-header-bar { background:#0891b2; color:white; padding:4px 8px; font-weight:600; font-size:10pt; display:flex; justify-content:space-between; align-items:center; }
  .test-fields th { background:#e0f2fe; color:#0e7490; }
`;

// 3. Elegant — purple accent, minimal lines
const elegantCSS = () => `
  ${BASE()}
  .report-header { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e5e7eb; padding-bottom:12px; margin-bottom:4px; }
  .lab-name { font-size:22px; font-weight:bold; color:#111; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; letter-spacing:-0.5px; }
  .lab-name-english { font-size:14px; color:#9ca3af; margin-top:2px; letter-spacing:1px; text-transform:uppercase; }
  .patient-info { background:#faf5ff; border-radius:8px; padding:10px 14px; margin-bottom:14px; }
  .patient-info-grid { grid-template-columns:repeat(3,1fr); }
  .test-header-bar { background:transparent; color:#7c3aed; padding:4px 0; font-weight:bold; font-size:10pt; border-bottom:2px solid #7c3aed33; display:flex; justify-content:space-between; }
  .test-fields { border:none; }
  .test-fields th { background:transparent; color:#6b7280; border-bottom:1px solid #e5e7eb; border-right:none; }
  .test-fields td { border-bottom:1px solid #f3f4f6; border-right:none; }
  .test-fields tr:nth-child(even) { background:transparent; }
`;

// 4. Monochrome — black & white, no colors
const monoCSS = () => `
  ${BASE()}
  .report-header { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #000; padding-bottom:10px; margin-bottom:12px; }
  .lab-name { font-size:20px; font-weight:bold; color:#000; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-name-english { font-size:16px; font-weight:bold; color:#000; margin-top:2px; }
  .specialist-info { color:#333; }
  .logo-container img { filter:grayscale(100%); }
  .patient-info { border:1px solid #000; padding:8px; margin-bottom:12px; background:#fff; }
  .patient-label { color:#000; }
  .test-header-bar { background:#000; color:#fff; padding:4px 8px; font-weight:600; font-size:10pt; display:flex; justify-content:space-between; }
  .test-fields th { background:#eee; color:#000; border-color:#000; }
  .test-fields td { border-color:#ccc; }
  .test-fields tr:nth-child(even) { background:#f5f5f5; }
  .abnormal { font-weight:bold; text-decoration:underline; color:#000; }
  .footer-box { border-color:#000; background:#fff; }
`;

// ─── ADVANCED THEMES ──────────────────────────────────────────────────────────

// 5. Green — fresh green accent
const greenCSS = () => `
  ${BASE()}
  .report-header { display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #059669; padding-bottom:10px; margin-bottom:10px; }
  .lab-name { font-size:20px; font-weight:bold; color:#059669; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-name-english { font-size:16px; font-weight:bold; color:#059669; margin-top:2px; }
  .patient-info { border:1px solid #a7f3d0; border-radius:6px; padding:8px; margin-bottom:12px; background:#f0fdf4; }
  .test-header-bar { background:#059669; color:white; padding:4px 8px; font-weight:600; font-size:10pt; display:flex; justify-content:space-between; align-items:center; }
  .test-fields th { background:#d1fae5; color:#065f46; border-color:#a7f3d0; }
  .test-fields td { border-color:#d1fae5; }
  .test-fields tr:nth-child(even) { background:#f0fdf4; }
`;

// 6. Warm — amber/brown accent
const warmCSS = () => `
  ${BASE()}
  .report-header { display:flex; justify-content:space-between; align-items:center; background:#b45309; color:#fff; padding:10px 16px; margin-bottom:14px; }
  .lab-name { font-size:18px; font-weight:bold; color:#fff; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-name-english { font-size:14px; font-weight:bold; color:#fef3c7; margin-top:2px; }
  .specialist-info { color:#fde68a; }
  .patient-info { border:1px solid #fcd34d; border-radius:4px; padding:8px; margin-bottom:12px; background:#fffbeb; }
  .test-header-bar { background:#b45309; color:white; padding:4px 8px; font-weight:600; font-size:10pt; display:flex; justify-content:space-between; }
  .test-fields th { background:#fef3c7; color:#92400e; border-color:#fcd34d; }
  .test-fields td { border-color:#fde68a; }
  .test-fields tr:nth-child(even) { background:#fffbeb; }
`;

// 7. Compact — smaller fonts, tighter spacing
const compactCSS = () => `
  ${BASE(8)}
  body { font-size:9.5pt; }
  .report-header { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #dc2626; padding-bottom:8px; margin-bottom:8px; }
  .lab-name { font-size:17px; font-weight:bold; color:#dc2626; font-family:'Noto Sans Arabic',Tahoma,Arial,sans-serif; direction:rtl; }
  .lab-name-english { font-size:13px; font-weight:bold; color:#dc2626; margin-top:1px; }
  .patient-info { border-left:3px solid #dc2626; background:#fff5f5; padding:5px 8px; margin-bottom:8px; }
  .patient-info-grid { font-size:8.5pt; gap:3px 12px; }
  .test-section { margin-bottom:5px; }
  .test-header-bar { background:#dc2626; color:white; padding:3px 6px; font-weight:600; font-size:9pt; display:flex; justify-content:space-between; }
  .test-fields table { font-size:8.5pt; }
  .test-fields th { padding:1px 5px; }
  .test-fields td { padding:1px 5px; }
`;

// ─── Registry ─────────────────────────────────────────────────────────────────

export const PRINT_THEMES: PrintTheme[] = [
  { id:'classic',    name:'كلاسيكي',      description:'أزرق داكن — الافتراضي',           category:'simple',   previewColors:['#1e3a8a','#f0f4ff','#fff'], getCSS: classicCSS },
  { id:'modern',     name:'عصري',          description:'هيدر فيروزي ملوّن',               category:'simple',   previewColors:['#0891b2','#f0f9ff','#fff'], getCSS: modernCSS },
  { id:'elegant',    name:'أنيق',          description:'بنفسجي مع خطوط رفيعة',            category:'simple',   previewColors:['#7c3aed','#faf5ff','#fff'], getCSS: elegantCSS },
  { id:'mono',       name:'أبيض وأسود',    description:'رسمي بدون ألوان نهائياً',         category:'simple',   previewColors:['#000','#eee','#fff'],       getCSS: monoCSS },
  { id:'green',      name:'أخضر',          description:'لون أخضر منعش',                   category:'advanced', previewColors:['#059669','#f0fdf4','#fff'], getCSS: greenCSS },
  { id:'warm',       name:'دافئ',          description:'هيدر بني ذهبي',                   category:'advanced', previewColors:['#b45309','#fffbeb','#fff'], getCSS: warmCSS },
  { id:'compact',    name:'مضغوط',         description:'أقصى كثافة — خطوط أصغر',         category:'advanced', previewColors:['#dc2626','#fff5f5','#fff'], getCSS: compactCSS },
];

export function getThemeById(id: string): PrintTheme {
  return PRINT_THEMES.find(t => t.id === id) ?? PRINT_THEMES[0];
}

