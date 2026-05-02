import { app, BrowserWindow, Menu } from 'electron';
import path from 'path';
import { initializeDatabase, closeDatabase } from './services/database';
import { registerDatabaseHandlers } from './ipc/database-handlers';
import { registerPrintHandlers } from './ipc/print-handlers';
import { registerFileHandlers } from './ipc/file-handlers';
import { registerBackupHandlers } from './ipc/backup-handlers';
import { registerUpdateHandlers } from './ipc/update-handlers';
import { registerFinanceHandlers } from './ipc/finance-handlers';
import { createFinanceTables } from './services/finance-database';
import { startAutoBackup, stopAutoBackup } from './services/auto-backup';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
// This is only needed for Squirrel.Windows installer events
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (require('electron-squirrel-startup')) {
    app.quit();
  }
} catch {
  // electron-squirrel-startup not available, skip
}

// Performance optimizations for low-end hardware
// Disable hardware acceleration if it causes issues on old GPUs
// Uncomment the line below if users report flickering or rendering issues
// app.disableHardwareAcceleration();

// Reduce memory usage by limiting renderer process memory
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');

// Disable unnecessary Chromium features for better performance
app.commandLine.appendSwitch('disable-features', 'TranslateUI');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-sync');

let mainWindow: BrowserWindow | null = null;

// Get the correct icon path for both development and production
function getIconPath(): string {
  if (app.isPackaged) {
    // In production, icon is in resources folder
    return path.join(process.resourcesPath, 'icon.ico');
  } else {
    // In development, icon is in resources folder relative to project root
    return path.join(__dirname, '../resources/icon.ico');
  }
}

const createWindow = (): void => {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: getIconPath(),
    title: 'Laboratory Reporting System - معمل الرضوان المتطــور',
  });

  // Load the app
  if (process.env.NODE_ENV === 'development' || process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
};

// Initialize database and register IPC handlers
app.whenReady().then(() => {
  // Remove the application menu bar
  Menu.setApplicationMenu(null);

  // Initialize database
  const db = initializeDatabase();
  
  // Initialize finance tables
  createFinanceTables(db);

  // Register IPC handlers
  registerDatabaseHandlers();
  registerPrintHandlers();
  registerFileHandlers();
  registerBackupHandlers();
  registerFinanceHandlers();

  // Start auto backup timer
  startAutoBackup();

  // Create window
  createWindow();

  // Register update handlers (needs window reference)
  if (mainWindow) {
    registerUpdateHandlers(mainWindow);
  }

  app.on('activate', () => {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    closeDatabase();
    app.quit();
  }
});

// Clean up database connection before quitting
app.on('before-quit', () => {
  stopAutoBackup();
  closeDatabase();
});
