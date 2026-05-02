/**
 * UpdateManager Component
 * 
 * UI for checking, downloading, and installing application updates.
 * Displays in Arabic as part of the Settings panel.
 * 
 * Requirements:
 * - 11.1: "Check for Updates" button
 * - 11.2: Display version info and changelog
 * - 11.3: Download and install button
 * - 11.4: Handle download failures gracefully
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { UpdateState, UpdateCheckResult } from '../../types/electron.d';

export interface UpdateManagerProps {
  /** GitHub repository URL for updates (optional) */
  githubRepoUrl?: string;
}

/**
 * UpdateManager - UI for managing application updates
 */
export const UpdateManager: React.FC<UpdateManagerProps> = ({ githubRepoUrl }) => {
  const [updateState, setUpdateState] = useState<UpdateState>({
    status: 'idle',
    currentVersion: '1.0.0',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);

  // Load initial state and set up event listener
  useEffect(() => {
    const loadInitialState = async () => {
      if (window.electronAPI?.update) {
        try {
          const [state, version] = await Promise.all([
            window.electronAPI.update.getState(),
            window.electronAPI.update.getVersion(),
          ]);
          setUpdateState({
            ...state,
            currentVersion: version,
          });

          // Set feed URL if provided
          if (githubRepoUrl) {
            await window.electronAPI.update.setFeedURL(githubRepoUrl);
          }
        } catch (error) {
          console.error('Failed to load update state:', error);
        }
      }
    };

    loadInitialState();

    // Subscribe to update status changes
    let unsubscribe: (() => void) | undefined;
    if (window.electronAPI?.update?.onStatusChange) {
      unsubscribe = window.electronAPI.update.onStatusChange((state) => {
        setUpdateState(state);
      });
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [githubRepoUrl]);

  // Check for updates
  const handleCheckForUpdates = useCallback(async () => {
    if (!window.electronAPI?.update) return;

    setIsLoading(true);
    setCheckResult(null);

    try {
      const result = await window.electronAPI.update.check();
      setCheckResult(result);
    } catch (error) {
      console.error('Failed to check for updates:', error);
      setCheckResult({
        updateAvailable: false,
        currentVersion: updateState.currentVersion,
        error: error instanceof Error ? error.message : 'فشل في التحقق من التحديثات',
      });
    } finally {
      setIsLoading(false);
    }
  }, [updateState.currentVersion]);

  // Download update
  const handleDownloadUpdate = useCallback(async () => {
    if (!window.electronAPI?.update) return;

    try {
      await window.electronAPI.update.download();
    } catch (error) {
      console.error('Failed to download update:', error);
    }
  }, []);

  // Install update
  const handleInstallUpdate = useCallback(async () => {
    if (!window.electronAPI?.update) return;

    try {
      await window.electronAPI.update.install();
    } catch (error) {
      console.error('Failed to install update:', error);
    }
  }, []);

  // Get status message in Arabic
  const getStatusMessage = (): string => {
    switch (updateState.status) {
      case 'checking':
        return 'جاري التحقق من التحديثات...';
      case 'available':
        return `يتوفر تحديث جديد: الإصدار ${updateState.availableVersion}`;
      case 'not-available':
        return 'أنت تستخدم أحدث إصدار';
      case 'downloading':
        return `جاري تحميل التحديث... ${updateState.downloadProgress || 0}%`;
      case 'downloaded':
        return 'تم تحميل التحديث. أعد تشغيل التطبيق للتثبيت.';
      case 'error':
        return updateState.error || 'حدث خطأ أثناء التحديث';
      default:
        return '';
    }
  };

  // Get status color
  const getStatusColor = (): string => {
    switch (updateState.status) {
      case 'available':
        return 'text-blue-600';
      case 'downloaded':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-800 font-arabic mb-6">
        تحديثات التطبيق
      </h2>

      {/* Current Version */}
      <div className="mb-6">
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm text-gray-500 font-arabic">الإصدار الحالي</p>
            <p className="text-lg font-semibold text-gray-800">
              v{updateState.currentVersion}
            </p>
          </div>
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Status Message */}
      {updateState.status !== 'idle' && (
        <div className={`mb-4 p-3 rounded-lg bg-gray-50 ${getStatusColor()}`}>
          <p className="font-arabic text-sm">{getStatusMessage()}</p>
        </div>
      )}

      {/* Download Progress Bar */}
      {updateState.status === 'downloading' && (
        <div className="mb-4">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${updateState.downloadProgress || 0}%` }}
            />
          </div>
        </div>
      )}

      {/* Release Notes */}
      {(updateState.status === 'available' || updateState.status === 'downloaded') && 
       updateState.releaseNotes && (
        <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
          <h3 className="text-sm font-semibold text-blue-800 font-arabic mb-2">
            ملاحظات الإصدار
          </h3>
          <div className="text-sm text-blue-700 whitespace-pre-wrap max-h-32 overflow-y-auto">
            {updateState.releaseNotes}
          </div>
          {updateState.releaseDate && (
            <p className="text-xs text-blue-500 mt-2">
              تاريخ الإصدار: {new Date(updateState.releaseDate).toLocaleDateString('ar-EG')}
            </p>
          )}
        </div>
      )}

      {/* Error Message */}
      {checkResult?.error && updateState.status !== 'error' && (
        <div className="mb-4 p-3 bg-red-50 rounded-lg border border-red-100">
          <p className="text-sm text-red-600 font-arabic">{checkResult.error}</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        {/* Check for Updates Button */}
        {(updateState.status === 'idle' || 
          updateState.status === 'not-available' || 
          updateState.status === 'error') && (
          <button
            type="button"
            onClick={handleCheckForUpdates}
            disabled={isLoading}
            className={`
              flex items-center gap-2 px-4 py-2 rounded-lg font-arabic text-sm
              transition-colors duration-150
              ${isLoading
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
              }
            `}
          >
            {isLoading ? (
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            )}
            التحقق من التحديثات
          </button>
        )}

        {/* Download Update Button */}
        {updateState.status === 'available' && (
          <button
            type="button"
            onClick={handleDownloadUpdate}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-arabic text-sm hover:bg-green-700 transition-colors duration-150"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            تحميل التحديث
          </button>
        )}

        {/* Install Update Button */}
        {updateState.status === 'downloaded' && (
          <button
            type="button"
            onClick={handleInstallUpdate}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-arabic text-sm hover:bg-green-700 transition-colors duration-150"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            تثبيت وإعادة التشغيل
          </button>
        )}
      </div>

      {/* Help Text */}
      <p className="mt-4 text-xs text-gray-500 font-arabic">
        يتم تحميل التحديثات من مستودع GitHub. تأكد من اتصالك بالإنترنت.
      </p>
    </div>
  );
};

export default UpdateManager;
