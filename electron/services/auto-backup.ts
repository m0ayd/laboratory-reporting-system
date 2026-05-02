/**
 * Auto Backup Service
 * Runs a background timer that creates timestamped backup files
 * and prunes old ones to keep only the last N backups.
 */

import path from 'path';
import fs from 'fs';
import { app } from 'electron';
import { getSettings } from './database';
import { createBackup, serializeBackup, updateLastBackupDate } from './backup';

let timer: ReturnType<typeof setInterval> | null = null;
let nextBackupAt: number | null = null; // timestamp ms

function getSavedBackupPath(): string | null {
  try {
    const filePath = path.join(app.getPath('userData'), 'backup-path.json');
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return data.backupPath || null;
    }
  } catch { /* ignore */ }
  return null;
}

function getTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
}

function pruneOldBackups(dir: string, keepCount: number): void {
  try {
    const files = fs.readdirSync(dir)
      .filter(f => f.startsWith('backup_') && f.endsWith('.json'))
      .map(f => ({ name: f, time: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.time - a.time);

    const toDelete = files.slice(keepCount);
    for (const file of toDelete) {
      fs.unlinkSync(path.join(dir, file.name));
      console.log(`[AutoBackup] Deleted old backup: ${file.name}`);
    }
  } catch (err) {
    console.error('[AutoBackup] Failed to prune old backups:', err);
  }
}

function runBackup(): void {
  try {
    const settings = getSettings();
    const savePath = getSavedBackupPath() || settings.pdfSavePath;

    if (!savePath) {
      console.log('[AutoBackup] No backup path configured, skipping.');
      return;
    }

    if (!fs.existsSync(savePath)) {
      fs.mkdirSync(savePath, { recursive: true });
    }

    const fileName = `backup_${getTimestamp()}.json`;
    const filePath = path.join(savePath, fileName);

    const backup = createBackup();
    fs.writeFileSync(filePath, serializeBackup(backup), 'utf-8');
    updateLastBackupDate();
    console.log(`[AutoBackup] Backup saved: ${filePath}`);

    const keepCount = settings.autoBackupKeepCount ?? 7;
    pruneOldBackups(savePath, keepCount);
  } catch (err) {
    console.error('[AutoBackup] Backup failed:', err);
  }
}

function getIntervalMs(intervalHours: number): number {
  if (intervalHours <= 0) return 0;
  return intervalHours * 60 * 60 * 1000;
}

export function startAutoBackup(): void {
  stopAutoBackup();

  const settings = getSettings();
  const intervalHours = settings.autoBackupInterval ?? 0;

  if (intervalHours <= 0) {
    console.log('[AutoBackup] Auto backup disabled.');
    nextBackupAt = null;
    return;
  }

  const intervalMs = getIntervalMs(intervalHours);
  console.log(`[AutoBackup] Starting — interval: ${intervalMs}ms`);

  // Schedule next backup time
  nextBackupAt = Date.now() + intervalMs;

  // Run immediately, then on interval
  runBackup();
  timer = setInterval(() => {
    nextBackupAt = Date.now() + intervalMs;
    runBackup();
  }, intervalMs);
}

export function stopAutoBackup(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  nextBackupAt = null;
}

export function restartAutoBackup(): void {
  startAutoBackup();
}

/** Returns seconds until next backup, or null if disabled */
export function getSecondsUntilNextBackup(): number | null {
  if (nextBackupAt === null) return null;
  return Math.max(0, Math.round((nextBackupAt - Date.now()) / 1000));
}
