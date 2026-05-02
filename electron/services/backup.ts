/**
 * Backup Service
 * 
 * Handles backup and restore operations for the Laboratory Reporting System.
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6
 */

import crypto from 'crypto';
import type { TestTemplate, Report, Settings, BackupFile, BackupValidationResult } from '../../src/types';
import { getAllData, restoreAllData, updateSettings, forceReloadTemplates } from './database';
import { getAllFinanceData, restoreFinanceData, resetFinanceData } from './finance-database';
import { app } from 'electron';

// App version from package.json
const APP_VERSION = '1.0.0';
const BACKUP_FORMAT_VERSION = '1.0';

/**
 * Calculate SHA-256 checksum of data
 */
function calculateChecksum(data: object): string {
  const jsonString = JSON.stringify(data, null, 0);
  return crypto.createHash('sha256').update(jsonString, 'utf8').digest('hex');
}

/**
 * Create a backup of all system data
 * Requirements: 10.1, 10.5
 */
export function createBackup(): BackupFile {
  const { templates, reports, settings } = getAllData();
  const finance = getAllFinanceData();
  
  const data = {
    settings,
    templates,
    reports,
    finance
  };
  
  const checksum = calculateChecksum(data);
  
  const backup: BackupFile = {
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    data,
    checksum
  };
  
  return backup;
}

/**
 * Serialize backup to JSON string (pretty-printed)
 * Requirements: 10.5, 10.6
 */
export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

/**
 * Parse backup from JSON string
 */
export function parseBackup(jsonString: string): BackupFile {
  return JSON.parse(jsonString) as BackupFile;
}

/**
 * Validate backup file format and checksum
 * Requirements: 10.3, 10.4
 */
export function validateBackup(backup: BackupFile): BackupValidationResult {
  const errors: string[] = [];
  
  // Check format version
  if (!backup.formatVersion) {
    errors.push('Missing format version');
  } else if (backup.formatVersion !== BACKUP_FORMAT_VERSION) {
    errors.push(`Unsupported backup format version: ${backup.formatVersion}`);
  }
  
  // Check required fields
  if (!backup.createdAt) {
    errors.push('Missing creation timestamp');
  }
  
  if (!backup.appVersion) {
    errors.push('Missing app version');
  }
  
  if (!backup.data) {
    errors.push('Missing backup data');
  } else {
    // Validate data structure
    if (!backup.data.settings) {
      errors.push('Missing settings in backup data');
    }
    if (!Array.isArray(backup.data.templates)) {
      errors.push('Missing or invalid templates in backup data');
    }
    if (!Array.isArray(backup.data.reports)) {
      errors.push('Missing or invalid reports in backup data');
    }
  }
  
  // Validate checksum
  if (!backup.checksum) {
    errors.push('Missing checksum');
  } else if (backup.data) {
    const calculatedChecksum = calculateChecksum(backup.data);
    if (calculatedChecksum !== backup.checksum) {
      errors.push('Checksum mismatch - backup file may be corrupted');
    }
  }
  
  if (errors.length > 0) {
    return {
      isValid: false,
      errors
    };
  }
  
  return {
    isValid: true,
    errors: [],
    backup: {
      version: backup.appVersion,
      timestamp: backup.createdAt,
      templates: backup.data.templates,
      reports: backup.data.reports,
      settings: backup.data.settings,
      labCodeCounter: backup.data.settings.labCodeCounter,
      finance: backup.data.finance
    }
  };
}

/**
 * Restore system data from a validated backup
 * Requirements: 10.2
 */
export function restoreFromBackup(backup: BackupFile): void {
  const validationResult = validateBackup(backup);
  
  if (!validationResult.isValid) {
    throw new Error(`Invalid backup: ${validationResult.errors.join(', ')}`);
  }
  
  // Restore all data
  restoreAllData({
    templates: backup.data.templates,
    reports: backup.data.reports,
    settings: backup.data.settings
  });

  // Restore finance data
  if (backup.data.finance) {
    restoreFinanceData(backup.data.finance);
  }
  
  // Update last backup date to now (since we just restored)
  updateSettings({ lastBackupDate: new Date().toISOString() });
}

/**
 * Update the last backup date in settings
 */
export function updateLastBackupDate(): void {
  updateSettings({ lastBackupDate: new Date().toISOString() });
}

/**
 * Get the user data path for backup files
 */
export function getBackupDirectory(): string {
  return app.getPath('userData');
}

/**
 * Factory reset - delete all user data and restore to initial state.
 * Templates (قوالب التحاليل) and their default prices are ALWAYS restored —
 * they are system data, not user data.
 */
export function factoryReset(): void {
  // Default settings
  const defaultSettings: Settings = {
    labName: 'معمل الرضوان المتطــور للتحاليل الطبية',
    labNameEnglish: 'Al-Radwan Advanced Laboratory',
    specialistInfo: 'Medical Laboratory',
    address: 'سوق البرقيق شمال المستشفى',
    phone: '0122188540',
    email: '',
    labCodeCounter: 1,
  };
  
  // Clear reports and settings — pass empty templates so restoreAllData
  // clears the table, then we immediately reload the predefined ones below.
  restoreAllData({
    templates: [],
    reports: [],
    settings: defaultSettings
  });

  // Always restore predefined templates after reset (they are system data)
  forceReloadTemplates();

  // Reset finance data (resets transactions/expenses but reloads default test prices)
  resetFinanceData();
}
