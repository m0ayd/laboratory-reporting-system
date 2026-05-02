// ============================================
// Gender and Age Types
// ============================================

export type Gender = 'male' | 'female';
export type GenderOption = Gender | 'both';
export type AgeUnit = 'years' | 'months' | 'days';
export type FieldType = 'numeric' | 'text' | 'dropdown' | 'table';

// ============================================
// Reference Range Definitions
// ============================================

export interface ReferenceRangeDefinition {
  id: string;
  gender: GenderOption;
  ageMin?: number;
  ageMax?: number;
  min?: number;
  max?: number;
  displayText: string; // e.g., "70-100" or "<200"
}

// ============================================
// Table Column Definition
// ============================================

export interface TableColumn {
  id: string;
  name: string;
  width: number;
}

// ============================================
// Table Row Definition (new table builder system)
// ============================================

export interface TableRow {
  id: string;
  parameter: string;          // Row label e.g. "WBC"
  unit: string;               // e.g. "10^9/L"
  referenceRanges: ReferenceRangeDefinition[]; // supports gender/age ranges
  order: number;
}

// ============================================
// Template Section Definition (for grouped tests like CBC)
// ============================================

export interface TemplateSection {
  id: string;
  name: string;
  nameArabic?: string;
  order: number;
}

// ============================================
// Template Field Definition
// ============================================

export interface TemplateField {
  id: string;
  name: string;
  fullName?: string; // Full descriptive name
  nameArabic?: string;
  type: FieldType;
  unit?: string;
  formula?: string;
  dropdownOptions?: string[];
  tableColumns?: TableColumn[];
  tableRows?: TableRow[];     // new: used when type === 'table' (table builder)
  referenceRanges: ReferenceRangeDefinition[];
  sectionId?: string; // Reference to section for grouped tests
  order: number;
}

// ============================================
// Test Template
// ============================================

export interface TestTemplate {
  id: string;
  name: string;
  nameArabic?: string;
  category: string;
  isComplex: boolean; // Forces full-page layout
  price?: number;     // new: test price (editable from Finance section)
  sections?: TemplateSection[]; // Optional sections for grouped tests like CBC
  fields: TemplateField[];
  createdAt: string;
  updatedAt: string;
}


// ============================================
// Patient Information
// ============================================

export interface PatientInfo {
  name: string; // Arabic
  sex: Gender;
  age: number;
  ageUnit: AgeUnit;
  referredBy?: string;
}

// ============================================
// Report Field
// ============================================

export interface ReportField {
  fieldId: string;
  fieldName: string;
  value: string;
  calculatedValue?: string; // From formula
  isOverridden: boolean; // User overrode formula result
  unit?: string;
  referenceRange?: string;
  isAbnormal: boolean;
  abnormalDirection?: 'high' | 'low';
  sectionId?: string; // Reference to section for grouped tests
}

// ============================================
// Report Test
// ============================================

export interface ReportTest {
  templateId: string;
  templateName: string;
  category: string;
  fields: ReportField[];
}

// ============================================
// Report
// ============================================

export interface Report {
  id: string;
  labCode: number;
  patientInfo: PatientInfo;
  testDate: string; // User-editable test date
  printDate?: string; // Auto-generated on print
  createdAt: string;
  updatedAt: string;
  tests: ReportTest[];
}

// ============================================
// Settings
// ============================================

export interface Settings {
  labName: string; // Arabic
  labNameEnglish?: string;
  specialistInfo: string;
  address: string; // Arabic
  phone: string;
  email?: string;
  logoPath?: string;
  labCodeCounter: number;
  githubRepoUrl?: string;
  lastBackupDate?: string;
  categoryOrder?: string[]; // Custom category ordering for sidebar
  pdfSavePath?: string;     // Folder path for saving PDF reports
  autoBackupInterval?: number; // hours: 0 = disabled, 1, 6, 12, 24
  autoBackupKeepCount?: number; // how many backup files to keep (default 7)
  reportTheme?: string; // print theme ID (default: 'classic')
  uiTheme?: 'light' | 'dark'; // interface theme
}

// ============================================
// Backup File Format
// ============================================

export interface BackupFile {
  formatVersion: '1.0';
  createdAt: string;
  appVersion: string;
  data: {
    settings: Settings;
    templates: TestTemplate[];
    reports: Report[];
    finance?: any; // Finance module data (transactions, expenses, etc.)
  };
  checksum: string; // SHA-256 of data
}

// ============================================
// Backup Data (internal use)
// ============================================

export interface BackupData {
  version: string;
  timestamp: string;
  templates: TestTemplate[];
  reports: Report[];
  settings: Settings;
  labCodeCounter: number;
  finance?: any;
}

// ============================================
// Validation Results
// ============================================

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface BackupValidationResult extends ValidationResult {
  backup?: BackupData;
}

// ============================================
// Formula Engine Types
// ============================================

export interface FormulaResult {
  success: boolean;
  value?: number; // Raw calculated value
  roundedValue?: string; // Value rounded to 2 decimal places for display
  error?: string;
}

// ============================================
// Reference Range Engine Types
// ============================================

export interface ReferenceRange {
  min?: number;
  max?: number;
  displayText: string;
}

export interface AbnormalResult {
  isAbnormal: boolean;
  direction?: 'high' | 'low';
}

// ============================================
// Print Engine Types
// ============================================

export interface HeaderData {
  labName: string;
  labNameEnglish?: string;
  specialistInfo: string;
  logoPath?: string;
}

export interface FooterData {
  address: string;
  phone: string;
  email?: string;
  printDate: string;
}

export interface PrintableTest {
  templateName: string;
  category: string;
  fields: ReportField[];
  isComplex: boolean;
  sections?: TemplateSection[]; // Optional sections for grouped tests like CBC
}

export interface PrintPage {
  pageNumber: number;
  totalPages: number;
  header: HeaderData;
  patientInfo: PatientInfo;
  tests: PrintableTest[];
  footer: FooterData;
  labCode: number;
  testDate?: string;
}

// ============================================
// Report Filter for Archive Search
// ============================================

export interface ReportFilter {
  patientName?: string;
  labCode?: number;
  dateFrom?: string;
  dateTo?: string;
}

// ============================================
// Selected Test (for dashboard)
// ============================================

export interface SelectedTest {
  templateId: string;
  template: TestTemplate;
  fields: ReportField[];
}

// ============================================
// Archive Performance Optimization Types
// ============================================

export interface PaginatedReportQuery {
  limit: number;
  offset: number;
  filters?: ReportFilter;
  sortBy?: 'labCode' | 'testDate' | 'createdAt';
  sortOrder?: 'ASC' | 'DESC';
}

export interface ReportSummary {
  id: string;
  labCode: number;
  patient_name: string;
  testDate: string;
  printDate?: string;
  createdAt: string;
  testCount: number;
}

export interface PaginatedReportResult {
  reports: ReportSummary[];
  totalCount: number;
  hasMore: boolean;
  currentPage: number;
  totalPages: number;
}

export interface PerformanceMetrics {
  queryExecutionTime: number;
  memoryUsage: number;
  indexEfficiency: number;
  cacheHitRate: number;
  totalReportCount: number;
  indexedReportCount: number;
}

export interface MigrationResult {
  success: boolean;
  migratedCount: number;
  errorCount: number;
  errors: string[];
  executionTime: number;
}

// ============================================
// Performance Configuration Types
// ============================================

export interface PerformanceConfig {
  pageSize: number;
  debounceMs: number;
  queryTimeoutMs: number;
  enablePerformanceLogging: boolean;
}

export interface BenchmarkResult {
  operationName: string;
  recordCount: number;
  executionTimeMs: number;
  memoryUsageMB: number;
  throughputRecordsPerSecond: number;
  success: boolean;
  error?: string;
}
