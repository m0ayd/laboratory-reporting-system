/**
 * UpdateManager Service
 * 
 * Manages application updates using electron-updater with GitHub releases.
 * 
 * Requirements:
 * - 11.1: Check for updates from GitHub repository
 * - 11.2: Display version info and changelog
 * - 11.3: Download and apply updates
 * - 11.4: Handle download failures gracefully
 * - 11.5: Verify update package integrity
 */

import { autoUpdater, UpdateInfo, ProgressInfo } from 'electron-updater';
import { BrowserWindow, app } from 'electron';
import * as path from 'path';

// Update status types
export type UpdateStatus = 
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  availableVersion?: string;
  releaseNotes?: string;
  releaseDate?: string;
  downloadProgress?: number;
  error?: string;
}

export interface UpdateCheckResult {
  updateAvailable: boolean;
  currentVersion: string;
  latestVersion?: string;
  releaseNotes?: string;
  releaseDate?: string;
  error?: string;
}

export interface UpdateDownloadResult {
  success: boolean;
  error?: string;
}

// Current update state
let updateState: UpdateState = {
  status: 'idle',
  currentVersion: app.getVersion(),
};

// Reference to main window for sending events
let mainWindow: BrowserWindow | null = null;

/**
 * Initialize the update manager
 */
export function initializeUpdater(window: BrowserWindow): void {
  mainWindow = window;

  // Configure auto-updater
  autoUpdater.autoDownload = false; // Manual download control
  autoUpdater.autoInstallOnAppQuit = true;
  
  // Set up logging in development
  if (process.env.NODE_ENV === 'development') {
    autoUpdater.logger = console;
  }

  // Event handlers
  autoUpdater.on('checking-for-update', () => {
    updateState = {
      ...updateState,
      status: 'checking',
      error: undefined,
    };
    sendUpdateStatus();
  });

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    updateState = {
      ...updateState,
      status: 'available',
      availableVersion: info.version,
      releaseNotes: formatReleaseNotes(info.releaseNotes),
      releaseDate: info.releaseDate,
      error: undefined,
    };
    sendUpdateStatus();
  });

  autoUpdater.on('update-not-available', (info: UpdateInfo) => {
    updateState = {
      ...updateState,
      status: 'not-available',
      availableVersion: info.version,
      error: undefined,
    };
    sendUpdateStatus();
  });

  autoUpdater.on('download-progress', (progress: ProgressInfo) => {
    updateState = {
      ...updateState,
      status: 'downloading',
      downloadProgress: Math.round(progress.percent),
    };
    sendUpdateStatus();
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    updateState = {
      ...updateState,
      status: 'downloaded',
      availableVersion: info.version,
      downloadProgress: 100,
      error: undefined,
    };
    sendUpdateStatus();
  });

  autoUpdater.on('error', (error: Error) => {
    updateState = {
      ...updateState,
      status: 'error',
      error: error.message || 'An unknown error occurred during update',
    };
    sendUpdateStatus();
  });
}

/**
 * Format release notes from various formats
 */
function formatReleaseNotes(notes: string | ReleaseNoteInfo[] | null | undefined): string {
  if (!notes) return '';
  
  if (typeof notes === 'string') {
    return notes;
  }
  
  // Handle array of release notes
  if (Array.isArray(notes)) {
    return notes.map(note => {
      if (typeof note === 'string') return note;
      return note.note || '';
    }).join('\n\n');
  }
  
  return '';
}

interface ReleaseNoteInfo {
  version?: string;
  note?: string;
}

/**
 * Send update status to renderer process
 */
function sendUpdateStatus(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update:status', updateState);
  }
}

/**
 * Check for available updates
 */
export async function checkForUpdates(): Promise<UpdateCheckResult> {
  try {
    updateState = {
      ...updateState,
      status: 'checking',
      error: undefined,
    };
    sendUpdateStatus();

    const result = await autoUpdater.checkForUpdates();
    
    if (result && result.updateInfo) {
      const updateAvailable = result.updateInfo.version !== app.getVersion();
      
      return {
        updateAvailable,
        currentVersion: app.getVersion(),
        latestVersion: result.updateInfo.version,
        releaseNotes: formatReleaseNotes(result.updateInfo.releaseNotes),
        releaseDate: result.updateInfo.releaseDate,
      };
    }

    return {
      updateAvailable: false,
      currentVersion: app.getVersion(),
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to check for updates';
    
    updateState = {
      ...updateState,
      status: 'error',
      error: errorMessage,
    };
    sendUpdateStatus();

    return {
      updateAvailable: false,
      currentVersion: app.getVersion(),
      error: errorMessage,
    };
  }
}

/**
 * Download the available update
 */
export async function downloadUpdate(): Promise<UpdateDownloadResult> {
  try {
    if (updateState.status !== 'available') {
      return {
        success: false,
        error: 'No update available to download',
      };
    }

    updateState = {
      ...updateState,
      status: 'downloading',
      downloadProgress: 0,
      error: undefined,
    };
    sendUpdateStatus();

    await autoUpdater.downloadUpdate();

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to download update';
    
    updateState = {
      ...updateState,
      status: 'error',
      error: errorMessage,
    };
    sendUpdateStatus();

    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Install the downloaded update and restart the application
 */
export function installUpdate(): void {
  if (updateState.status === 'downloaded') {
    autoUpdater.quitAndInstall(false, true);
  }
}

/**
 * Get the current update state
 */
export function getUpdateState(): UpdateState {
  return { ...updateState };
}

/**
 * Get the current application version
 */
export function getCurrentVersion(): string {
  return app.getVersion();
}

/**
 * Set the GitHub repository URL for updates
 * This allows configuring the update source dynamically
 */
export function setUpdateFeedURL(repoUrl: string): void {
  try {
    // Parse GitHub URL to extract owner and repo
    const match = repoUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
    if (match) {
      const [, owner, repo] = match;
      autoUpdater.setFeedURL({
        provider: 'github',
        owner,
        repo: repo.replace('.git', ''),
      });
    }
  } catch (error) {
    console.error('Failed to set update feed URL:', error);
  }
}
