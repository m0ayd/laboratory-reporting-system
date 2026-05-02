/**
 * SettingsPanel Component
 * 
 * Main settings page with Arabic UI for managing:
 * - Test templates
 * - Logo management
 * - Lab settings
 * - Backup and restore
 * 
 * Requirements: 2.3 - Settings/Admin Panel interface entirely in Arabic
 */

import React, { useState, useEffect } from 'react';
import type { Settings, TestTemplate } from '../../types';
import { TemplateEditor } from './TemplateEditor';
import { LogoManagement } from './LogoManagement';
import { LabSettingsEditor } from './LabSettingsEditor';
import { BackupRestore } from './BackupRestore';
import { UpdateManager } from './UpdateManager';

// Navigation tabs in Arabic
type SettingsTab = 'templates' | 'logo' | 'lab-settings' | 'backup' | 'updates';

interface TabConfig {
  id: SettingsTab;
  label: string;
  icon: React.ReactNode;
  requiresPin?: boolean;
}

const TABS: TabConfig[] = [
  {
    id: 'logo',
    label: 'شعار المعمل',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    id: 'lab-settings',
    label: 'إعدادات المعمل',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id: 'backup',
    label: 'النسخ الاحتياطي',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
      </svg>
    ),
  },
  {
    id: 'updates',
    label: 'التحديثات',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
    ),
  },
  {
    id: 'templates',
    label: 'قوالب التحاليل',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    requiresPin: true,
  },
];

export interface SettingsPanelProps {
  /** Callback to navigate back to dashboard */
  onBack?: () => void;
  onThemeChange?: (theme: 'light' | 'dark') => void;
}

/**
 * SettingsPanel - Main settings page with Arabic interface
 */
export const SettingsPanel: React.FC<SettingsPanelProps> = ({ onBack, onThemeChange }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('lab-settings');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draftSettings, setDraftSettings] = useState<Partial<Settings>>({});
  const [templates, setTemplates] = useState<TestTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  const hasUnsavedChanges = Object.keys(draftSettings).length > 0;
  
  // Navigation intercept state
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [navigationTarget, setNavigationTarget] = useState<{type: 'tab', tab: TabConfig} | {type: 'back'} | null>(null);

  // PIN protection state
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pendingTab, setPendingTab] = useState<SettingsTab | null>(null);
  const [isTemplatesUnlocked, setIsTemplatesUnlocked] = useState(false);
  
  // Default PIN code (can be changed in settings later)
  const ADMIN_PIN = '1234';

  // Load settings and templates
  const loadData = async () => {
    setIsLoading(true);
    try {
      if (window.electronAPI) {
        const [loadedSettings, loadedTemplates] = await Promise.all([
          window.electronAPI.database.getSettings(),
          window.electronAPI.database.getTemplates(),
        ]);
        setSettings(loadedSettings);
        setTemplates(loadedTemplates);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Load settings and templates on mount
  useEffect(() => {
    loadData();
  }, []);

  // Proceed to target after checking PIN or dismissing unsaved dialog
  const proceedToNavigation = (target: {type: 'tab', tab: TabConfig} | {type: 'back'}) => {
    if (target.type === 'tab') {
      const tab = target.tab;
      if (tab.requiresPin && !isTemplatesUnlocked) {
        setPendingTab(tab.id);
        setShowPinDialog(true);
        setPinInput('');
        setPinError('');
      } else {
        setActiveTab(tab.id);
      }
    } else if (target.type === 'back') {
      onBack?.();
    }
  };

  // Intercept navigation if there are unsaved changes
  const handleNavigationAttempt = (target: {type: 'tab', tab: TabConfig} | {type: 'back'}) => {
    if (hasUnsavedChanges) {
      setNavigationTarget(target);
      setShowUnsavedDialog(true);
    } else {
      proceedToNavigation(target);
    }
  };

  // Handle tab click
  const handleTabClick = (tab: TabConfig) => {
    if (activeTab === tab.id) return;
    handleNavigationAttempt({type: 'tab', tab});
  };

  // Handle PIN submission
  const handlePinSubmit = () => {
    if (pinInput === ADMIN_PIN) {
      setIsTemplatesUnlocked(true);
      setShowPinDialog(false);
      if (pendingTab) {
        setActiveTab(pendingTab);
        setPendingTab(null);
      }
      setPinInput('');
      setPinError('');
    } else {
      setPinError('رمز PIN غير صحيح');
    }
  };

  const handleDraftUpdate = (updates: Partial<Settings>) => {
    if (updates.uiTheme) {
      onThemeChange?.(updates.uiTheme);
    }
    setDraftSettings(prev => ({ ...prev, ...updates }));
  };

  // Handle settings update
  const handleSettingsUpdate = async (updatedSettings: Partial<Settings>) => {
    try {
      if (updatedSettings.uiTheme) {
        onThemeChange?.(updatedSettings.uiTheme);
      }
      if (window.electronAPI) {
        await window.electronAPI.database.updateSettings(updatedSettings);
        setSettings(prev => prev ? { ...prev, ...updatedSettings } : null);
      }
    } catch (error) {
      console.error('Failed to update settings:', error);
      throw error;
    }
  };

  // Global save for draft settings
  const handleSaveAll = async () => {
    if (!hasUnsavedChanges || !settings) return;
    setIsSaving(true);
    try {
      if (window.electronAPI) {
        await window.electronAPI.database.updateSettings(draftSettings);
        setSettings(prev => prev ? { ...prev, ...draftSettings } : null);
        setDraftSettings({});
        // Reload data to sync with any direct saves (e.g., backup settings)
        await loadData();
      }
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle template save
  const handleTemplateSave = async (template: TestTemplate) => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.database.saveTemplate(template);
        // Refresh templates list
        const updatedTemplates = await window.electronAPI.database.getTemplates();
        setTemplates(updatedTemplates);
      }
    } catch (error) {
      console.error('Failed to save template:', error);
      throw error;
    }
  };

  // Handle template delete
  const handleTemplateDelete = async (templateId: string) => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.database.deleteTemplate(templateId);
        setTemplates(prev => prev.filter(t => t.id !== templateId));
      }
    } catch (error) {
      console.error('Failed to delete template:', error);
      throw error;
    }
  };

  // Handle force reload templates
  const handleReloadTemplates = async () => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.database.forceReloadTemplates();
        if (result.success) {
          // Refresh templates list
          const updatedTemplates = await window.electronAPI.database.getTemplates();
          setTemplates(updatedTemplates);
          console.log(result.message);
        } else {
          throw new Error(result.message);
        }
      }
    } catch (error) {
      console.error('Failed to reload templates:', error);
      throw error;
    }
  };

  // Render active tab content
  const renderTabContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <svg className="animate-spin h-8 w-8 mx-auto text-blue-600" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="mt-2 text-gray-600 font-arabic">جاري التحميل...</p>
          </div>
        </div>
      );
    }

    switch (activeTab) {
      case 'templates':
        return (
          <TemplateEditor
            templates={templates}
            onSave={handleTemplateSave}
            onDelete={handleTemplateDelete}
            onReloadTemplates={handleReloadTemplates}
          />
        );
      case 'logo':
        return settings ? (
          <LogoManagement
            currentLogoPath={settings.logoPath}
            onLogoChange={(logoPath) => handleSettingsUpdate({ logoPath })}
          />
        ) : null;
      case 'lab-settings':
        return settings ? (
          <LabSettingsEditor
            settings={{ ...settings, ...draftSettings }}
            onUpdateDraft={handleDraftUpdate}
          />
        ) : null;
      case 'backup':
        return settings ? (
          <BackupRestore
            settings={settings}
            onSettingsUpdate={loadData}
          />
        ) : null;
      case 'updates':
        return (
          <UpdateManager
            githubRepoUrl={settings?.githubRepoUrl}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          {onBack && (
            <button
              type="button"
              onClick={() => handleNavigationAttempt({type: 'back'})}
              className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md"
              aria-label="العودة"
            >
              <svg className="w-5 h-5 transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <h1 className="text-xl font-semibold text-gray-800 font-arabic">الإعدادات</h1>
        </div>
        <div className="text-sm text-gray-500 font-arabic">
          معمل الرضوان المتطــور للتحاليل الطبية
        </div>
      </header>

      {/* Main content with sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar navigation */}
        <nav className="w-64 bg-white border-l border-gray-200 flex-shrink-0">
          <ul className="py-4">
            {TABS.map((tab) => (
              <li key={tab.id}>
                <button
                  type="button"
                  onClick={() => handleTabClick(tab)}
                  className={`
                    w-full px-6 py-3 flex items-center gap-3 text-right
                    transition-colors duration-150
                    ${activeTab === tab.id
                      ? 'bg-blue-50 text-blue-700 border-l-4 border-blue-600'
                      : 'text-gray-700 hover:bg-gray-50'
                    }
                  `}
                >
                  <span className={activeTab === tab.id ? 'text-blue-600' : 'text-gray-500'}>
                    {tab.icon}
                  </span>
                  <span className="font-arabic font-medium">{tab.label}</span>
                  {tab.requiresPin && !isTemplatesUnlocked && (
                    <svg className="w-4 h-4 text-gray-400 mr-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Content area with footer */}
        <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
          <main className="flex-1 overflow-auto p-6 pb-20">
            {renderTabContent()}
          </main>
          
          {/* Global Save Action Bar */}
          <div className="bg-white border-t border-gray-200 p-4 shrink-0 flex items-center justify-end shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] gap-3">
            {hasUnsavedChanges && (
              <>
                <span className="text-amber-600 text-sm font-arabic font-medium ml-auto flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  توجد تغييرات غير محفوظة
                </span>
                <button
                  type="button"
                  onClick={() => {
                    // Reset theme to original settings
                    if (settings?.uiTheme) {
                      onThemeChange?.(settings.uiTheme);
                    }
                    setDraftSettings({}); // discard changes
                  }}
                  className="px-4 py-2.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-arabic font-medium"
                >
                  تجاهل التغييرات
                </button>
              </>
            )}
            <button
              type="button"
              disabled={!hasUnsavedChanges || isSaving}
              onClick={handleSaveAll}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:text-gray-500 font-arabic font-medium flex items-center gap-2 transition-all"
            >
              {isSaving ? (
                <>
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  جاري الحفظ...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                  </svg>
                  حفظ الإعدادات
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* PIN Dialog (Skipped replacing to save characters, assuming it stays intact) */}
      {showPinDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-80" dir="rtl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-blue-100 rounded-full">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 font-arabic">رمز الدخول</h3>
            </div>
            <p className="text-sm text-gray-600 font-arabic mb-4">
              أدخل رمز PIN للوصول إلى قوالب التحاليل
            </p>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handlePinSubmit();
              }}
              placeholder="****"
              className="w-full px-4 py-2 border border-gray-300 rounded-md text-center text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            {pinError && (
              <p className="text-sm text-red-600 font-arabic mt-2">{pinError}</p>
            )}
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={handlePinSubmit}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-arabic"
              >
                دخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPinDialog(false);
                  setPendingTab(null);
                  setPinInput('');
                  setPinError('');
                }}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 font-arabic"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Dialog */}
      {showUnsavedDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-[400px] max-w-[90vw]" dir="rtl">
            <div className="flex items-center gap-3 mb-4 text-amber-600">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <h3 className="text-xl font-bold font-arabic">تغييرات غير محفوظة</h3>
            </div>
            
            <p className="text-gray-600 font-arabic mb-6">
              لقد قمت بإجراء تغييرات في الإعدادات لم يتم حفظها. هل ترغب في حفظ التغييرات قبل الانتقال؟
            </p>
            
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  await handleSaveAll();
                  setShowUnsavedDialog(false);
                  if (navigationTarget) proceedToNavigation(navigationTarget);
                }}
                className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-arabic font-medium"
              >
                حفظ التغييرات والانتقال
              </button>
              <button
                type="button"
                onClick={() => {
                  // Reset theme to original settings
                  if (settings?.uiTheme) {
                    onThemeChange?.(settings.uiTheme);
                  }
                  setDraftSettings({}); // discard changes
                  setShowUnsavedDialog(false);
                  if (navigationTarget) proceedToNavigation(navigationTarget);
                }}
                className="w-full px-4 py-2.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 font-arabic font-medium"
              >
                تجاهل التغييرات والانتقال
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUnsavedDialog(false);
                  setNavigationTarget(null);
                }}
                className="w-full px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-arabic font-medium mt-1"
              >
                إلغاء والبقاء في هذه الصفحة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPanel;
