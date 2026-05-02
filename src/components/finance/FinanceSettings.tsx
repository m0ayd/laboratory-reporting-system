/**
 * Finance Settings Component
 * 
 * Settings page for managing PIN and admin override password.
 */

import React, { useState } from 'react';
import { financeT, type FinanceLang } from './financeTranslations';

interface FinanceSettingsProps {
  onBack: () => void;
  lang?: FinanceLang;
}

export const FinanceSettings: React.FC<FinanceSettingsProps> = ({ onBack, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [showChangePinDialog, setShowChangePinDialog] = useState(false);
  const [showChangeAdminDialog, setShowChangeAdminDialog] = useState(false);

  return (
    <div className="h-screen flex flex-col bg-gray-100" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center flex-shrink-0">
        <button
          type="button"
          onClick={onBack}
          className={`p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md ${isRtl ? 'ml-4 rotate-180' : 'mr-4'}`}
          title={t.back}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div>
          <h1 className="text-xl font-semibold text-gray-800">{t.financeSettings}</h1>
          <p className="text-sm text-gray-500">{t.manageSecuritySettings}</p>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* PIN Settings */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className={`text-lg font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.pinSettings}</h2>
            <p className={`text-sm text-gray-600 mb-4 ${isRtl ? 'text-right' : ''}`}>
              {t.pinDescription}
            </p>
            <div className={isRtl ? 'text-right' : ''}>
              <button
                type="button"
                onClick={() => setShowChangePinDialog(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {t.changePIN}
              </button>
            </div>
          </div>

          {/* Admin Override Settings */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className={`text-lg font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.adminOverride}</h2>
            <p className={`text-sm text-gray-600 mb-4 ${isRtl ? 'text-right' : ''}`}>
              {t.adminOverrideDesc}
            </p>
            <div className={isRtl ? 'text-right' : ''}>
              <button
                type="button"
                onClick={() => setShowChangeAdminDialog(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {t.changeAdminPassword}
              </button>
            </div>
          </div>

          {/* Default Credentials Info */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className={`flex items-start gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <svg className="w-5 h-5 text-yellow-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div className={isRtl ? 'text-right' : ''}>
                <h3 className="text-sm font-medium text-yellow-800">{t.defaultCredentials}</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  {t.defaultPIN} <span className="font-mono font-bold">1234</span><br />
                  {t.defaultAdminPassword} <span className="font-mono font-bold">admin123</span>
                </p>
                <p className="text-sm text-yellow-700 mt-2">
                  {t.changeDefaultsForSecurity}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Change PIN Dialog */}
      {showChangePinDialog && (
        <ChangePinDialog lang={lang} onClose={() => setShowChangePinDialog(false)} />
      )}

      {/* Change Admin Password Dialog */}
      {showChangeAdminDialog && (
        <ChangeAdminDialog lang={lang} onClose={() => setShowChangeAdminDialog(false)} />
      )}
    </div>
  );
};

// ============================================
// Change PIN Dialog
// ============================================

interface ChangePinDialogProps {
  onClose: () => void;
  lang?: FinanceLang;
}

const ChangePinDialog: React.FC<ChangePinDialogProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      setError(t.pinMustBe4Digits);
      return;
    }
    if (newPin !== confirmPin) {
      setError(t.pinDoNotMatch);
      return;
    }

    setIsLoading(true);
    try {
      const isValid = await window.electronAPI.finance.verifyPin(currentPin);
      if (!isValid) {
        setError(t.currentPINIncorrect);
        setIsLoading(false);
        return;
      }

      await window.electronAPI.finance.updatePin(newPin);
      setSuccess(true);
      setTimeout(onClose, 1500);
    } catch (err) {
      setError(t.failedToChangePIN);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-800">{t.pinChangedSuccessfully}</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
        <h3 className={`text-lg font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.changePINTitle}</h3>
        
        <div className="space-y-4">
          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.currentPIN}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={currentPin}
              onChange={e => setCurrentPin(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.enterCurrentPIN}
            />
          </div>

          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.newPIN}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.enterNewPIN}
            />
          </div>

          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.confirmNewPIN}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPin}
              onChange={e => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.confirmNewPINPlaceholder}
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm">{error}</p>
          )}

          <div className={`flex gap-3 pt-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              disabled={isLoading}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
              disabled={isLoading}
            >
              {isLoading ? t.saving : t.changePIN}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Change Admin Password Dialog
// ============================================

interface ChangeAdminDialogProps {
  onClose: () => void;
  lang?: FinanceLang;
}

const ChangeAdminDialog: React.FC<ChangeAdminDialogProps> = ({ onClose, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (newPassword.length < 6) {
      setError(t.passwordMin6Chars);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.passwordsDoNotMatch);
      return;
    }

    setIsLoading(true);
    try {
      const isValid = await window.electronAPI.finance.verifyAdminOverride(currentPassword);
      if (!isValid) {
        setError(t.adminPasswordIncorrect);
        setIsLoading(false);
        return;
      }

      await window.electronAPI.finance.updateAdminOverride(newPassword);
      setSuccess(true);
      setTimeout(onClose, 1500);
    } catch (err) {
      setError(t.failedToChangePassword);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-800">{t.passwordChangedSuccessfully}</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
        <h3 className={`text-lg font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.changeAdminPassword}</h3>
        
        <div className="space-y-4">
          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.currentPassword}
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.enterCurrentPassword}
            />
          </div>

          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.newPassword}
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.enterNewPassword}
            />
          </div>

          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.confirmNewPassword}
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.confirmNewPasswordPlaceholder}
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm">{error}</p>
          )}

          <div className={`flex gap-3 pt-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              disabled={isLoading}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
              disabled={isLoading}
            >
              {isLoading ? t.saving : t.changeAdminPassword}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinanceSettings;
