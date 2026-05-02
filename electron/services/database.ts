import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { app } from 'electron';
import type {
  TestTemplate,
  Report,
  Settings,
  ReportFilter,
  PaginatedReportQuery,
  ReportSummary,
  PaginatedReportResult,
  PerformanceMetrics,
  MigrationResult
} from '../../src/types';

// ============================================
// Pre-defined Templates
// ============================================

// Import pre-defined templates directly as JSON
// These are loaded on first installation when no templates exist
function getPredefinedTemplates(): TestTemplate[] {
  // In packaged app, templates are in resources/templates
  // In development, they're in resources/templates relative to project root
  let templatesDir: string;
  
  if (app.isPackaged) {
    templatesDir = path.join(process.resourcesPath, 'templates');
  } else {
    // In development, __dirname is dist-electron, so go up one level to project root
    templatesDir = path.join(__dirname, '../resources/templates');
  }

  const templateFiles = [
    // Routine tests
    'routine.json',
    'urine-analysis.json',
    'stool-analysis.json',
    'stool-reducing-substance.json',
    // Hematology
    'cbc-wbc.json',
    'cbc-rbc.json',
    'cbc-plt.json',
    'esr.json',
    'pbp.json',
    'retics-count.json',
    'sickling-test.json',
    'ict-malaria.json',
    // Clinical Chemistry
    'rbg.json',
    'b-urea.json',
    's-creatinine.json',
    's-uric-acid.json',
    's-calcium.json',
    'phosphorus.json',
    'k-na.json',
    'rft-e.json',
    'lft-e.json',
    'lipid-profile.json',
    'hba1c.json',
    'other-chemistry.json',
    'troponin.json',
    'd-dimer.json',
    // Serology
    'serum-hcg.json',
    'fob.json',
    'torch.json',
    'crp-q.json',
    'aso.json',
    'rh-factor.json',
    // ICT / Virology tests
    'ict-hbv.json',
    'ict-hcv.json',
    'ict-hiv.json',
    'ict-hav.json',
    'ict-syphilis.json',
    'ict-hpylori-serum.json',
    'ict-hpylori-stool.json',
    // Hormones
    'tsh.json',
    'tt3.json',
    'tt4.json',
    'ft3.json',
    'ft4.json',
    'fsh.json',
    'lh.json',
    'prl.json',
    'bhcg-quantitative.json',
    'testosterone.json',
    'psa.json',
    'fpsa.json',
    'amh.json',
    // Vitamins
    'vit-d.json',
    'b12.json',
    // Tumor markers
    'ca-125.json',
    'ca19-9.json',
    // Microbiology
    'culture.json',
    'dengue-virus.json',
    'typhoid.json',
    'brucella.json',
    // Coagulation
    'inr.json',
    'ptt.json',
    'clotting-bleeding-time.json',
    // Other
    'semen-analysis.json',
    'digital-pregnancy.json',
  ];

  const templates: TestTemplate[] = [];

  for (const file of templateFiles) {
    try {
      const filePath = path.join(templatesDir, file);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');
        const template = JSON.parse(content) as TestTemplate;
        templates.push(template);
      } else {
        console.warn(`Template file not found: ${filePath}`);
      }
    } catch (error) {
      console.error(`Failed to load template ${file}:`, error);
    }
  }

  return templates;
}

// ============================================
// Database Path Configuration
// ============================================

function getDatabasePath(): string {
  // Use %AppData%/laboratory-reporting-system on Windows
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'laboratory-reporting-system.db');
}

// ============================================
// Prepared Statements Cache for Performance
// ============================================

let preparedStatements: { [key: string]: any } = {};

function getPreparedStatement(database: Database.Database, key: string, sql: string) {
  if (!preparedStatements[key]) {
    preparedStatements[key] = database.prepare(sql);
  }
  return preparedStatements[key];
}

function clearPreparedStatements() {
  preparedStatements = {};
}

// ============================================
// Database Instance
// ============================================

let db: Database.Database | null = null;

// ============================================
// Automatic Migration on Startup
// ============================================

export function performStartupMigration(): MigrationResult {
  const database = initializeDatabase();
  const startTime = Date.now();

  try {
    console.log('Performing startup migration check...');

    // Check if patient_name column exists
    let needsPatientNameMigration = false;
    try {
      database.prepare('SELECT patient_name FROM reports LIMIT 1').get();
    } catch {
      needsPatientNameMigration = true;
    }

    // Check if indexes exist
    const indexExists = database.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='index' AND name='idx_reports_patient_name'
    `).get();

    let migratedCount = 0;
    const errors: string[] = [];

    // Add patient_name column if needed
    if (needsPatientNameMigration) {
      try {
        database.exec(`ALTER TABLE reports ADD COLUMN patient_name TEXT`);
        console.log('Added patient_name column to reports table');
      } catch (error) {
        const errorMsg = `Failed to add patient_name column: ${error}`;
        console.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    // Create indexes if they don't exist
    if (!indexExists) {
      try {
        database.exec(`
          CREATE INDEX IF NOT EXISTS idx_reports_patient_name ON reports(patient_name)
        `);
        database.exec(`
          CREATE INDEX IF NOT EXISTS idx_reports_pagination 
          ON reports(createdAt DESC, patient_name, testDate)
        `);
        console.log('Created performance indexes');
      } catch (error) {
        const errorMsg = `Failed to create indexes: ${error}`;
        console.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    // Migrate existing reports to populate patient_name column
    try {
      const needsMigration = database.prepare(`
        SELECT COUNT(*) as count 
        FROM reports 
        WHERE patient_name IS NULL
      `).get() as { count: number };

      if (needsMigration.count > 0) {
        console.log(`Migrating patient names for ${needsMigration.count} reports...`);

        const updateStmt = database.prepare(`
          UPDATE reports 
          SET patient_name = json_extract(patientInfo, '$.name') 
          WHERE patient_name IS NULL
        `);

        const result = updateStmt.run();
        migratedCount = result.changes;
        console.log(`Successfully migrated ${migratedCount} patient names`);
      }
    } catch (error) {
      const errorMsg = `Failed to migrate patient names: ${error}`;
      console.error(errorMsg);
      errors.push(errorMsg);
    }

    const executionTime = Date.now() - startTime;
    console.log(`Startup migration completed in ${executionTime}ms`);

    return {
      success: errors.length === 0,
      migratedCount,
      errorCount: errors.length,
      errors,
      executionTime
    };
  } catch (error) {
    const executionTime = Date.now() - startTime;
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('Startup migration failed:', errorMsg);
    
    return {
      success: false,
      migratedCount: 0,
      errorCount: 1,
      errors: [errorMsg],
      executionTime
    };
  }
}

// ============================================
// Database Initialization with Migration
// ============================================

export function initializeDatabase(): Database.Database {
  if (db) return db;

  const dbPath = getDatabasePath();
  db = new Database(dbPath);

  // Enable foreign keys
  db.pragma('foreign_keys = ON');

  // Create tables
  createTables(db);

  // Perform automatic startup migration
  const migrationResult = performStartupMigration();
  if (!migrationResult.success) {
    console.warn('Some migration steps failed, but database is still functional');
  }

  return db;
}

function createTables(database: Database.Database): void {
  // Templates table
  database.exec(`
    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      nameArabic TEXT,
      category TEXT NOT NULL,
      isComplex INTEGER NOT NULL DEFAULT 0,
      fields TEXT NOT NULL,
      price REAL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);

  // Add price column to existing databases (migration)
  try {
    database.exec(`ALTER TABLE templates ADD COLUMN price REAL`);
  } catch {
    // Column already exists
  }

  // Reports table
  database.exec(`
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      labCode INTEGER NOT NULL UNIQUE,
      patientInfo TEXT NOT NULL,
      testDate TEXT NOT NULL,
      printDate TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      tests TEXT NOT NULL
    )
  `);

  // Create indexes for faster search queries
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_reports_labCode ON reports(labCode);
    CREATE INDEX IF NOT EXISTS idx_reports_testDate ON reports(testDate);
    CREATE INDEX IF NOT EXISTS idx_reports_createdAt ON reports(createdAt DESC);
  `);

  // Settings table (single row)
  database.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      labName TEXT NOT NULL DEFAULT 'معمل الرضوان المتطــور للتحاليل الطبية',
      labNameEnglish TEXT,
      specialistInfo TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT 'سوق البرقيق شمال المستشفى',
      phone TEXT NOT NULL DEFAULT '0122188540',
      email TEXT,
      logoPath TEXT,
      labCodeCounter INTEGER NOT NULL DEFAULT 1,
      githubRepoUrl TEXT,
      lastBackupDate TEXT,
      categoryOrder TEXT
    )
  `);

  // Add categoryOrder column if it doesn't exist (migration for existing databases)
  try {
    database.exec(`ALTER TABLE settings ADD COLUMN categoryOrder TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Add pdfSavePath column if it doesn't exist (migration for existing databases)
  try {
    database.exec(`ALTER TABLE settings ADD COLUMN pdfSavePath TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Add auto backup columns if they don't exist
  try {
    database.exec(`ALTER TABLE settings ADD COLUMN autoBackupInterval INTEGER DEFAULT 0`);
  } catch { /* already exists */ }
  try {
    database.exec(`ALTER TABLE settings ADD COLUMN autoBackupKeepCount INTEGER DEFAULT 7`);
  } catch { /* already exists */ }
  try {
    database.exec(`ALTER TABLE settings ADD COLUMN reportTheme TEXT DEFAULT 'classic'`);
  } catch { /* already exists */ }
  try {
    database.exec(`ALTER TABLE settings ADD COLUMN uiTheme TEXT DEFAULT 'light'`);
  } catch { /* already exists */ }

  // ============================================
  // Archive Performance Optimization Migration
  // ============================================
  
  // Add patient_name column to reports table for fast searching
  try {
    database.exec(`ALTER TABLE reports ADD COLUMN patient_name TEXT`);
    console.log('Added patient_name column to reports table');
  } catch {
    // Column already exists, ignore error
  }

  // Create index on patient_name for fast search
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_reports_patient_name ON reports(patient_name)
  `);

  // Create composite index for optimized pagination with filtering
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_reports_pagination 
    ON reports(createdAt DESC, patient_name, testDate)
  `);

  // Migrate existing reports to populate patient_name column
  migratePatientNamesIfNeeded(database);

  // Insert default settings if not exists
  const settingsExist = database.prepare('SELECT COUNT(*) as count FROM settings').get() as { count: number };
  if (settingsExist.count === 0) {
    database.prepare(`
      INSERT INTO settings (id, labName, specialistInfo, address, phone, labCodeCounter)
      VALUES (1, 'معمل الرضوان المتطــور للتحاليل الطبية', '', 'سوق البرقيق شمال المستشفى', '0122188540', 1)
    `).run();
  }

  // Load pre-defined templates on first installation
  loadPredefinedTemplatesIfEmpty(database);
}

// ============================================
// First-Run Template Loading
// ============================================

function loadPredefinedTemplatesIfEmpty(database: Database.Database): void {
  // Check if any templates exist
  const templateCount = database.prepare('SELECT COUNT(*) as count FROM templates').get() as { count: number };

  if (templateCount.count === 0) {
    console.log('First installation detected. Loading pre-defined templates...');

    const predefinedTemplates = getPredefinedTemplates();

    if (predefinedTemplates.length === 0) {
      console.warn('No pre-defined templates found to load.');
      return;
    }

    const stmt = database.prepare(`
      INSERT INTO templates (id, name, nameArabic, category, isComplex, fields, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertTemplates = database.transaction((templates: TestTemplate[]) => {
      for (const template of templates) {
        try {
          stmt.run(
            template.id,
            template.name,
            template.nameArabic || null,
            template.category,
            template.isComplex ? 1 : 0,
            JSON.stringify(template.fields),
            template.createdAt,
            template.updatedAt
          );
          console.log(`Loaded template: ${template.name}`);
        } catch (error) {
          console.error(`Failed to load template ${template.name}:`, error);
        }
      }
    });

    insertTemplates(predefinedTemplates);
    console.log(`Successfully loaded ${predefinedTemplates.length} pre-defined templates.`);
  }
}

// ============================================
// Patient Name Migration
// ============================================

function migratePatientNamesIfNeeded(database: Database.Database): void {
  try {
    // Check if migration is needed by counting reports with null patient_name
    const needsMigration = database.prepare(`
      SELECT COUNT(*) as count 
      FROM reports 
      WHERE patient_name IS NULL
    `).get() as { count: number };

    if (needsMigration.count > 0) {
      console.log(`Migrating patient names for ${needsMigration.count} reports...`);

      // Update existing reports to populate patient_name from JSON
      const updateStmt = database.prepare(`
        UPDATE reports 
        SET patient_name = json_extract(patientInfo, '$.name') 
        WHERE patient_name IS NULL
      `);

      const result = updateStmt.run();
      console.log(`Successfully migrated ${result.changes} patient names`);
    }
  } catch (error) {
    console.error('Failed to migrate patient names:', error);
    // Continue execution - this is not a critical failure
  }
}


// ============================================
// Template Operations
// ============================================

export function getTemplates(): TestTemplate[] {
  const database = initializeDatabase();
  const rows = database.prepare('SELECT * FROM templates ORDER BY category, name').all() as Array<{
    id: string;
    name: string;
    nameArabic: string | null;
    category: string;
    isComplex: number;
    fields: string;
    price: number | null;
    createdAt: string;
    updatedAt: string;
  }>;

  return rows.map(row => ({
    id: row.id,
    name: row.name,
    nameArabic: row.nameArabic || undefined,
    category: row.category,
    isComplex: row.isComplex === 1,
    price: row.price ?? undefined,
    fields: JSON.parse(row.fields),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }));
}

export function getTemplateById(id: string): TestTemplate | null {
  const database = initializeDatabase();
  const row = database.prepare('SELECT * FROM templates WHERE id = ?').get(id) as {
    id: string;
    name: string;
    nameArabic: string | null;
    category: string;
    isComplex: number;
    fields: string;
    createdAt: string;
    updatedAt: string;
  } | undefined;

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    nameArabic: row.nameArabic || undefined,
    category: row.category,
    isComplex: row.isComplex === 1,
    fields: JSON.parse(row.fields),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export function saveTemplate(template: TestTemplate): void {
  const database = initializeDatabase();

  // Check for duplicate name (excluding current template if updating)
  const existing = database.prepare('SELECT id FROM templates WHERE name = ? AND id != ?').get(template.name, template.id) as { id: string } | undefined;
  if (existing) {
    throw new Error(`Template with name "${template.name}" already exists`);
  }

  const stmt = database.prepare(`
    INSERT INTO templates (id, name, nameArabic, category, isComplex, fields, price, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      nameArabic = excluded.nameArabic,
      category = excluded.category,
      isComplex = excluded.isComplex,
      fields = excluded.fields,
      price = excluded.price,
      updatedAt = excluded.updatedAt
  `);

  stmt.run(
    template.id,
    template.name,
    template.nameArabic || null,
    template.category,
    template.isComplex ? 1 : 0,
    JSON.stringify(template.fields),
    template.price ?? null,
    template.createdAt,
    template.updatedAt
  );
}

export function deleteTemplate(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM templates WHERE id = ?').run(id);
}

// ============================================
// Force Reload Templates (Development/Reset)
// ============================================

export function forceReloadTemplates(): { success: boolean; count: number; message: string } {
  const database = initializeDatabase();
  
  try {
    const predefinedTemplates = getPredefinedTemplates();
    if (predefinedTemplates.length === 0) {
      return { success: false, count: 0, message: 'No template files found' };
    }

    const predefinedIds = new Set(predefinedTemplates.map(t => t.id));
    const predefinedNames = new Set(predefinedTemplates.map(t => t.name.toLowerCase()));

    // Only delete templates that came from the predefined JSON files (by id or name match)
    // User-created templates (not in predefined list) are preserved
    const allExisting = database.prepare('SELECT id, name FROM templates').all() as Array<{ id: string; name: string }>;
    const toDelete = allExisting.filter(t => predefinedIds.has(t.id) || predefinedNames.has(t.name.toLowerCase()));
    
    const deleteStmt = database.prepare('DELETE FROM templates WHERE id = ?');
    for (const t of toDelete) deleteStmt.run(t.id);

    const stmt = database.prepare(`
      INSERT INTO templates (id, name, nameArabic, category, isComplex, fields, price, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertTemplates = database.transaction((templates: TestTemplate[]) => {
      for (const template of templates) {
        try {
          stmt.run(
            template.id, template.name, template.nameArabic || null,
            template.category, template.isComplex ? 1 : 0,
            JSON.stringify(template.fields), template.price ?? null,
            template.createdAt, template.updatedAt
          );
        } catch (error) {
          console.error(`Failed to reload template ${template.name}:`, error);
        }
      }
    });

    insertTemplates(predefinedTemplates);
    
    return { 
      success: true, 
      count: predefinedTemplates.length, 
      message: `تم إعادة تحميل ${predefinedTemplates.length} قالب مدمج. القوالب المخصصة محفوظة.`
    };
  } catch (error) {
    console.error('Failed to force reload templates:', error);
    return { success: false, count: 0, message: `Error: ${error}` };
  }
}


// ============================================
// Report Operations
// ============================================

export function getReports(filter?: ReportFilter): Report[] {
  const database = initializeDatabase();

  // Check if patient_name column exists for optimized search
  let hasPatientNameColumn = false;
  try {
    database.prepare('SELECT patient_name FROM reports LIMIT 1').get();
    hasPatientNameColumn = true;
  } catch {
    console.warn('patient_name column not found, falling back to JSON search');
    hasPatientNameColumn = false;
  }

  let query = 'SELECT * FROM reports WHERE 1=1';
  const params: (string | number)[] = [];

  if (filter?.patientName) {
    if (hasPatientNameColumn) {
      // Use optimized indexed search
      query += ' AND patient_name LIKE ?';
      params.push(`%${filter.patientName}%`);
    } else {
      // Fallback to JSON search
      query += ' AND patientInfo LIKE ?';
      params.push(`%"name":"%${filter.patientName}%"%`);
    }
  }

  if (filter?.labCode !== undefined) {
    query += ' AND labCode = ?';
    params.push(filter.labCode);
  }

  if (filter?.dateFrom) {
    query += ' AND testDate >= ?';
    params.push(filter.dateFrom);
  }

  if (filter?.dateTo) {
    query += ' AND testDate <= ?';
    params.push(filter.dateTo);
  }

  query += ' ORDER BY labCode DESC';

  try {
    const rows = database.prepare(query).all(...params) as Array<{
      id: string;
      labCode: number;
      patientInfo: string;
      testDate: string;
      printDate: string | null;
      createdAt: string;
      updatedAt: string;
      tests: string;
    }>;

    return rows.map(row => ({
      id: row.id,
      labCode: row.labCode,
      patientInfo: JSON.parse(row.patientInfo),
      testDate: row.testDate,
      printDate: row.printDate || undefined,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      tests: JSON.parse(row.tests)
    }));
  } catch (error) {
    console.error('Error in getReports:', error);
    throw error;
  }
}

export function getReportById(id: string): Report | null {
  const database = initializeDatabase();
  const row = database.prepare('SELECT * FROM reports WHERE id = ?').get(id) as {
    id: string;
    labCode: number;
    patientInfo: string;
    testDate: string;
    printDate: string | null;
    createdAt: string;
    updatedAt: string;
    tests: string;
  } | undefined;

  if (!row) return null;

  return {
    id: row.id,
    labCode: row.labCode,
    patientInfo: JSON.parse(row.patientInfo),
    testDate: row.testDate,
    printDate: row.printDate || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    tests: JSON.parse(row.tests)
  };
}

export function saveReport(report: Report): string {
  const database = initializeDatabase();

  const stmt = database.prepare(`
    INSERT INTO reports (id, labCode, patientInfo, patient_name, testDate, printDate, createdAt, updatedAt, tests)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    report.id,
    report.labCode,
    JSON.stringify(report.patientInfo),
    report.patientInfo.name || null, // Extract patient name for indexing
    report.testDate,
    report.printDate || null,
    report.createdAt,
    report.updatedAt,
    JSON.stringify(report.tests)
  );

  return report.id;
}

export function updateReport(report: Report): void {
  const database = initializeDatabase();

  const stmt = database.prepare(`
    UPDATE reports SET
      patientInfo = ?,
      patient_name = ?,
      testDate = ?,
      printDate = ?,
      updatedAt = ?,
      tests = ?
    WHERE id = ?
  `);

  stmt.run(
    JSON.stringify(report.patientInfo),
    report.patientInfo.name || null, // Update patient name for indexing
    report.testDate,
    report.printDate || null,
    report.updatedAt,
    JSON.stringify(report.tests),
    report.id
  );
}

export function deleteReport(id: string): void {
  const database = initializeDatabase();
  database.prepare('DELETE FROM reports WHERE id = ?').run(id);
}

// ============================================
// Performance Configuration
// ============================================

export interface PerformanceConfig {
  pageSize: number;
  debounceMs: number;
  queryTimeoutMs: number;
  enablePerformanceLogging: boolean;
}

const DEFAULT_PERFORMANCE_CONFIG: PerformanceConfig = {
  pageSize: 50,
  debounceMs: 300,
  queryTimeoutMs: 5000,
  enablePerformanceLogging: true
};

let performanceConfig: PerformanceConfig = { ...DEFAULT_PERFORMANCE_CONFIG };

export function getPerformanceConfig(): PerformanceConfig {
  return { ...performanceConfig };
}

export function updatePerformanceConfig(config: Partial<PerformanceConfig>): void {
  performanceConfig = { ...performanceConfig, ...config };
  console.log('Performance configuration updated:', performanceConfig);
}

export function resetPerformanceConfig(): void {
  performanceConfig = { ...DEFAULT_PERFORMANCE_CONFIG };
  console.log('Performance configuration reset to defaults');
}

// ============================================
// Query Timeout and Cancellation Support
// ============================================

export function executeWithTimeout<T>(
  operation: () => T,
  timeoutMs: number = performanceConfig.queryTimeoutMs,
  operationName: string = 'database operation'
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`${operationName} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    try {
      const result = operation();
      clearTimeout(timeoutId);
      resolve(result);
    } catch (error) {
      clearTimeout(timeoutId);
      reject(error);
    }
  });
}

// ============================================
// Performance Benchmarks
// ============================================

export interface BenchmarkResult {
  operationName: string;
  recordCount: number;
  executionTimeMs: number;
  memoryUsageMB: number;
  throughputRecordsPerSecond: number;
  success: boolean;
  error?: string;
}

export function runPerformanceBenchmarks(): Promise<BenchmarkResult[]> {
  const database = initializeDatabase();
  const results: BenchmarkResult[] = [];

  return new Promise((resolve) => {
    console.log('Starting performance benchmarks...');

    // Benchmark 1: Paginated query with small dataset
    try {
      const startTime = Date.now();
      const startMemory = process.memoryUsage().heapUsed / 1024 / 1024;
      
      const query: PaginatedReportQuery = {
        limit: 50,
        offset: 0,
        sortBy: 'createdAt',
        sortOrder: 'DESC'
      };
      
      const result = getReportsPaginated(query);
      
      const executionTime = Date.now() - startTime;
      const endMemory = process.memoryUsage().heapUsed / 1024 / 1024;
      const throughput = result.reports.length / (executionTime / 1000);

      results.push({
        operationName: 'Paginated Query (50 records)',
        recordCount: result.reports.length,
        executionTimeMs: executionTime,
        memoryUsageMB: endMemory - startMemory,
        throughputRecordsPerSecond: throughput,
        success: true
      });
    } catch (error) {
      results.push({
        operationName: 'Paginated Query (50 records)',
        recordCount: 0,
        executionTimeMs: 0,
        memoryUsageMB: 0,
        throughputRecordsPerSecond: 0,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Benchmark 2: Patient name search
    try {
      const startTime = Date.now();
      const startMemory = process.memoryUsage().heapUsed / 1024 / 1024;
      
      const result = searchReportsByPatientName('test', 50, 0);
      
      const executionTime = Date.now() - startTime;
      const endMemory = process.memoryUsage().heapUsed / 1024 / 1024;
      const throughput = result.reports.length / (executionTime / 1000);

      results.push({
        operationName: 'Patient Name Search',
        recordCount: result.reports.length,
        executionTimeMs: executionTime,
        memoryUsageMB: endMemory - startMemory,
        throughputRecordsPerSecond: throughput,
        success: true
      });
    } catch (error) {
      results.push({
        operationName: 'Patient Name Search',
        recordCount: 0,
        executionTimeMs: 0,
        memoryUsageMB: 0,
        throughputRecordsPerSecond: 0,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Benchmark 3: Performance metrics collection
    try {
      const startTime = Date.now();
      const startMemory = process.memoryUsage().heapUsed / 1024 / 1024;
      
      const metrics = getPerformanceMetrics();
      
      const executionTime = Date.now() - startTime;
      const endMemory = process.memoryUsage().heapUsed / 1024 / 1024;

      results.push({
        operationName: 'Performance Metrics Collection',
        recordCount: metrics.totalReportCount,
        executionTimeMs: executionTime,
        memoryUsageMB: endMemory - startMemory,
        throughputRecordsPerSecond: metrics.totalReportCount / (executionTime / 1000),
        success: true
      });
    } catch (error) {
      results.push({
        operationName: 'Performance Metrics Collection',
        recordCount: 0,
        executionTimeMs: 0,
        memoryUsageMB: 0,
        throughputRecordsPerSecond: 0,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    console.log('Performance benchmarks completed:', results);
    resolve(results);
  });
}

// ============================================
// Enhanced Report Operations (Performance Optimized)
// ============================================

export function getReportsPaginated(query: PaginatedReportQuery): PaginatedReportResult {
  const database = initializeDatabase();
  const startTime = Date.now();

  try {
    // Build WHERE clause based on filters with database-level operations
    let whereClause = 'WHERE 1=1';
    const params: (string | number)[] = [];

    if (query.filters?.patientName) {
      // Use indexed patient_name column for fast search with partial matching
      whereClause += ' AND patient_name LIKE ? COLLATE NOCASE';
      params.push(`%${query.filters.patientName}%`);
    }

    if (query.filters?.labCode !== undefined) {
      whereClause += ' AND labCode = ?';
      params.push(query.filters.labCode);
    }

    if (query.filters?.dateFrom) {
      whereClause += ' AND testDate >= ?';
      params.push(query.filters.dateFrom);
    }

    if (query.filters?.dateTo) {
      whereClause += ' AND testDate <= ?';
      params.push(query.filters.dateTo);
    }

    // Build ORDER BY clause with proper indexing support
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'DESC';
    const orderClause = `ORDER BY ${sortBy} ${sortOrder}`;

    // Get total count for pagination info
    const countQuery = `SELECT COUNT(*) as total FROM reports ${whereClause}`;
    const countResult = database.prepare(countQuery).get(...params) as { total: number };
    const totalCount = countResult.total;

    // Get paginated results with optimized columns (avoid loading full JSON)
    const dataQuery = `
      SELECT 
        id, 
        labCode, 
        patient_name, 
        testDate, 
        printDate, 
        createdAt,
        json_array_length(tests) as testCount
      FROM reports 
      ${whereClause} 
      ${orderClause} 
      LIMIT ? OFFSET ?
    `;

    const dataParams = [...params, query.limit, query.offset];
    const rows = database.prepare(dataQuery).all(...dataParams) as Array<{
      id: string;
      labCode: number;
      patient_name: string | null;
      testDate: string;
      printDate: string | null;
      createdAt: string;
      testCount: number;
    }>;

    const reports: ReportSummary[] = rows.map(row => ({
      id: row.id,
      labCode: row.labCode,
      patient_name: row.patient_name || '',
      testDate: row.testDate,
      printDate: row.printDate || undefined,
      createdAt: row.createdAt,
      testCount: row.testCount
    }));

    const currentPage = Math.floor(query.offset / query.limit) + 1;
    const totalPages = Math.ceil(totalCount / query.limit);
    const hasMore = query.offset + query.limit < totalCount;

    const executionTime = Date.now() - startTime;
    console.log(`Paginated query executed in ${executionTime}ms, returned ${reports.length} of ${totalCount} reports`);

    return {
      reports,
      totalCount,
      hasMore,
      currentPage,
      totalPages
    };
  } catch (error) {
    console.error('Error in getReportsPaginated:', error);
    throw error;
  }
}

export function getReportSummaryById(id: string): ReportSummary | null {
  const database = initializeDatabase();

  try {
    // Use prepared statement for optimized column selection (avoid loading full JSON)
    const query = `
      SELECT 
        id, 
        labCode, 
        patient_name, 
        testDate, 
        printDate, 
        createdAt,
        json_array_length(tests) as testCount
      FROM reports 
      WHERE id = ?
    `;
    
    const stmt = getPreparedStatement(database, 'getReportSummaryById', query);
    const row = stmt.get(id) as {
      id: string;
      labCode: number;
      patient_name: string | null;
      testDate: string;
      printDate: string | null;
      createdAt: string;
      testCount: number;
    } | undefined;

    if (!row) return null;

    return {
      id: row.id,
      labCode: row.labCode,
      patient_name: row.patient_name || '',
      testDate: row.testDate,
      printDate: row.printDate || undefined,
      createdAt: row.createdAt,
      testCount: row.testCount
    };
  } catch (error) {
    console.error('Error in getReportSummaryById:', error);
    return null;
  }
}

export function getFullReportById(id: string): Report | null {
  // This is the same as the existing getReportById function
  // but with a more explicit name for clarity
  return getReportById(id);
}

export function searchReportsByPatientName(
  name: string, 
  limit: number, 
  offset: number
): PaginatedReportResult {
  const database = initializeDatabase();
  const startTime = Date.now();

  try {
    // Use indexed patient_name column for fast search with case-insensitive partial matching
    const searchPattern = `%${name}%`;

    // Get total count with optimized COUNT query using prepared statement
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM reports 
      WHERE patient_name LIKE ? COLLATE NOCASE
    `;
    const countStmt = getPreparedStatement(database, 'searchCountByPatientName', countQuery);
    const countResult = countStmt.get(searchPattern) as { total: number };
    const totalCount = countResult.total;

    // Get paginated results with optimized column selection using prepared statement
    const dataQuery = `
      SELECT 
        id, 
        labCode, 
        patient_name, 
        testDate, 
        printDate, 
        createdAt,
        json_array_length(tests) as testCount
      FROM reports 
      WHERE patient_name LIKE ? COLLATE NOCASE
      ORDER BY createdAt DESC 
      LIMIT ? OFFSET ?
    `;

    const dataStmt = getPreparedStatement(database, 'searchDataByPatientName', dataQuery);
    const rows = dataStmt.all(searchPattern, limit, offset) as Array<{
      id: string;
      labCode: number;
      patient_name: string | null;
      testDate: string;
      printDate: string | null;
      createdAt: string;
      testCount: number;
    }>;

    const reports: ReportSummary[] = rows.map(row => ({
      id: row.id,
      labCode: row.labCode,
      patient_name: row.patient_name || '',
      testDate: row.testDate,
      printDate: row.printDate || undefined,
      createdAt: row.createdAt,
      testCount: row.testCount
    }));

    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(totalCount / limit);
    const hasMore = offset + limit < totalCount;

    const executionTime = Date.now() - startTime;
    console.log(`Patient name search executed in ${executionTime}ms, found ${totalCount} matches`);

    return {
      reports,
      totalCount,
      hasMore,
      currentPage,
      totalPages
    };
  } catch (error) {
    console.error('Error in searchReportsByPatientName:', error);
    throw error;
  }
}

export function getPerformanceMetrics(): PerformanceMetrics {
  const database = initializeDatabase();
  const startTime = Date.now();

  try {
    // Get total report count
    const totalCountResult = database.prepare('SELECT COUNT(*) as count FROM reports').get() as { count: number };
    const totalReportCount = totalCountResult.count;

    // Get indexed report count (reports with patient_name populated)
    const indexedCountResult = database.prepare('SELECT COUNT(*) as count FROM reports WHERE patient_name IS NOT NULL').get() as { count: number };
    const indexedReportCount = indexedCountResult.count;

    // Calculate index efficiency
    const indexEfficiency = totalReportCount > 0 ? (indexedReportCount / totalReportCount) * 100 : 100;

    // Get memory usage (approximate)
    const memoryUsage = process.memoryUsage().heapUsed / 1024 / 1024; // MB

    // Get database file size
    const dbPath = getDatabasePath();
    let dbSizeBytes = 0;
    try {
      const fs = require('fs');
      const stats = fs.statSync(dbPath);
      dbSizeBytes = stats.size;
    } catch (error) {
      console.warn('Could not get database file size:', error);
    }

    const queryExecutionTime = Date.now() - startTime;

    const metrics: PerformanceMetrics = {
      queryExecutionTime,
      memoryUsage,
      indexEfficiency,
      cacheHitRate: Object.keys(preparedStatements).length, // Number of cached prepared statements
      totalReportCount,
      indexedReportCount
    };

    if (performanceConfig.enablePerformanceLogging) {
      console.log('Performance metrics:', {
        ...metrics,
        dbSizeMB: (dbSizeBytes / 1024 / 1024).toFixed(2),
        preparedStatementsCount: Object.keys(preparedStatements).length
      });
    }

    return metrics;
  } catch (error) {
    console.error('Error getting performance metrics:', error);
    return {
      queryExecutionTime: -1,
      memoryUsage: -1,
      indexEfficiency: -1,
      cacheHitRate: -1,
      totalReportCount: -1,
      indexedReportCount: -1
    };
  }
}

export function rebuildPatientNameIndex(): MigrationResult {
  const database = initializeDatabase();
  const startTime = Date.now();

  try {
    console.log('Starting patient name index rebuild...');

    // Get all reports that need migration
    const reportsToMigrate = database.prepare(`
      SELECT COUNT(*) as count 
      FROM reports 
      WHERE patient_name IS NULL OR patient_name = ''
    `).get() as { count: number };

    if (reportsToMigrate.count === 0) {
      return {
        success: true,
        migratedCount: 0,
        errorCount: 0,
        errors: [],
        executionTime: Date.now() - startTime
      };
    }

    // Update all reports to populate patient_name
    const updateStmt = database.prepare(`
      UPDATE reports 
      SET patient_name = json_extract(patientInfo, '$.name') 
      WHERE patient_name IS NULL OR patient_name = ''
    `);

    const result = updateStmt.run();
    const executionTime = Date.now() - startTime;

    console.log(`Index rebuild completed: ${result.changes} records updated in ${executionTime}ms`);

    return {
      success: true,
      migratedCount: result.changes,
      errorCount: 0,
      errors: [],
      executionTime
    };
  } catch (error) {
    const executionTime = Date.now() - startTime;
    console.error('Error rebuilding patient name index:', error);
    
    return {
      success: false,
      migratedCount: 0,
      errorCount: 1,
      errors: [error instanceof Error ? error.message : String(error)],
      executionTime
    };
  }
}


// ============================================
// Settings Operations
// ============================================

export function getSettings(): Settings {
  const database = initializeDatabase();
  const row = database.prepare('SELECT * FROM settings WHERE id = 1').get() as {
    labName: string;
    labNameEnglish: string | null;
    specialistInfo: string;
    address: string;
    phone: string;
    email: string | null;
    logoPath: string | null;
    labCodeCounter: number;
    githubRepoUrl: string | null;
    lastBackupDate: string | null;
    categoryOrder: string | null;
    pdfSavePath: string | null;
    autoBackupInterval: number | null;
    autoBackupKeepCount: number | null;
    uiTheme: string | null;
  };

  return {
    labName: row.labName,
    labNameEnglish: row.labNameEnglish || undefined,
    specialistInfo: row.specialistInfo,
    address: row.address,
    phone: row.phone,
    email: row.email || undefined,
    logoPath: row.logoPath || undefined,
    labCodeCounter: row.labCodeCounter,
    githubRepoUrl: row.githubRepoUrl || undefined,
    lastBackupDate: row.lastBackupDate || undefined,
    categoryOrder: row.categoryOrder ? JSON.parse(row.categoryOrder) : undefined,
    pdfSavePath: row.pdfSavePath || undefined,
    autoBackupInterval: row.autoBackupInterval ?? 0,
    autoBackupKeepCount: row.autoBackupKeepCount ?? 7,
    reportTheme: (row as any).reportTheme || 'classic',
    uiTheme: (row as any).uiTheme || 'light',
  };
}

export function updateSettings(settings: Partial<Settings>): void {
  const database = initializeDatabase();

  const updates: string[] = [];
  const params: (string | number | null)[] = [];

  if (settings.labName !== undefined) {
    updates.push('labName = ?');
    params.push(settings.labName);
  }
  if (settings.labNameEnglish !== undefined) {
    updates.push('labNameEnglish = ?');
    params.push(settings.labNameEnglish || null);
  }
  if (settings.specialistInfo !== undefined) {
    updates.push('specialistInfo = ?');
    params.push(settings.specialistInfo);
  }
  if (settings.address !== undefined) {
    updates.push('address = ?');
    params.push(settings.address);
  }
  if (settings.phone !== undefined) {
    updates.push('phone = ?');
    params.push(settings.phone);
  }
  if (settings.email !== undefined) {
    updates.push('email = ?');
    params.push(settings.email || null);
  }
  if (settings.logoPath !== undefined) {
    updates.push('logoPath = ?');
    params.push(settings.logoPath || null);
  }
  if (settings.labCodeCounter !== undefined) {
    updates.push('labCodeCounter = ?');
    params.push(settings.labCodeCounter);
  }
  if (settings.githubRepoUrl !== undefined) {
    updates.push('githubRepoUrl = ?');
    params.push(settings.githubRepoUrl || null);
  }
  if (settings.lastBackupDate !== undefined) {
    updates.push('lastBackupDate = ?');
    params.push(settings.lastBackupDate || null);
  }
  if (settings.categoryOrder !== undefined) {
    updates.push('categoryOrder = ?');
    params.push(settings.categoryOrder ? JSON.stringify(settings.categoryOrder) : null);
  }
  if (settings.pdfSavePath !== undefined) {
    updates.push('pdfSavePath = ?');
    params.push(settings.pdfSavePath || null);
  }
  if (settings.autoBackupInterval !== undefined) {
    updates.push('autoBackupInterval = ?');
    params.push(settings.autoBackupInterval);
  }
  if (settings.autoBackupKeepCount !== undefined) {
    updates.push('autoBackupKeepCount = ?');
    params.push(settings.autoBackupKeepCount);
  }
  if (settings.reportTheme !== undefined) {
    updates.push('reportTheme = ?');
    params.push(settings.reportTheme);
  }
  if (settings.uiTheme !== undefined) {
    updates.push('uiTheme = ?');
    params.push(settings.uiTheme);
  }

  if (updates.length > 0) {
    const query = `UPDATE settings SET ${updates.join(', ')} WHERE id = 1`;
    database.prepare(query).run(...params);
  }
}

// ============================================
// Lab Code Operations
// ============================================

export function getNextLabCode(): number {
  const database = initializeDatabase();
  // Get the counter from settings
  const row = database.prepare('SELECT labCodeCounter FROM settings WHERE id = 1').get() as { labCodeCounter: number };
  let candidate = row.labCodeCounter;
  
  // Ensure the candidate is not already used (handles desync between counter and actual data)
  while (true) {
    const taken = database.prepare('SELECT COUNT(*) as count FROM reports WHERE labCode = ?').get(candidate) as { count: number };
    if (taken.count === 0) break;
    candidate++;
  }
  
  // If counter was behind, sync it forward
  if (candidate > row.labCodeCounter) {
    database.prepare('UPDATE settings SET labCodeCounter = ? WHERE id = 1').run(candidate);
  }
  
  return candidate;
}

export function incrementLabCode(): number {
  const database = initializeDatabase();

  const result = database.transaction(() => {
    const current = database.prepare('SELECT labCodeCounter FROM settings WHERE id = 1').get() as { labCodeCounter: number };
    const newValue = current.labCodeCounter + 1;
    database.prepare('UPDATE settings SET labCodeCounter = ? WHERE id = 1').run(newValue);
    return newValue;
  })();

  return result;
}

/**
 * Check if a lab code is already used by another report
 * @param labCode - The lab code to check
 * @param excludeReportId - Optional report ID to exclude (for editing existing reports)
 * @returns true if the lab code is already taken, false otherwise
 */
export function isLabCodeTaken(labCode: number, excludeReportId?: string): boolean {
  const database = initializeDatabase();
  
  let query = 'SELECT COUNT(*) as count FROM reports WHERE labCode = ?';
  const params: (number | string)[] = [labCode];
  
  if (excludeReportId) {
    query += ' AND id != ?';
    params.push(excludeReportId);
  }
  
  const result = database.prepare(query).get(...params) as { count: number };
  return result.count > 0;
}

// ============================================
// Database Cleanup
// ============================================

export function closeDatabase(): void {
  if (db) {
    // Clear prepared statements cache before closing
    clearPreparedStatements();
    db.close();
    db = null;
  }
}

// ============================================
// Export for backup/restore
// ============================================

export function getAllData(): { templates: TestTemplate[]; reports: Report[]; settings: Settings } {
  return {
    templates: getTemplates(),
    reports: getReports(),
    settings: getSettings()
  };
}

export function restoreAllData(data: { templates: TestTemplate[]; reports: Report[]; settings: Settings }): void {
  const database = initializeDatabase();

  database.transaction(() => {
    // Clear existing data
    database.prepare('DELETE FROM templates').run();
    database.prepare('DELETE FROM reports').run();

    // Restore templates
    for (const template of data.templates) {
      saveTemplate(template);
    }

    // Restore reports
    for (const report of data.reports) {
      saveReport(report);
    }

    // Restore settings
    updateSettings(data.settings);
  })();
}
