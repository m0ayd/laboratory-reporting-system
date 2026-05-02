/**
 * Backup IPC Handlers
 * 
 * Handles backup and restore operations via IPC
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
 */

import { ipcMain, dialog, app } from 'electron';
import fs from 'fs';
import path from 'path';
import {
  createBackup,
  serializeBackup,
  parseBackup,
  validateBackup,
  restoreFromBackup,
  updateLastBackupDate,
  getBackupDirectory,
  factoryReset
} from '../services/backup';
import { getSecondsUntilNextBackup } from '../services/auto-backup';
import type { BackupFile, BackupValidationResult } from '../../src/types';

// Store for backup path (persisted in user data)
const BACKUP_PATH_FILE = 'backup-path.json';

function getBackupPathFilePath(): string {
  return path.join(app.getPath('userData'), BACKUP_PATH_FILE);
}

function getSavedBackupPath(): string | null {
  try {
    const filePath = getBackupPathFilePath();
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return data.backupPath || null;
    }
  } catch (error) {
    console.error('Failed to read backup path:', error);
  }
  return null;
}

function saveBackupPath(backupPath: string): void {
  try {
    const filePath = getBackupPathFilePath();
    fs.writeFileSync(filePath, JSON.stringify({ backupPath }), 'utf8');
  } catch (error) {
    console.error('Failed to save backup path:', error);
  }
}

function clearSavedBackupPath(): void {
  try {
    const filePath = getBackupPathFilePath();
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error('Failed to clear backup path:', error);
  }
}

/**
 * Register backup-related IPC handlers
 */
export function registerBackupHandlers(): void {
  /**
   * Create and export backup to file
   * Requirements: 10.1, 10.5
   */
  ipcMain.handle('backup:export', async (): Promise<{ success: boolean; filePath?: string; error?: string }> => {
    try {
      // Show save dialog
      const defaultFileName = `laboratory-backup-${new Date().toISOString().split('T')[0]}.json`;
      const result = await dialog.showSaveDialog({
        title: 'حفظ النسخة الاحتياطية',
        defaultPath: path.join(getBackupDirectory(), defaultFileName),
        filters: [
          { name: 'JSON Files', extensions: ['json'] }
        ]
      });

      if (result.canceled || !result.filePath) {
        return { success: false, error: 'Operation cancelled' };
      }

      // Create backup
      const backup = createBackup();
      const jsonContent = serializeBackup(backup);

      // Write to file
      fs.writeFileSync(result.filePath, jsonContent, 'utf8');

      // Update last backup date
      updateLastBackupDate();

      return { success: true, filePath: result.filePath };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  });

  /**
   * Export backup to a specific path (auto-backup)
   */
  ipcMain.handle('backup:exportToPath', async (_event, targetPath: string): Promise<{ success: boolean; filePath?: string; error?: string }> => {
    try {
      // Create backup
      const backup = createBackup();
      const jsonContent = serializeBackup(backup);

      // Generate filename with timestamp
      const fileName = `laboratory-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const filePath = path.join(targetPath, fileName);

      // Ensure directory exists
      if (!fs.existsSync(targetPath)) {
        fs.mkdirSync(targetPath, { recursive: true });
      }

      // Write to file
      fs.writeFileSync(filePath, jsonContent, 'utf8');

      // Update last backup date
      updateLastBackupDate();

      return { success: true, filePath };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  });

  /**
   * Select and save backup path
   */
  ipcMain.handle('backup:selectBackupPath', async (): Promise<{ success: boolean; path?: string; error?: string }> => {
    try {
      const result = await dialog.showOpenDialog({
        title: 'اختيار مسار النسخ الاحتياطي',
        properties: ['openDirectory', 'createDirectory']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'Operation cancelled' };
      }

      const selectedPath = result.filePaths[0];
      saveBackupPath(selectedPath);

      return { success: true, path: selectedPath };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  });

  /**
   * Get saved backup path
   */
  ipcMain.handle('backup:getBackupPath', async (): Promise<string | null> => {
    return getSavedBackupPath();
  });

  /**
   * Clear saved backup path
   */
  ipcMain.handle('backup:clearBackupPath', async (): Promise<void> => {
    clearSavedBackupPath();
  });

  /**
   * Factory reset - delete all data
   */
  ipcMain.handle('backup:factoryReset', async (): Promise<{ success: boolean; error?: string }> => {
    try {
      factoryReset();
      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  });

  /**
   * Import and validate backup file
   * Requirements: 10.2, 10.3, 10.4
   */
  ipcMain.handle('backup:import', async (): Promise<{ success: boolean; validation?: BackupValidationResult; error?: string }> => {
    try {
      // Show open dialog
      const result = await dialog.showOpenDialog({
        title: 'استيراد النسخة الاحتياطية',
        filters: [
          { name: 'JSON Files', extensions: ['json'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'Operation cancelled' };
      }

      const filePath = result.filePaths[0];

      // Read file
      const jsonContent = fs.readFileSync(filePath, 'utf8');

      // Parse backup
      let backup: BackupFile;
      try {
        backup = parseBackup(jsonContent);
      } catch {
        return {
          success: false,
          validation: {
            isValid: false,
            errors: ['Invalid JSON format - file may be corrupted']
          }
        };
      }

      // Validate backup
      const validation = validateBackup(backup);

      if (!validation.isValid) {
        return { success: false, validation };
      }

      return { success: true, validation };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  });

  /**
   * Restore from backup file (after user confirmation)
   * Requirements: 10.2
   */
  ipcMain.handle('backup:restore', async (): Promise<{ success: boolean; error?: string }> => {
    try {
      // Show open dialog
      const result = await dialog.showOpenDialog({
        title: 'استعادة النسخة الاحتياطية',
        filters: [
          { name: 'JSON Files', extensions: ['json'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'Operation cancelled' };
      }

      const filePath = result.filePaths[0];

      // Read file
      const jsonContent = fs.readFileSync(filePath, 'utf8');

      // Parse backup
      let backup: BackupFile;
      try {
        backup = parseBackup(jsonContent);
      } catch {
        return { success: false, error: 'Invalid JSON format - file may be corrupted' };
      }

      // Validate and restore
      restoreFromBackup(backup);

      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  });

  /**
   * Validate a backup file without restoring
   * Requirements: 10.3, 10.4
   */
  ipcMain.handle('backup:validate', async (_event, filePath: string): Promise<BackupValidationResult> => {
    try {
      // Read file
      const jsonContent = fs.readFileSync(filePath, 'utf8');

      // Parse backup
      let backup: BackupFile;
      try {
        backup = parseBackup(jsonContent);
      } catch {
        return {
          isValid: false,
          errors: ['Invalid JSON format - file may be corrupted']
        };
      }

      // Validate backup
      return validateBackup(backup);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        isValid: false,
        errors: [errorMessage]
      };
    }
  });

  // Get seconds until next auto backup
  ipcMain.handle('backup:getSecondsUntilNext', (): number | null => {
    return getSecondsUntilNextBackup();
  });
}
