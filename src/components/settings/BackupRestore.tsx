/**
 * BackupRestore Component
 * 
 * UI for backup and restore operations with Arabic interface
 * Requirements: 10.1, 10.2
 */

import React, { useState, useEffect } from 'react';
import type { Settings } from '../../types';
import { ConfirmDialog } from '../common/ConfirmDialog';

export interface BackupRestoreProps {
  /** Current settings including last backup date */
  settings: Settings;
  /** Callback when settings are updated (e.g., after restore) */
  onSettingsUpdate: () => void;
}

/**
 * BackupRestore - Backup and restore management UI
 */
export const BackupRestore: React.FC<BackupRestoreProps> = ({
  settings,
  onSettingsUpdate,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showConfirmRestore, setShowConfirmRestore] = useState(false);
  const [showFactoryResetConfirm, setShowFactoryResetConfirm] = useState(false);
  
  // Backup path state
  const [backupPath, setBackupPath] = useState<string>('');
  const [isSelectingPath, setIsSelectingPath] = useState(false);

  // PDF save path state
  const [pdfSavePath, setPdfSavePath] = useState<string>(settings.pdfSavePath || '');
  const [isSelectingPdfPath, setIsSelectingPdfPath] = useState(false);

  // Auto backup settings
  const [autoBackupInterval, setAutoBackupInterval] = useState<number>(settings.autoBackupInterval ?? 0);
  const [autoBackupKeepCount, setAutoBackupKeepCount] = useState<number>(settings.autoBackupKeepCount ?? 7);
  const [isSavingAutoBackup, setIsSavingAutoBackup] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Poll countdown every second
  useEffect(() => {
    if (!window.electronAPI?.backup?.getSecondsUntilNext) return;
    const poll = async () => {
      const secs = await window.electronAPI.backup.getSecondsUntilNext();
      setCountdown(secs);
    };
    poll();
    const id = setInterval(poll, 1000);
    return () => clearInterval(id);
  }, []);

  // Load saved backup path on mount
  useEffect(() => {
    const loadBackupPath = async () => {
      if (window.electronAPI?.backup?.getBackupPath) {
        try {
          const savedPath = await window.electronAPI.backup.getBackupPath();
          if (savedPath) {
            setBackupPath(savedPath);
          }
        } catch (error) {
          console.error('Failed to load backup path:', error);
        }
      }
    };
    loadBackupPath();
  }, []);

  // Format date for display
  const formatDate = (dateString?: string): string => {
    if (!dateString) return 'لم يتم إنشاء نسخة احتياطية بعد';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const formatCountdown = (seconds: number): string => {
    const sec = Math.max(0, Math.floor(seconds));
    if (sec < 60) {
      return `${sec} ثانية`;
    }

    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const remainingSeconds = sec % 60;

    const parts: string[] = [];
    if (hours > 0) {
      parts.push(`${hours} ساعة`);
    }
    if (minutes > 0) {
      parts.push(`${minutes} دقيقة`);
    }
    if (remainingSeconds > 0 && (hours === 0 || minutes === 0)) {
      parts.push(`${remainingSeconds} ثانية`);
    }

    return parts.join(' و ');
  };

  const formatBackupInterval = (hours: number): string => {
    const totalMinutes = Math.round(hours * 60);
    if (totalMinutes < 60) {
      return `كل ${totalMinutes} دقيقة`;
    }

    const fullHours = Math.floor(totalMinutes / 60);
    const remainingMinutes = totalMinutes % 60;
    const parts: string[] = [];

    if (fullHours > 0) {
      parts.push(`${fullHours} ساعة`);
    }
    if (remainingMinutes > 0) {
      parts.push(`${remainingMinutes} دقيقة`);
    }

    return `كل ${parts.join(' و ')}`;
  };

  // Handle selecting backup path
  const handleSelectBackupPath = async () => {
    if (!window.electronAPI?.backup?.selectBackupPath) {
      setMessage({ type: 'error', text: 'خدمة اختيار المسار غير متوفرة' });
      return;
    }

    setIsSelectingPath(true);
    setMessage(null);

    try {
      const result = await window.electronAPI.backup.selectBackupPath();
      
      if (result.success && result.path) {
        setBackupPath(result.path);
        setMessage({ type: 'success', text: 'تم حفظ مسار النسخ الاحتياطي بنجاح' });
      } else if (result.error && result.error !== 'Operation cancelled') {
        setMessage({ type: 'error', text: result.error || 'فشل في اختيار المسار' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء اختيار المسار' });
    } finally {
      setIsSelectingPath(false);
    }
  };

  // Handle clearing backup path
  const handleClearBackupPath = async () => {
    if (window.electronAPI?.backup?.clearBackupPath) {
      try {
        await window.electronAPI.backup.clearBackupPath();
        setBackupPath('');
        setMessage({ type: 'success', text: 'تم مسح مسار النسخ الاحتياطي' });
      } catch (error) {
        setMessage({ type: 'error', text: 'فشل في مسح المسار' });
      }
    }
  };

  // Handle selecting PDF save path
  const handleSelectPdfPath = async () => {
    if (!window.electronAPI?.selectPdfFolder) {
      setMessage({ type: 'error', text: 'خدمة اختيار المسار غير متوفرة' });
      return;
    }
    setIsSelectingPdfPath(true);
    setMessage(null);
    try {
      const selectedPath = await window.electronAPI.selectPdfFolder();
      if (selectedPath) {
        setPdfSavePath(selectedPath);
        await window.electronAPI.database.updateSettings({ pdfSavePath: selectedPath });
        setMessage({ type: 'success', text: 'تم حفظ مسار التقارير بنجاح' });
        onSettingsUpdate();
      }
    } catch {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء اختيار المسار' });
    } finally {
      setIsSelectingPdfPath(false);
    }
  };

  const handleClearPdfPath = async () => {
    try {
      setPdfSavePath('');
      await window.electronAPI.database.updateSettings({ pdfSavePath: '' });
      setMessage({ type: 'success', text: 'تم مسح مسار حفظ التقارير' });
      onSettingsUpdate();
    } catch {
      setMessage({ type: 'error', text: 'فشل في مسح المسار' });
    }
  };

  const handleSaveAutoBackup = async () => {
    setIsSavingAutoBackup(true);
    setMessage(null);
    try {
      await window.electronAPI.database.updateSettings({
        autoBackupInterval,
        autoBackupKeepCount,
      });
      setMessage({ type: 'success', text: autoBackupInterval > 0 ? `تم تفعيل النسخ الاحتياطي التلقائي ${formatBackupInterval(autoBackupInterval)}` : 'تم إيقاف النسخ الاحتياطي التلقائي' });
      onSettingsUpdate();
    } catch {
      setMessage({ type: 'error', text: 'فشل في حفظ إعدادات النسخ الاحتياطي التلقائي' });
    } finally {
      setIsSavingAutoBackup(false);
    }
  };

  // Handle export backup
  const handleExport = async () => {
    if (!window.electronAPI?.backup) {
      setMessage({ type: 'error', text: 'خدمة النسخ الاحتياطي غير متوفرة' });
      return;
    }

    setIsExporting(true);
    setMessage(null);

    try {
      // Use saved path if available, otherwise show dialog
      const result = backupPath 
        ? await window.electronAPI.backup.exportToPath(backupPath)
        : await window.electronAPI.backup.export();
      
      if (result.success) {
        setMessage({ type: 'success', text: 'تم إنشاء النسخة الاحتياطية بنجاح' });
        onSettingsUpdate(); // Refresh to show updated last backup date
      } else if (result.error !== 'Operation cancelled') {
        setMessage({ type: 'error', text: result.error || 'فشل في إنشاء النسخة الاحتياطية' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء إنشاء النسخة الاحتياطية' });
    } finally {
      setIsExporting(false);
    }
  };

  // Handle factory reset
  const handleFactoryReset = async () => {
    if (!window.electronAPI?.backup?.factoryReset) {
      setMessage({ type: 'error', text: 'خدمة إعادة ضبط المصنع غير متوفرة' });
      return;
    }

    setIsResetting(true);
    setMessage(null);

    try {
      // First create a backup if path is set
      if (backupPath) {
        await window.electronAPI.backup.exportToPath(backupPath);
      }
      
      const result = await window.electronAPI.backup.factoryReset();
      
      if (result.success) {
        setMessage({ type: 'success', text: 'تم إعادة ضبط المصنع بنجاح' });
        setShowFactoryResetConfirm(false);
        onSettingsUpdate(); // Refresh all data
      } else {
        setMessage({ type: 'error', text: result.error || 'فشل في إعادة ضبط المصنع' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء إعادة ضبط المصنع' });
    } finally {
      setIsResetting(false);
    }
  };

  // Handle import/restore backup
  const handleRestore = async () => {
    if (!window.electronAPI?.backup) {
      setMessage({ type: 'error', text: 'خدمة النسخ الاحتياطي غير متوفرة' });
      return;
    }

    setIsImporting(true);
    setMessage(null);

    try {
      const result = await window.electronAPI.backup.restore();
      
      if (result.success) {
        setMessage({ type: 'success', text: 'تم استعادة البيانات بنجاح' });
        setShowConfirmRestore(false);
        onSettingsUpdate(); // Refresh all data
      } else if (result.error !== 'Operation cancelled') {
        setMessage({ type: 'error', text: result.error || 'فشل في استعادة البيانات' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء استعادة البيانات' });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-800 font-arabic mb-6">
        النسخ الاحتياطي والاستعادة
      </h2>

      {/* Status message */}
      {message && (
        <div
          className={`mb-6 p-4 rounded-lg ${
            message.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === 'success' ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            <span className="font-arabic">{message.text}</span>
          </div>
        </div>
      )}

      {/* Last backup info */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <div className="flex items-center gap-2 text-gray-600 mb-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-arabic font-medium">آخر نسخة احتياطية:</span>
        </div>
        <p className="text-gray-800 font-arabic text-lg">
          {formatDate(settings.lastBackupDate)}
        </p>
      </div>

      {/* Export section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-blue-100 rounded-lg">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-800 font-arabic mb-1">
              إنشاء نسخة احتياطية
            </h3>
            <p className="text-gray-600 font-arabic text-sm mb-4">
              حفظ جميع البيانات (التقارير، القوالب، الإعدادات) في ملف واحد
            </p>
            
            {/* Backup Path Section */}
            <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
              <label className="block text-sm font-medium text-gray-700 font-arabic mb-2">
                مسار الحفظ التلقائي
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={backupPath}
                  readOnly
                  placeholder="لم يتم تحديد مسار..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm bg-white font-arabic"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={handleSelectBackupPath}
                  disabled={isSelectingPath}
                  className="px-3 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 text-sm font-arabic whitespace-nowrap"
                >
                  {isSelectingPath ? 'جاري...' : 'اختيار مسار'}
                </button>
                {backupPath && (
                  <button
                    type="button"
                    onClick={handleClearBackupPath}
                    className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-md text-sm"
                    title="مسح المسار"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              {backupPath && (
                <p className="text-xs text-gray-500 font-arabic mt-2">
                  سيتم حفظ النسخ الاحتياطية تلقائياً في هذا المسار
                </p>
              )}
            </div>
            
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className={`
                px-4 py-2 rounded-lg font-arabic font-medium
                ${isExporting
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
                }
                transition-colors duration-150
              `}
            >
              {isExporting ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  جاري الحفظ...
                </span>
              ) : (
                'حفظ النسخة الاحتياطية'
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Import/Restore section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-amber-100 rounded-lg">
            <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-800 font-arabic mb-1">
              استعادة من نسخة احتياطية
            </h3>
            <p className="text-gray-600 font-arabic text-sm mb-4">
              استيراد البيانات من ملف نسخة احتياطية سابقة
            </p>
            
            {!showConfirmRestore ? (
              <button
                type="button"
                onClick={() => setShowConfirmRestore(true)}
                className="px-4 py-2 rounded-lg font-arabic font-medium bg-amber-600 text-white hover:bg-amber-700 transition-colors duration-150"
              >
                استعادة البيانات
              </button>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start gap-2 mb-3">
                  <svg className="w-5 h-5 text-amber-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <p className="font-arabic font-medium text-amber-800">
                      تحذير: سيتم استبدال جميع البيانات الحالية
                    </p>
                    <p className="font-arabic text-sm text-amber-700 mt-1">
                      يُنصح بإنشاء نسخة احتياطية قبل الاستعادة
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleRestore}
                    disabled={isImporting}
                    className={`
                      px-4 py-2 rounded-lg font-arabic font-medium
                      ${isImporting
                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        : 'bg-red-600 text-white hover:bg-red-700'
                      }
                      transition-colors duration-150
                    `}
                  >
                    {isImporting ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        جاري الاستعادة...
                      </span>
                    ) : (
                      'تأكيد الاستعادة'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmRestore(false)}
                    disabled={isImporting}
                    className="px-4 py-2 rounded-lg font-arabic font-medium bg-gray-200 text-gray-700 hover:bg-gray-300 transition-colors duration-150"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Info note */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
        <div className="flex items-start gap-2">
          <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="font-arabic text-sm text-blue-800">
            <p className="font-medium mb-1">ملاحظة:</p>
            <ul className="list-disc list-inside space-y-1 text-blue-700">
              <li>يتم حفظ النسخة الاحتياطية بصيغة JSON</li>
              <li>تشمل النسخة الاحتياطية جميع التقارير والقوالب والإعدادات</li>
              <li>يُنصح بإنشاء نسخة احتياطية بشكل دوري</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Auto Backup Section */}
      <div className="mt-4 bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-blue-100 rounded-lg flex-shrink-0">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-800 font-arabic mb-1">النسخ الاحتياطي التلقائي</h3>
            <p className="text-gray-600 font-arabic text-sm mb-4">
              يتم إنشاء نسخة احتياطية تلقائياً في المجلد المحدد أعلاه
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">التكرار</label>
                <select
                  value={autoBackupInterval}
                  onChange={e => setAutoBackupInterval(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm font-arabic"
                >
                  <option value={0}>إيقاف</option>
                  <option value={10 / 60}>كل 10 دقائق</option>
                  <option value={1}>كل ساعة</option>
                  <option value={6}>كل 6 ساعات</option>
                  <option value={12}>كل 12 ساعة</option>
                  <option value={24}>كل 24 ساعة (يومياً)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
                  عدد النسخ المحفوظة
                </label>
                <select
                  value={autoBackupKeepCount}
                  onChange={e => setAutoBackupKeepCount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm font-arabic"
                  disabled={autoBackupInterval === 0}
                >
                  <option value={3}>آخر 3 نسخ</option>
                  <option value={5}>آخر 5 نسخ</option>
                  <option value={7}>آخر 7 نسخ</option>
                  <option value={14}>آخر 14 نسخة</option>
                  <option value={30}>آخر 30 نسخة</option>
                </select>
              </div>
            </div>
            {autoBackupInterval > 0 && !backupPath && (
              <p className="text-xs text-amber-600 font-arabic mt-2">
                ⚠ يجب تحديد مسار النسخ الاحتياطي أعلاه حتى يعمل النسخ التلقائي
              </p>
            )}
            {countdown !== null && autoBackupInterval > 0 && (
              <div className="mt-3 flex items-center gap-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 font-arabic">
                <svg className="w-4 h-4 animate-spin flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                النسخة التالية خلال: <span className="font-mono font-bold">{formatCountdown(countdown)}</span>
              </div>
            )}
            {countdown === null && autoBackupInterval > 0 && (
              <p className="text-xs text-gray-500 font-arabic mt-2">النسخ التلقائي غير نشط — أعد تشغيل التطبيق لتفعيله</p>
            )}
            <button
              type="button"
              onClick={handleSaveAutoBackup}
              disabled={isSavingAutoBackup}
              className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 text-sm font-arabic"
            >
              {isSavingAutoBackup ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </button>
          </div>
        </div>
      </div>

      {/* PDF Save Path Section */}
      <div className="mt-4 bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-green-100 rounded-lg">
            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-800 font-arabic mb-1">مسار حفظ التقارير (PDF)</h3>
            <p className="text-gray-600 font-arabic text-sm mb-3">
              المجلد الذي يتم فيه حفظ التقارير تلقائياً عند الضغط على زر "حفظ"
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={pdfSavePath}
                readOnly
                placeholder="لم يتم تحديد مسار..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm bg-gray-50 font-arabic"
                dir="ltr"
              />
              <button
                type="button"
                onClick={handleSelectPdfPath}
                disabled={isSelectingPdfPath}
                className="px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-arabic whitespace-nowrap"
              >
                {isSelectingPdfPath ? 'جاري...' : 'اختيار مجلد'}
              </button>
              {pdfSavePath && (
                <button
                  type="button"
                  onClick={handleClearPdfPath}
                  className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-md text-sm"
                  title="مسح المسار"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            {!pdfSavePath && (
              <p className="text-xs text-amber-600 font-arabic mt-2">
                ⚠ بدون تحديد مسار، سيطلب النظام مكان الحفظ في كل مرة
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Factory Reset Section */}
      <div className="mt-6 bg-white rounded-lg border border-red-200 p-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-red-100 rounded-lg">
            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-800 font-arabic mb-1">
              إعادة ضبط المصنع
            </h3>
            <p className="text-gray-600 font-arabic text-sm mb-4">
              حذف جميع البيانات وإعادة النظام إلى الحالة الأولية
            </p>
            <button
              type="button"
              onClick={() => setShowFactoryResetConfirm(true)}
              className="px-4 py-2 rounded-lg font-arabic font-medium bg-red-600 text-white hover:bg-red-700 transition-colors duration-150"
            >
              إعادة ضبط المصنع
            </button>
          </div>
        </div>
      </div>

      {/* Factory Reset Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showFactoryResetConfirm}
        title="إعادة ضبط المصنع"
        message={backupPath 
          ? "سيتم إنشاء نسخة احتياطية تلقائياً قبل الحذف. هل أنت متأكد من حذف جميع البيانات؟"
          : "تحذير: سيتم حذف جميع البيانات نهائياً! يُنصح بإنشاء نسخة احتياطية أولاً. هل أنت متأكد؟"
        }
        confirmText={isResetting ? "جاري..." : "حذف الكل"}
        cancelText="إلغاء"
        variant="danger"
        onConfirm={handleFactoryReset}
        onCancel={() => setShowFactoryResetConfirm(false)}
      />
    </div>
  );
};

export default BackupRestore;
