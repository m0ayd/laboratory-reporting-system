/**
 * PIN Entry Dialog Component
 * 
 * Secure PIN entry screen for accessing the Finance section.
 * Includes PIN reset functionality with admin override.
 */

import React, { useState, useRef, useEffect } from 'react';
import { financeT, type FinanceLang } from './financeTranslations';

interface PinEntryDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
  lang?: FinanceLang;
}

export const PinEntryDialog: React.FC<PinEntryDialogProps> = ({ onSuccess, onCancel, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    // Focus first input on mount
    inputRefs.current[0]?.focus();
  }, []);

  const handlePinChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return; // Only allow digits

    const newPin = [...pin];
    newPin[index] = value.slice(-1); // Only take last character
    setPin(newPin);
    setError('');

    // Auto-focus next input
    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all digits entered
    if (newPin.every(d => d !== '') && index === 3) {
      handleSubmit(newPin.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (pinValue?: string) => {
    const pinToVerify = pinValue || pin.join('');
    if (pinToVerify.length !== 4) {
      setError(t.enter4DigitPINError);
      return;
    }

    setIsLoading(true);
    try {
      const isValid = await window.electronAPI.finance.verifyPin(pinToVerify);
      if (isValid) {
        onSuccess();
      } else {
        setError(t.invalidPIN);
        setPin(['', '', '', '']);
        inputRefs.current[0]?.focus();
      }
    } catch (err) {
      setError(t.failedToVerifyPIN);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-800">{t.financeSection}</h2>
          <p className="text-gray-500 mt-1">{t.enter4DigitPIN}</p>
        </div>

        <div className="flex justify-center gap-3 mb-6">
          {pin.map((digit, index) => (
            <input
              key={index}
              ref={el => inputRefs.current[index] = el}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={e => handlePinChange(index, e.target.value)}
              onKeyDown={e => handleKeyDown(index, e)}
              className="w-14 h-14 text-center text-2xl font-bold border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all"
              disabled={isLoading}
            />
          ))}
        </div>

        {error && (
          <p className="text-red-500 text-center text-sm mb-4">{error}</p>
        )}

        <div className={`flex gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            disabled={isLoading}
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400"
            disabled={isLoading || pin.some(d => d === '')}
          >
            {isLoading ? t.verifying : t.enter}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowResetDialog(true)}
          className="w-full mt-4 text-sm text-blue-600 hover:text-blue-800"
        >
          {t.forgotPIN}
        </button>

        {showResetDialog && (
          <PinResetDialog
            lang={lang}
            onClose={() => setShowResetDialog(false)}
            onSuccess={() => {
              setShowResetDialog(false);
              setPin(['', '', '', '']);
              inputRefs.current[0]?.focus();
            }}
          />
        )}
      </div>
    </div>
  );
};

// ============================================
// PIN Reset Dialog
// ============================================

interface PinResetDialogProps {
  onClose: () => void;
  onSuccess: () => void;
  lang?: FinanceLang;
}

const PinResetDialog: React.FC<PinResetDialogProps> = ({ onClose, onSuccess, lang = 'ar' }) => {
  const t = financeT[lang] as typeof financeT.en;
  const isRtl = lang === 'ar';
  const [adminPassword, setAdminPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleReset = async () => {
    if (!adminPassword) {
      setError(t.enterAdminFirst);
      return;
    }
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
      const success = await window.electronAPI.finance.resetPinWithAdmin(adminPassword, newPin);
      if (success) {
        onSuccess();
      } else {
        setError(t.invalidAdminPassword);
      }
    } catch (err) {
      setError(t.failedToResetPIN);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" dir={isRtl ? 'rtl' : 'ltr'}>
        <h3 className={`text-lg font-semibold text-gray-800 mb-4 ${isRtl ? 'text-right' : ''}`}>{t.resetPINTitle}</h3>
        
        <div className="space-y-4">
          <div>
            <label className={`block text-sm font-medium text-gray-700 mb-1 ${isRtl ? 'text-right' : ''}`}>
              {t.adminPassword}
            </label>
            <input
              type="password"
              value={adminPassword}
              onChange={e => setAdminPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
              placeholder={t.enterAdminPassword}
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
              {t.confirmPIN}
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
              onClick={handleReset}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
              disabled={isLoading}
            >
              {isLoading ? t.resetting : t.resetPIN}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PinEntryDialog;
