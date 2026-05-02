/**
 * File IPC Handlers
 * 
 * Handles file operations for logo management and backup/restore
 * Requirements: 8.1, 8.2, 8.3, 8.4
 */

import { ipcMain, dialog, app } from 'electron';
import fs from 'fs';
import path from 'path';

// Get the user data path for storing files
function getUserDataPath(): string {
  return app.getPath('userData');
}

// Get the logo storage path
function getLogoPath(): string {
  return path.join(getUserDataPath(), 'logo');
}

/**
 * Register file-related IPC handlers
 */
export function registerFileHandlers(): void {
  // Select and upload logo
  ipcMain.handle('file:selectLogo', async (): Promise<string | null> => {
    const result = await dialog.showOpenDialog({
      title: 'اختر شعار المعمل',
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }
      ],
      properties: ['openFile']
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const sourcePath = result.filePaths[0];
    const ext = path.extname(sourcePath).toLowerCase();
    const logoDir = getLogoPath();
    const destPath = path.join(logoDir, `lab-logo${ext}`);

    // Ensure logo directory exists
    if (!fs.existsSync(logoDir)) {
      fs.mkdirSync(logoDir, { recursive: true });
    }

    // Remove any existing logo files
    const existingFiles = fs.readdirSync(logoDir);
    for (const file of existingFiles) {
      if (file.startsWith('lab-logo')) {
        fs.unlinkSync(path.join(logoDir, file));
      }
    }

    // Copy the new logo
    fs.copyFileSync(sourcePath, destPath);

    return destPath;
  });

  // Delete logo
  ipcMain.handle('file:deleteLogo', async (_, logoPath: string): Promise<boolean> => {
    try {
      if (logoPath && fs.existsSync(logoPath)) {
        fs.unlinkSync(logoPath);
      }
      return true;
    } catch (error) {
      console.error('Failed to delete logo:', error);
      return false;
    }
  });

  // Read logo as base64 for display
  ipcMain.handle('file:readLogoBase64', async (_, logoPath: string): Promise<string | null> => {
    try {
      if (!logoPath || !fs.existsSync(logoPath)) {
        return null;
      }
      const buffer = fs.readFileSync(logoPath);
      const ext = path.extname(logoPath).toLowerCase().slice(1);
      const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
      return `data:${mimeType};base64,${buffer.toString('base64')}`;
    } catch (error) {
      console.error('Failed to read logo:', error);
      return null;
    }
  });

  // Get logo path if exists
  ipcMain.handle('file:getLogoPath', async (): Promise<string | null> => {
    const logoDir = getLogoPath();
    if (!fs.existsSync(logoDir)) {
      return null;
    }
    const files = fs.readdirSync(logoDir);
    const logoFile = files.find(f => f.startsWith('lab-logo'));
    return logoFile ? path.join(logoDir, logoFile) : null;
  });
}
