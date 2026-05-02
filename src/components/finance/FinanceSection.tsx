/**
 * Finance Section Component
 * 
 * Main container for the Finance module that handles PIN authentication
 * and navigation between finance views. Reads the current finance language
 * from localStorage so all sub-views share the same language preference.
 */

import React, { useState } from 'react';
import { PinEntryDialog } from './PinEntryDialog';
import { FinanceDashboard } from './FinanceDashboard';
import { PriceManagement } from './PriceManagement';
import { FinanceSettings } from './FinanceSettings';
import { FINANCE_STORAGE_KEY, type FinanceLang } from './financeTranslations';

type FinanceView = 'dashboard' | 'prices' | 'settings';

interface FinanceSectionProps {
  onBack: () => void;
}

/** Read the currently saved finance language (used by non-dashboard views) */
function getStoredLang(): FinanceLang {
  try {
    const v = localStorage.getItem(FINANCE_STORAGE_KEY);
    return v === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

export const FinanceSection: React.FC<FinanceSectionProps> = ({ onBack }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentView, setCurrentView] = useState<FinanceView>('dashboard');

  if (!isAuthenticated) {
    return (
      <PinEntryDialog
        onSuccess={() => setIsAuthenticated(true)}
        onCancel={onBack}
        lang={getStoredLang()}
      />
    );
  }

  switch (currentView) {
    case 'prices':
      return (
        <PriceManagement
          onBack={() => setCurrentView('dashboard')}
          lang={getStoredLang()}
        />
      );
    case 'settings':
      return (
        <FinanceSettings
          onBack={() => setCurrentView('dashboard')}
          lang={getStoredLang()}
        />
      );
    default:
      return (
        <FinanceDashboard
          onNavigateToPrices={() => setCurrentView('prices')}
          onNavigateToSettings={() => setCurrentView('settings')}
          onBack={onBack}
        />
      );
  }
};

export default FinanceSection;
