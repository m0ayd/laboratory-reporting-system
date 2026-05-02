/**
 * LabSettingsEditor Component
 * 
 * Editor for lab settings including:
 * - Lab name, specialist info, address, phone, email
 * - View/reset lab code counter
 * 
 * Requirements: 7.2, 7.4
 */

import React, { useCallback, useEffect } from 'react';
import type { Settings } from '../../types';
import { PRINT_THEMES } from '../../services/printThemes';

export interface LabSettingsEditorProps {
  settings: Settings;
  onUpdateDraft: (updates: Partial<Settings>) => void;
}

/**
 * LabSettingsEditor - Lab information settings editor (Controlled)
 */
export const LabSettingsEditor: React.FC<LabSettingsEditorProps> = ({
  settings,
  onUpdateDraft,
}) => {
  // Handle form field changes immediately updating draft
  const handleChange = useCallback((field: keyof Settings, value: string) => {
    onUpdateDraft({ [field]: value });
  }, [onUpdateDraft]);

  const currentTheme = settings.uiTheme ?? 'light';

  return (
    <div className="max-w-2xl pb-10">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-800 font-arabic mb-6">إعدادات المعمل</h2>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 font-arabic mb-2">وضع الواجهة</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleChange('uiTheme', 'light')}
              className={`px-4 py-3 rounded-lg border text-sm font-medium transition ${
                currentTheme === 'light'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              فاتح
            </button>
            <button
              type="button"
              onClick={() => handleChange('uiTheme', 'dark')}
              className={`px-4 py-3 rounded-lg border text-sm font-medium transition ${
                currentTheme === 'dark'
                  ? 'bg-slate-800 text-white border-slate-700'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              داكن
            </button>
          </div>
        </div>

        {/* Form fields */}
        <div className="space-y-4">
          {/* Lab Name (Arabic) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
              اسم المعمل (عربي)
            </label>
            <input
              type="text"
              value={settings.labName}
              onChange={(e) => handleChange('labName', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md font-arabic"
              dir="rtl"
              placeholder="معمل الرضوان المتطــور للتحاليل الطبية"
            />
          </div>

          {/* Lab Name (English) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
              اسم المعمل (إنجليزي)
            </label>
            <input
              type="text"
              value={settings.labNameEnglish || ''}
              onChange={(e) => handleChange('labNameEnglish', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Al-Radwan Advanced Laboratory"
            />
          </div>

          {/* Specialist Info */}
          <div>
            <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
              معلومات الأخصائي
            </label>
            <textarea
              value={settings.specialistInfo}
              onChange={(e) => handleChange('specialistInfo', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              rows={2}
              placeholder="Dr. Name - Specialist in Medical Laboratory"
            />
          </div>

          {/* Address */}
          <div>
            <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
              العنوان
            </label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) => handleChange('address', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md font-arabic"
              dir="rtl"
              placeholder="سوق البرقيق شمال المستشفى"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
              رقم الهاتف
            </label>
            <input
              type="text"
              value={settings.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="0122188540"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 font-arabic mb-1">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              value={settings.email || ''}
              onChange={(e) => handleChange('email', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="lab@example.com"
            />
          </div>
        </div>
      </div>

      {/* Report Theme Section */}
      <div className="mt-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-800 font-arabic mb-1">قالب التقرير المطبوع</h2>
        <p className="text-sm text-gray-500 font-arabic mb-5">اختر تصميم التقرير الذي يظهر عند الطباعة أو حفظ PDF</p>

        {/* Simple themes */}
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">تصاميم بسيطة</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {PRINT_THEMES.filter(t => t.category === 'simple').map(theme => (
            <button
              key={theme.id}
              type="button"
              onClick={() => onUpdateDraft({ reportTheme: theme.id })}
              className={`relative rounded-xl border-2 p-3 text-left transition-all overflow-hidden ${
                settings.reportTheme === theme.id
                  ? 'border-green-600 bg-green-50 shadow-md ring-2 ring-green-600 ring-offset-1'
                  : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50'
              }`}
            >
              {/* Color swatch */}
              <div className="flex gap-1 mb-3">
                {theme.previewColors.map((c, i) => (
                  <div key={i} className="h-4 rounded flex-1 shadow-sm" style={{ backgroundColor: c }} />
                ))}
              </div>
              <p className="text-sm font-bold text-gray-800 font-arabic">{theme.name}</p>
              <p className="text-xs text-gray-500 font-arabic mt-1 leading-relaxed">{theme.description}</p>
              {settings.reportTheme === theme.id && (
                <div className="absolute top-2 right-2 bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm font-arabic">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>المختار الحالي</span>
                </div>
              )}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
          {PRINT_THEMES.filter(t => t.category === 'advanced').map(theme => (
            <button
              key={theme.id}
              type="button"
              onClick={() => onUpdateDraft({ reportTheme: theme.id })}
              className={`relative rounded-xl border-2 p-3 text-left transition-all overflow-hidden ${
                settings.reportTheme === theme.id
                  ? 'border-green-600 bg-green-50 shadow-md ring-2 ring-green-600 ring-offset-1'
                  : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50'
              }`}
            >
              <div className="flex gap-1 mb-3">
                {theme.previewColors.map((c, i) => (
                  <div key={i} className="h-4 rounded flex-1 shadow-sm" style={{ backgroundColor: c }} />
                ))}
              </div>
              <p className="text-sm font-bold text-gray-800 font-arabic">{theme.name}</p>
              <p className="text-xs text-gray-500 font-arabic mt-1 leading-relaxed">{theme.description}</p>
              {settings.reportTheme === theme.id && (
                <div className="absolute top-2 right-2 bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm font-arabic">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>المختار الحالي</span>
                </div>
              )}
            </button>
          ))}
        </div>

        <p className="text-xs text-gray-400 font-arabic">
          يُطبَّق القالب المختار على جميع التقارير عند الضغط على "حفظ الإعدادات" أعلاه
        </p>
      </div>

      {/* Lab Code Counter Section */}
      <div className="mt-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-800 font-arabic mb-4">رقم التقرير</h2>
        
        <div className="p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-600 font-arabic mb-1">رقم التقرير الأخير</p>
          <p className="text-3xl font-bold text-blue-600 font-mono">{settings.labCodeCounter - 1 > 0 ? settings.labCodeCounter - 1 : '—'}</p>
        </div>

        <p className="mt-3 text-sm text-gray-500 font-arabic">
          يتم زيادة هذا الرقم تلقائياً عند حفظ أو طباعة تقرير جديد.
        </p>
      </div>
    </div>
  );
};

export default LabSettingsEditor;
