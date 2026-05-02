/**
 * LogoManagement Component
 * 
 * Manages laboratory logo upload, preview, and deletion.
 * Stores logo in %AppData% directory.
 * 
 * Requirements: 8.1, 8.2, 8.3, 8.4
 */

import React, { useState, useEffect, useCallback } from 'react';
import { ConfirmDialog } from '../common/ConfirmDialog';

export interface LogoManagementProps {
  currentLogoPath?: string;
  onLogoChange: (logoPath: string | undefined) => Promise<void>;
}

/**
 * LogoManagement - Logo upload and management interface
 */
export const LogoManagement: React.FC<LogoManagementProps> = ({
  currentLogoPath,
  onLogoChange,
}) => {
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Load logo preview on mount or when path changes
  useEffect(() => {
    async function loadLogoPreview() {
      if (!currentLogoPath) {
        setLogoPreview(null);
        return;
      }
      try {
        if (window.electronAPI?.file) {
          const base64 = await window.electronAPI.file.readLogoBase64(currentLogoPath);
          setLogoPreview(base64);
        }
      } catch (err) {
        console.error('Failed to load logo preview:', err);
        setLogoPreview(null);
      }
    }
    loadLogoPreview();
  }, [currentLogoPath]);

  // Handle logo upload
  const handleUpload = useCallback(async () => {
    if (!window.electronAPI?.file) {
      setError('خدمة الملفات غير متوفرة');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const newLogoPath = await window.electronAPI.file.selectLogo();
      if (newLogoPath) {
        await onLogoChange(newLogoPath);
        const base64 = await window.electronAPI.file.readLogoBase64(newLogoPath);
        setLogoPreview(base64);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل في رفع الشعار');
    } finally {
      setIsLoading(false);
    }
  }, [onLogoChange]);

  // Open delete confirmation
  const handleDeleteClick = useCallback(() => {
    if (!currentLogoPath) return;
    setDeleteConfirmOpen(true);
  }, [currentLogoPath]);

  // Handle logo deletion
  const handleDeleteConfirm = useCallback(async () => {
    if (!currentLogoPath) return;
    setDeleteConfirmOpen(false);
    
    setIsLoading(true);
    setError(null);
    try {
      if (window.electronAPI?.file) {
        await window.electronAPI.file.deleteLogo(currentLogoPath);
        await onLogoChange(undefined);
        setLogoPreview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل في حذف الشعار');
    } finally {
      setIsLoading(false);
    }
  }, [currentLogoPath, onLogoChange]);

  return (
    <div className="max-w-2xl">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-800 font-arabic mb-6">شعار المعمل</h2>

        {/* Error message */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 font-arabic">
            {error}
          </div>
        )}

        {/* Logo preview area */}
        <div className="mb-6">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center bg-gray-50">
            {logoPreview ? (
              <div className="space-y-4">
                <img
                  src={logoPreview}
                  alt="شعار المعمل"
                  className="max-h-48 max-w-full mx-auto object-contain"
                />
                <p className="text-sm text-gray-500 font-arabic">
                  الشعار الحالي
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <svg
                  className="w-16 h-16 mx-auto text-gray-300"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <p className="text-gray-500 font-arabic">
                  لم يتم رفع شعار بعد
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleUpload}
            disabled={isLoading}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 font-arabic flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                جاري الرفع...
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                {logoPreview ? 'تغيير الشعار' : 'رفع شعار'}
              </>
            )}
          </button>

          {logoPreview && (
            <button
              type="button"
              onClick={handleDeleteClick}
              disabled={isLoading}
              className="px-4 py-2 text-red-600 border border-red-300 rounded-md hover:bg-red-50 disabled:opacity-50 font-arabic flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              حذف الشعار
            </button>
          )}
        </div>

        {/* Help text */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <h3 className="text-sm font-medium text-blue-800 font-arabic mb-2">ملاحظات</h3>
          <ul className="text-sm text-blue-700 font-arabic space-y-1 list-disc list-inside">
            <li>الصيغ المدعومة: PNG, JPG, JPEG</li>
            <li>سيتم تغيير حجم الشعار تلقائياً ليناسب رأس التقرير</li>
            <li>يُنصح باستخدام صورة بخلفية شفافة (PNG)</li>
          </ul>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title="حذف الشعار"
        message="هل أنت متأكد من حذف الشعار؟"
        confirmText="حذف"
        cancelText="إلغاء"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </div>
  );
};

export default LogoManagement;
