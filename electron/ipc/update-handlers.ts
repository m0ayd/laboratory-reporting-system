/**
 * Update IPC Handlers
 * 
 * Handles IPC communication for update operations between
 * the main process and renderer process.
 * 
 * Requirements:
 * - 11.1: Check for updates from GitHub
 * - 11.2: Display version info and changelog
 * - 11.3: Download and apply updates
 * - 11.4: Handle download failures gracefully
 * - 11.5: Verify update package integrity
 */

import { ipcMain, BrowserWindow } from 'electron';
import {
  initializeUpdater,
  checkForUpdates,
  downloadUpdate,
  installUpdate,
  getUpdateState,
  getCurrentVersion,
  setUpdateFeedURL,
} from '../services/updater';

/**
 * Register all update-related IPC handlers
 */
export function registerUpdateHandlers(mainWindow: BrowserWindow): void {
  // Initialize the updater with the main window reference
  initializeUpdater(mainWindow);

  // Check for updates
  ipcMain.handle('update:check', async () => {
    return await checkForUpdates();
  });

  // Download available update
  ipcMain.handle('update:download', async () => {
    return await downloadUpdate();
  });

  // Install downloaded update and restart
  ipcMain.handle('update:install', () => {
    installUpdate();
    return { success: true };
  });

  // Get current update state
  ipcMain.handle('update:getState', () => {
    return getUpdateState();
  });

  // Get current application version
  ipcMain.handle('update:getVersion', () => {
    return getCurrentVersion();
  });

  // Set GitHub repository URL for updates
  ipcMain.handle('update:setFeedURL', (_event, repoUrl: string) => {
    setUpdateFeedURL(repoUrl);
    return { success: true };
  });
}
