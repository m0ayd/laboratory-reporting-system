import { useState, useEffect } from 'react';
import { ReportDashboard } from './components/dashboard';
import { SettingsPanel } from './components/settings';
import { ArchiveView } from './components/archive';
import { FinanceSection } from './components/finance';
import type { Report } from './types';

type AppView = 'dashboard' | 'settings' | 'archive' | 'finance';

function App() {
  const [currentView, setCurrentView] = useState<AppView>('dashboard');
  const [editingReport, setEditingReport] = useState<Report | undefined>(undefined);
  const [isViewOnly, setIsViewOnly] = useState(false);
  const [uiTheme, setUiTheme] = useState<'light' | 'dark'>('light');

  const applyTheme = (theme: 'light' | 'dark') => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    setUiTheme(theme);
  };

  useEffect(() => {
    const loadTheme = async () => {
      try {
        if (window.electronAPI) {
          const settings = await window.electronAPI.database.getSettings();
          applyTheme(settings.uiTheme || 'light');
        }
      } catch (error) {
        console.error('Failed to load UI theme:', error);
      }
    };

    loadTheme();
  }, []);

  /**
   * Handle editing a report from archive
   */
  const handleEditReport = (report: Report) => {
    setEditingReport(report);
    setIsViewOnly(false);
    setCurrentView('dashboard');
  };

  /**
   * Handle viewing a report (view-only mode)
   */
  const handleViewReport = (report: Report) => {
    setEditingReport(report);
    setIsViewOnly(true);
    setCurrentView('dashboard');
  };

  /**
   * Handle exiting view-only mode
   */
  const handleExitView = () => {
    setEditingReport(undefined);
    setIsViewOnly(false);
    setCurrentView('archive');
  };

  /**
   * Handle report saved - clear editing state
   */
  const handleReportSaved = () => {
    setEditingReport(undefined);
  };

  /**
   * Navigate to dashboard (new report)
   */
  const handleNewReport = () => {
    setEditingReport(undefined);
    setIsViewOnly(false);
    setCurrentView('dashboard');
  };

  if (currentView === 'settings') {
    return <SettingsPanel onBack={() => setCurrentView('dashboard')} onThemeChange={applyTheme} />;
  }

  if (currentView === 'finance') {
    return <FinanceSection onBack={() => setCurrentView('dashboard')} />;
  }

  if (currentView === 'archive') {
    return (
      <ArchiveView
        onBack={() => setCurrentView('dashboard')}
        onEditReport={handleEditReport}
        onViewReport={handleViewReport}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Navigation header with settings and archive buttons - positioned after "Report Dashboard" title */}
      <div className="absolute top-3 left-[200px] z-10 flex gap-2">
        <button
          type="button"
          onClick={() => setCurrentView('settings')}
          className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md"
          title="Settings"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setCurrentView('archive')}
          className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md"
          title="Archive"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setCurrentView('finance')}
          className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md"
          title="Finance"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
        {editingReport && (
          <button
            type="button"
            onClick={handleNewReport}
            className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md"
            title="New Report"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        )}
      </div>
      <ReportDashboard
        initialReport={editingReport}
        onReportSaved={handleReportSaved}
        viewOnly={isViewOnly}
        onExitView={handleExitView}
      />
    </div>
  );
}

export default App;
