import { ipcMain } from 'electron';
import * as db from '../services/database';
import { restartAutoBackup } from '../services/auto-backup';
import type { 
  TestTemplate, 
  Report, 
  Settings, 
  ReportFilter, 
  PaginatedReportQuery, 
  PaginatedReportResult, 
  ReportSummary, 
  PerformanceMetrics, 
  MigrationResult 
} from '../../src/types';

// ============================================
// Register Database IPC Handlers
// ============================================

export function registerDatabaseHandlers(): void {
  // ============================================
  // Template Handlers
  // ============================================

  ipcMain.handle('db:getTemplates', (): TestTemplate[] => {
    return db.getTemplates();
  });

  ipcMain.handle('db:getTemplateById', (_event, id: string): TestTemplate | null => {
    return db.getTemplateById(id);
  });

  ipcMain.handle('db:saveTemplate', (_event, template: TestTemplate): void => {
    db.saveTemplate(template);
    // Sync price to test_prices table if provided
    if (template.price != null && template.price > 0) {
      try {
        const { syncTemplatePrices } = require('./services/finance-database');
        syncTemplatePrices([template.name]);
        // Update the price directly
        const { initializeDatabase } = require('./services/database');
        const database = initializeDatabase();
        const existing = database.prepare('SELECT id FROM test_prices WHERE LOWER(testName) = LOWER(?)').get(template.name) as { id: string } | undefined;
        if (existing) {
          database.prepare('UPDATE test_prices SET price = ?, updatedAt = ? WHERE id = ?')
            .run(template.price, new Date().toISOString(), existing.id);
        }
      } catch { /* finance module may not be initialized yet */ }
    }
  });

  ipcMain.handle('db:deleteTemplate', (_event, id: string): void => {
    db.deleteTemplate(id);
  });

  ipcMain.handle('db:forceReloadTemplates', (): { success: boolean; count: number; message: string } => {
    return db.forceReloadTemplates();
  });

  // ============================================
  // Report Handlers
  // ============================================

  ipcMain.handle('db:getReports', (_event, filter?: ReportFilter): Report[] => {
    return db.getReports(filter);
  });

  ipcMain.handle('db:getReportById', (_event, id: string): Report | null => {
    return db.getReportById(id);
  });

  ipcMain.handle('db:saveReport', (_event, report: Report): string => {
    return db.saveReport(report);
  });

  ipcMain.handle('db:updateReport', (_event, report: Report): void => {
    db.updateReport(report);
  });

  ipcMain.handle('db:deleteReport', (_event, id: string): void => {
    db.deleteReport(id);
  });

  // ============================================
  // Enhanced Report Handlers (Performance Optimized)
  // ============================================

  ipcMain.handle('db:getReportsPaginated', (_event, query: PaginatedReportQuery): PaginatedReportResult => {
    // Validate pagination parameters
    if (!query || typeof query !== 'object') {
      throw new Error('Invalid query object');
    }
    
    const limit = Math.max(1, Math.min(query.limit || 50, 1000)); // Limit between 1-1000
    const offset = Math.max(0, query.offset || 0); // Non-negative offset
    
    // Validate sort parameters
    const validSortFields = ['labCode', 'testDate', 'createdAt'];
    const sortBy = validSortFields.includes(query.sortBy || '') ? query.sortBy : 'createdAt';
    const sortOrder = (query.sortOrder === 'ASC' || query.sortOrder === 'DESC') ? query.sortOrder : 'DESC';
    
    // Sanitize filter inputs
    const sanitizedQuery: PaginatedReportQuery = {
      limit,
      offset,
      sortBy,
      sortOrder,
      filters: query.filters ? {
        patientName: query.filters.patientName ? String(query.filters.patientName).trim() : undefined,
        labCode: typeof query.filters.labCode === 'number' ? query.filters.labCode : undefined,
        dateFrom: query.filters.dateFrom ? String(query.filters.dateFrom) : undefined,
        dateTo: query.filters.dateTo ? String(query.filters.dateTo) : undefined,
      } : undefined
    };
    
    return db.getReportsPaginated(sanitizedQuery);
  });

  ipcMain.handle('db:getReportSummaryById', (_event, id: string): ReportSummary | null => {
    if (!id || typeof id !== 'string' || id.trim().length === 0) {
      throw new Error('Invalid report ID');
    }
    return db.getReportSummaryById(id.trim());
  });

  ipcMain.handle('db:getFullReportById', (_event, id: string): Report | null => {
    if (!id || typeof id !== 'string' || id.trim().length === 0) {
      throw new Error('Invalid report ID');
    }
    return db.getFullReportById(id.trim());
  });

  ipcMain.handle('db:searchReportsByPatientName', (_event, name: string, limit: number, offset: number): PaginatedReportResult => {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new Error('Invalid patient name for search');
    }
    
    const sanitizedName = name.trim();
    const sanitizedLimit = Math.max(1, Math.min(limit || 50, 1000));
    const sanitizedOffset = Math.max(0, offset || 0);
    
    return db.searchReportsByPatientName(sanitizedName, sanitizedLimit, sanitizedOffset);
  });

  ipcMain.handle('db:getPerformanceMetrics', (): PerformanceMetrics => {
    return db.getPerformanceMetrics();
  });

  ipcMain.handle('db:rebuildPatientNameIndex', (): MigrationResult => {
    return db.rebuildPatientNameIndex();
  });

  ipcMain.handle('db:performStartupMigration', (): MigrationResult => {
    return db.performStartupMigration();
  });

  // ============================================
  // Performance Configuration Handlers
  // ============================================

  ipcMain.handle('db:getPerformanceConfig', () => {
    return db.getPerformanceConfig();
  });

  ipcMain.handle('db:updatePerformanceConfig', (_event, config: Partial<any>) => {
    db.updatePerformanceConfig(config);
  });

  ipcMain.handle('db:resetPerformanceConfig', () => {
    db.resetPerformanceConfig();
  });

  ipcMain.handle('db:runPerformanceBenchmarks', () => {
    return db.runPerformanceBenchmarks();
  });

  // ============================================
  // Settings Handlers
  // ============================================

  ipcMain.handle('db:getSettings', (): Settings => {
    return db.getSettings();
  });

  ipcMain.handle('db:updateSettings', (_event, settings: Partial<Settings>): void => {
    db.updateSettings(settings);
    // Restart auto backup timer if interval changed
    if (settings.autoBackupInterval !== undefined || settings.autoBackupKeepCount !== undefined) {
      restartAutoBackup();
    }
  });

  // ============================================
  // Lab Code Handlers
  // ============================================

  ipcMain.handle('db:getNextLabCode', (): number => {
    return db.getNextLabCode();
  });

  ipcMain.handle('db:incrementLabCode', (): number => {
    return db.incrementLabCode();
  });

  ipcMain.handle('db:isLabCodeTaken', (_event, labCode: number, excludeReportId?: string): boolean => {
    return db.isLabCodeTaken(labCode, excludeReportId);
  });

  // ============================================
  // Backup/Restore Handlers
  // ============================================

  ipcMain.handle('db:getAllData', () => {
    return db.getAllData();
  });

  ipcMain.handle('db:restoreAllData', (_event, data: { templates: TestTemplate[]; reports: Report[]; settings: Settings }) => {
    db.restoreAllData(data);
  });
}
