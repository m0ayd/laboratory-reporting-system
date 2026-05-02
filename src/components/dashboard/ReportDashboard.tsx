/**
 * ReportDashboard Component
 * 
 * Main 3-panel dashboard layout for creating reports.
 * Left panel: Test Selection
 * Middle panel: Patient Info + Input Fields
 * Right panel: Live A4 Preview
 * 
 * Requirements: 4.1, 5.4, 7.4
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  TestTemplate,
  PatientInfo,
  SelectedTest,
  ReportField,
  Settings,
  PrintPage,
  Report,
} from '../../types';
import { TestSelectionPanel } from './TestSelectionPanel';
import { InputFieldsPanel } from './InputFieldsPanel';
import { PatientInfoForm } from './PatientInfoForm';
import { LivePreviewPanel } from './LivePreviewPanel';
import { EmptyFieldWarning, getEmptyPatientFields, hasEmptyPatientFields } from './EmptyFieldWarning';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { PaymentModal } from '../finance/PaymentModal';
import { calculatePages, generatePrintHTML } from '../../services/printEngine';
import { getApplicableRange, isAbnormal } from '../../services/referenceRangeEngine';
import { evaluate } from '../../services/formulaEngine';
import type { PaymentData, TestForPayment } from '../../types/finance';

// Default patient info
const DEFAULT_PATIENT_INFO: PatientInfo = {
  name: '',
  sex: 'male',
  age: 0,
  ageUnit: 'years',
  referredBy: '',
};

// Default settings (used when settings can't be loaded)
const DEFAULT_SETTINGS: Settings = {
  labName: 'معمل الرضوان المتطــور للتحاليل الطبية',
  labNameEnglish: 'Al-Radwan Advanced Laboratory',
  specialistInfo: 'Medical Laboratory',
  address: 'سوق البرقيق شمال المستشفى',
  phone: '0122188540',
  email: '',
  labCodeCounter: 1,
};

// Minimum panel widths in pixels
const MIN_LEFT_PANEL_WIDTH = 200;
const MIN_MIDDLE_PANEL_WIDTH = 300;
const MIN_RIGHT_PANEL_WIDTH = 300;

export interface ReportDashboardProps {
  /** Initial report to edit (optional) */
  initialReport?: Report;
  /** Callback when report is saved */
  onReportSaved?: (report: Report) => void;
  /** View-only mode - shows only preview panel */
  viewOnly?: boolean;
  /** Callback to exit view mode */
  onExitView?: () => void;
}

/**
 * ReportDashboard - Main 3-panel dashboard for report creation
 */
export const ReportDashboard: React.FC<ReportDashboardProps> = ({
  initialReport,
  onReportSaved,
  viewOnly = false,
  onExitView,
}) => {
  // ============================================
  // State
  // ============================================
  
  // Templates and settings from database
  const [templates, setTemplates] = useState<TestTemplate[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [labCode, setLabCode] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  
  // Selected tests and their field data
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const [selectedTests, setSelectedTests] = useState<SelectedTest[]>([]);
  
  // Patient information
  const [patientInfo, setPatientInfo] = useState<PatientInfo>(DEFAULT_PATIENT_INFO);
  const [testDate, setTestDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // Panel widths for resizable layout
  const [leftPanelWidth, setLeftPanelWidth] = useState(280);
  const [rightPanelWidth, setRightPanelWidth] = useState(420);
  
  // Warning dialog state
  const [warningState, setWarningState] = useState<{
    isOpen: boolean;
    action: 'save' | 'print';
    emptyFields: string[];
  }>({ isOpen: false, action: 'save', emptyFields: [] });
  
  // Saving/printing state
  const [isSaving, setIsSaving] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  
  // Report ID for editing existing reports
  const [reportId, setReportId] = useState<string>('');
  
  // Alert dialog state
  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({ isOpen: false, title: '', message: '' });
  
  // Clear confirmation dialog state
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  
  // Lab code validation error
  const [labCodeError, setLabCodeError] = useState<string>('');
  
  // Payment modal state
  const [paymentModal, setPaymentModal] = useState<{
    isOpen: boolean;
    action: 'save' | 'print';
    tests: TestForPayment[];
  }>({ isOpen: false, action: 'save', tests: [] });
  
  // Refs for resize handling
  const containerRef = useRef<HTMLDivElement>(null);
  const isResizingLeft = useRef(false);
  const isResizingRight = useRef(false);

  // ============================================
  // Form Data Persistence (localStorage)
  // ============================================
  
  const STORAGE_KEY = 'reportDashboard_formData';
  
  // Save form data to localStorage
  const saveFormData = useCallback(() => {
    if (viewOnly || initialReport) return; // Don't save in view mode or when editing
    
    const formData = {
      patientInfo,
      testDate,
      selectedTestIds,
      selectedTests: selectedTests.map(st => ({
        templateId: st.templateId,
        fields: st.fields,
      })),
    };
    
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(formData));
    } catch (error) {
      console.error('Failed to save form data:', error);
    }
  }, [patientInfo, testDate, selectedTestIds, selectedTests, viewOnly, initialReport]);
  
  // Load form data from localStorage
  const loadFormData = useCallback(() => {
    if (viewOnly || initialReport) return; // Don't load in view mode or when editing
    
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const formData = JSON.parse(saved);
        
        // Restore patient info
        if (formData.patientInfo) {
          setPatientInfo(formData.patientInfo);
        }
        
        // Restore test date
        if (formData.testDate) {
          setTestDate(formData.testDate);
        }
        
        // Restore selected tests (need to wait for templates to load)
        if (formData.selectedTestIds && formData.selectedTests && templates.length > 0) {
          setSelectedTestIds(formData.selectedTestIds);
          
          // Reconstruct selected tests with templates
          const reconstructedTests: SelectedTest[] = formData.selectedTests
            .map((savedTest: { templateId: string; fields: ReportField[] }) => {
              const template = templates.find(t => t.id === savedTest.templateId);
              if (!template) return null;
              return {
                templateId: savedTest.templateId,
                template,
                fields: savedTest.fields,
              };
            })
            .filter(Boolean) as SelectedTest[];
          
          setSelectedTests(reconstructedTests);
        }
      }
    } catch (error) {
      console.error('Failed to load form data:', error);
    }
  }, [viewOnly, initialReport, templates]);
  
  // Clear saved form data
  const clearFormData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear form data:', error);
    }
  }, []);
  
  // Save form data when it changes (debounced effect)
  useEffect(() => {
    if (!isLoading && !viewOnly && !initialReport) {
      const timeoutId = setTimeout(saveFormData, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [patientInfo, testDate, selectedTestIds, selectedTests, isLoading, viewOnly, initialReport, saveFormData]);
  
  // Load form data after templates are loaded
  useEffect(() => {
    if (!isLoading && templates.length > 0 && !initialReport && !viewOnly) {
      loadFormData();
    }
  }, [isLoading, templates.length, initialReport, viewOnly, loadFormData]);

  // ============================================
  // Load initial data
  // ============================================
  
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        if (window.electronAPI) {
          // Load templates
          const loadedTemplates = await window.electronAPI.database.getTemplates();
          setTemplates(loadedTemplates);
          
          // Sync template names with price list for finance tracking
          if (window.electronAPI.finance) {
            try {
              const templateNames = loadedTemplates.map(t => t.name);
              await window.electronAPI.finance.syncTemplatePrices(templateNames);
            } catch (err) {
              console.error('Failed to sync template prices:', err);
            }
          }
          
          // Load settings
          const loadedSettings = await window.electronAPI.database.getSettings();
          
          // Convert logo path to base64 for display
          if (loadedSettings.logoPath && window.electronAPI.file) {
            try {
              const logoBase64 = await window.electronAPI.file.readLogoBase64(loadedSettings.logoPath);
              if (logoBase64) {
                loadedSettings.logoPath = logoBase64;
              }
            } catch (err) {
              console.error('Failed to load logo:', err);
            }
          }
          
          setSettings(loadedSettings);
          
          // Get next lab code
          const nextLabCode = await window.electronAPI.database.getNextLabCode();
          setLabCode(nextLabCode);
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    
    loadData();
  }, []);

  // Load initial report if provided (for editing)
  useEffect(() => {
    if (initialReport && templates.length > 0) {
      setReportId(initialReport.id);
      setLabCode(initialReport.labCode);
      setPatientInfo(initialReport.patientInfo);
      setTestDate(initialReport.testDate);
      
      // Reconstruct selected tests from report
      const testIds = initialReport.tests.map(t => t.templateId);
      setSelectedTestIds(testIds);
      
      // Map report tests to selected tests
      const selected: SelectedTest[] = initialReport.tests.map(reportTest => {
        const template = templates.find(t => t.id === reportTest.templateId);
        return {
          templateId: reportTest.templateId,
          template: template || {
            id: reportTest.templateId,
            name: reportTest.templateName,
            category: reportTest.category,
            isComplex: false,
            fields: [],
            createdAt: '',
            updatedAt: '',
          },
          fields: reportTest.fields,
        };
      });
      setSelectedTests(selected);
    } else if (!initialReport) {
      // Reset state when no initial report (new report mode)
      setReportId('');
      setSelectedTestIds([]);
      setSelectedTests([]);
      setPatientInfo(DEFAULT_PATIENT_INFO);
      setTestDate(new Date().toISOString().split('T')[0]);
      
      // Reload next lab code for new reports
      if (window.electronAPI) {
        window.electronAPI.database.getNextLabCode().then(setLabCode).catch(console.error);
      }
    }
  }, [initialReport, templates]);

  // ============================================
  // Test Selection Handling
  // ============================================
  
  /**
   * Creates initial report fields for a template
   */
  const createInitialFields = useCallback((template: TestTemplate): ReportField[] => {
    const fields: ReportField[] = [];
    for (const field of template.fields) {
      // For table fields with tableRows (new builder system), create one ReportField per row
      if (field.type === 'table' && field.tableRows && field.tableRows.length > 0) {
        for (const row of field.tableRows) {
          const syntheticField = { ...field, referenceRanges: row.referenceRanges };
          const range = getApplicableRange(syntheticField, patientInfo.sex, patientInfo.age, patientInfo.ageUnit);
          fields.push({
            fieldId: `${field.id}_${row.id}`,
            fieldName: row.parameter,
            value: '',
            calculatedValue: undefined,
            isOverridden: false,
            unit: row.unit,
            referenceRange: range?.displayText ?? row.referenceRanges[0]?.displayText,
            isAbnormal: false,
            abnormalDirection: undefined,
            sectionId: field.id, // group rows under the table field id
          });
        }
        continue;
      }
      // Legacy fields
      const range = getApplicableRange(field, patientInfo.sex, patientInfo.age, patientInfo.ageUnit);
      fields.push({
        fieldId: field.id,
        fieldName: field.name,
        value: '',
        calculatedValue: undefined,
        isOverridden: false,
        unit: field.unit,
        referenceRange: range?.displayText,
        isAbnormal: false,
        abnormalDirection: undefined,
        sectionId: field.sectionId,
      });
    }
    return fields;
  }, [patientInfo]);

  /**
   * Handle test toggle (select/deselect)
   */
  const handleTestToggle = useCallback((templateId: string) => {
    setSelectedTestIds(prev => {
      const isSelected = prev.includes(templateId);
      if (isSelected) {
        // Remove test
        setSelectedTests(current => current.filter(t => t.templateId !== templateId));
        return prev.filter(id => id !== templateId);
      } else {
        // Add test (prevent duplicates)
        if (prev.includes(templateId)) return prev;
        
        const template = templates.find(t => t.id === templateId);
        if (template) {
          const newSelectedTest: SelectedTest = {
            templateId,
            template,
            fields: createInitialFields(template),
          };
          setSelectedTests(current => {
            // Prevent duplicate in selectedTests as well
            if (current.some(t => t.templateId === templateId)) return current;
            return [...current, newSelectedTest];
          });
        }
        return [...prev, templateId];
      }
    });
  }, [templates, createInitialFields]);

  // ============================================
  // Field Value Handling
  // ============================================
  
  /**
   * Update field value and recalculate abnormal status
   */
  const handleFieldChange = useCallback((testId: string, fieldId: string, value: string) => {
    setSelectedTests(prev => prev.map(test => {
      if (test.templateId !== testId) return test;
      
      const updatedFields = test.fields.map(field => {
        if (field.fieldId !== fieldId) return field;
        
        // Find template field for reference range
        const templateField = test.template.fields.find(f => f.id === fieldId);
        const range = templateField 
          ? getApplicableRange(templateField, patientInfo.sex, patientInfo.age, patientInfo.ageUnit)
          : null;
        
        // Check if value is abnormal
        const abnormalResult = isAbnormal(value, range);
        
        return {
          ...field,
          value,
          isOverridden: false,
          isAbnormal: abnormalResult.isAbnormal,
          abnormalDirection: abnormalResult.direction,
        };
      });
      
      // Recalculate formula fields
      const finalFields = recalculateFormulas(updatedFields, test.template);
      
      return { ...test, fields: finalFields };
    }));
  }, [patientInfo]);

  /**
   * Handle formula override (user manually entered a different value)
   */
  const handleFormulaOverride = useCallback((testId: string, fieldId: string, value: string) => {
    setSelectedTests(prev => prev.map(test => {
      if (test.templateId !== testId) return test;
      
      const updatedFields = test.fields.map(field => {
        if (field.fieldId !== fieldId) return field;
        
        // Find template field for reference range
        const templateField = test.template.fields.find(f => f.id === fieldId);
        const range = templateField 
          ? getApplicableRange(templateField, patientInfo.sex, patientInfo.age, patientInfo.ageUnit)
          : null;
        
        // Check if value is abnormal
        const abnormalResult = isAbnormal(value, range);
        
        return {
          ...field,
          value,
          isOverridden: true,
          isAbnormal: abnormalResult.isAbnormal,
          abnormalDirection: abnormalResult.direction,
        };
      });
      
      return { ...test, fields: updatedFields };
    }));
  }, [patientInfo]);

  /**
   * Recalculate formula fields based on current values
   */
  const recalculateFormulas = (fields: ReportField[], template: TestTemplate): ReportField[] => {
    const fieldValues: Record<string, string> = {};
    fields.forEach(f => {
      fieldValues[f.fieldName] = f.value;
    });
    
    return fields.map(field => {
      if (field.isOverridden) return field;
      
      const templateField = template.fields.find(f => f.id === field.fieldId);
      if (!templateField?.formula) return field;
      
      const result = evaluate(templateField.formula, fieldValues);
      if (result.success && result.roundedValue) {
        const range = getApplicableRange(templateField, patientInfo.sex, patientInfo.age, patientInfo.ageUnit);
        const abnormalResult = isAbnormal(result.roundedValue, range);
        
        return {
          ...field,
          calculatedValue: result.roundedValue,
          isAbnormal: abnormalResult.isAbnormal,
          abnormalDirection: abnormalResult.direction,
        };
      }
      
      return field;
    });
  };

  // ============================================
  // Patient Info Handling
  // ============================================
  
  const handlePatientInfoChange = useCallback((info: Partial<PatientInfo>) => {
    setPatientInfo(prev => ({ ...prev, ...info }));
  }, []);

  const handleTestDateChange = useCallback((date: string) => {
    setTestDate(date);
  }, []);

  /**
   * Handle lab code change with validation
   */
  const handleLabCodeChange = useCallback(async (newLabCode: number) => {
    if (!window.electronAPI) return;
    
    // Clear previous error
    setLabCodeError('');
    
    // Check if the lab code is already taken
    try {
      const isTaken = await window.electronAPI.database.isLabCodeTaken(newLabCode, reportId || undefined);
      
      if (isTaken) {
        setLabCodeError('هذا الرقم مستخدم بالفعل في تقرير آخر');
      } else {
        setLabCode(newLabCode);
      }
    } catch (error) {
      console.error('Failed to check lab code:', error);
      setLabCodeError('خطأ في التحقق من الرقم');
    }
  }, [reportId]);

  // ============================================
  // Calculate Print Pages
  // ============================================
  
  /**
   * Returns true if a test has at least one non-empty field value.
   * Tests with all empty fields are considered "not performed" and excluded.
   */
  const isTestFilled = useCallback((test: SelectedTest): boolean => {
    return test.fields.some(f => f.value.trim() !== '');
  }, []);
  
  const printPages = useMemo((): PrintPage[] => {
    if (selectedTests.length === 0) return [];
    
    // Only include tests that have some data filled in for the Live Preview/Print output
    const filledTests = selectedTests.filter(isTestFilled);
    
    const report: Report = {
      id: reportId || '',
      labCode,
      patientInfo,
      testDate,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tests: filledTests.map(st => ({
        templateId: st.templateId,
        templateName: st.template.name,
        category: st.template.category,
        fields: st.fields,
      })),
    };
    
    return calculatePages(report, filledTests, settings);
  }, [selectedTests, labCode, patientInfo, testDate, settings, reportId, isTestFilled]);

  // ============================================
  // Save and Print Actions
  // ============================================
  
  /**
   * Build report object from current state
   */
  const buildReport = useCallback((): Report => {
    const now = new Date().toISOString();
    return {
      id: reportId || crypto.randomUUID(),
      labCode,
      patientInfo,
      testDate,
      createdAt: reportId ? (initialReport?.createdAt || now) : now,
      updatedAt: now,
      tests: selectedTests.map(st => ({
        templateId: st.templateId,
        templateName: st.template.name,
        category: st.template.category,
        fields: st.fields,
      })),
    };
  }, [reportId, labCode, patientInfo, testDate, selectedTests, initialReport]);


  /** Reset to blank state for a new report (called after save/print) */
  const resetForNewReport = useCallback(async () => {
    setPatientInfo(DEFAULT_PATIENT_INFO);
    setTestDate(new Date().toISOString().split('T')[0]);
    setSelectedTestIds([]);
    setSelectedTests([]);
    setReportId('');
    clearFormData();
    // labCode is already updated by incrementLabCode() inside executeSave/executePrint
    // No need to fetch it again — it's already set in state
  }, [clearFormData]);

  /**
   * Execute save action with payment data — saves to archive + PDF file
   */
  const executeSave = useCallback(async (paymentData?: PaymentData) => {
    if (!window.electronAPI) return;
    
    setIsSaving(true);
    try {
      // For new reports, get a fresh lab code directly from DB to avoid stale state
      let currentLabCode = labCode;
      if (!reportId) {
        currentLabCode = await window.electronAPI.database.getNextLabCode();
        setLabCode(currentLabCode);
      }

      const report = buildReport();
      // Ensure the report uses the fresh lab code
      const reportWithFreshCode = reportId ? report : { ...report, labCode: currentLabCode };

      let savedReportId = reportId;
      
      if (reportId) {
        await window.electronAPI.database.updateReport(reportWithFreshCode);
      } else {
        savedReportId = await window.electronAPI.database.saveReport(reportWithFreshCode);
        const newLabCode = await window.electronAPI.database.incrementLabCode();
        setReportId(savedReportId);
        setLabCode(newLabCode);
      }
      
      // Log finance transactions for new reports — only filled tests
      if (savedReportId && window.electronAPI.finance && !reportId) {
        try {
          const testsWithPrices = await Promise.all(
            selectedTests.filter(isTestFilled).map(async (test) => {
              const price = await window.electronAPI.finance.getTestPrice(test.template.name);
              return { testName: test.template.name, price: price || 0, hasMissingPrice: price === 0 };
            })
          );
          await window.electronAPI.finance.createTransactionsForReport(
            savedReportId, reportWithFreshCode.labCode, reportWithFreshCode.patientInfo.name || 'Unknown',
            testsWithPrices, paymentData
          );
        } catch (financeError) {
          console.error('Failed to log finance transaction:', financeError);
        }
      }

      // Save as PDF
      const freshSettings = await window.electronAPI.database.getSettings();
      let pdfSavePath = freshSettings.pdfSavePath;

      // If no path configured, ask user to pick a folder
      if (!pdfSavePath && window.electronAPI.selectPdfFolder) {
        pdfSavePath = (await window.electronAPI.selectPdfFolder()) ?? undefined;
        // Persist the chosen path for next time
        if (pdfSavePath) {
          await window.electronAPI.database.updateSettings({ pdfSavePath });
        }
      }

      if (pdfSavePath && window.electronAPI.savePDF) {
        try {
          const printDate = new Date().toISOString();
          const pagesWithDate = printPages.map(page => ({
            ...page, footer: { ...page.footer, printDate },
          }));
          const html = generatePrintHTML(pagesWithDate, settings.reportTheme);
          const patientName = reportWithFreshCode.patientInfo.name?.replace(/[^\u0600-\u06FF\w]/g, '_') || 'patient';
          const fileName = `${reportWithFreshCode.labCode}_${patientName}_${new Date().toISOString().split('T')[0]}`;
          const result = await window.electronAPI.savePDF(html, fileName, pdfSavePath);
          if (!result.success) {
            console.warn('PDF save failed:', result.error);
            setAlertDialog({ isOpen: true, title: 'تنبيه', message: `تم حفظ التقرير في الأرشيف لكن فشل حفظ PDF:\n${result.error}` });
          }
        } catch (pdfError) {
          console.warn('PDF save error:', pdfError);
        }
      }
      
      clearFormData();
      onReportSaved?.(reportWithFreshCode);

      // Reset for new report (only when not editing an existing report)
      if (!reportId) {
        await resetForNewReport();
      }
    } catch (error) {
      console.error('Failed to save report:', error);
      setAlertDialog({ isOpen: true, title: 'خطأ', message: 'فشل في حفظ التقرير. يرجى المحاولة مرة أخرى.' });
    } finally {
      setIsSaving(false);
    }
  }, [buildReport, reportId, onReportSaved, clearFormData, selectedTests, printPages, resetForNewReport, isTestFilled]);

  /**
   * Execute print action with payment data
   */
  const executePrint = useCallback(async (paymentData?: PaymentData) => {
    if (!window.electronAPI) {
      console.error('Electron API not available');
      return;
    }
    
    setIsPrinting(true);
    try {
      const printDate = new Date().toISOString();
      const isNewReport = !reportId;

      // For new reports, get a fresh lab code directly from DB to avoid stale state
      let currentLabCode = labCode;
      if (!reportId) {
        currentLabCode = await window.electronAPI.database.getNextLabCode();
        setLabCode(currentLabCode);
      }

      const report = { ...buildReport(), labCode: currentLabCode, printDate };
      
      // Save report first if not already saved
      let savedReportId = reportId;
      if (!reportId) {
        savedReportId = await window.electronAPI.database.saveReport(report);
        const newLabCode = await window.electronAPI.database.incrementLabCode();
        setReportId(savedReportId);
        setLabCode(newLabCode);
      } else {
        await window.electronAPI.database.updateReport(report);
      }
      
      // Log transactions for finance tracking (only for new reports, only filled tests)
      if (savedReportId && window.electronAPI.finance && isNewReport) {
        try {
          // Get prices for each test and create transactions
          const testsWithPrices = await Promise.all(
            selectedTests.filter(isTestFilled).map(async (test) => {
              const price = await window.electronAPI.finance.getTestPrice(test.template.name);
              return {
                testName: test.template.name,
                price: price || 0,
                hasMissingPrice: price === 0,
              };
            })
          );
          
          await window.electronAPI.finance.createTransactionsForReport(
            savedReportId,
            report.labCode,
            report.patientInfo.name || 'Unknown',
            testsWithPrices,
            paymentData
          );
        } catch (financeError) {
          console.error('Failed to log finance transaction:', financeError);
          // Don't block printing if finance logging fails
        }
      }
      
      // Generate print HTML and print
      const pagesWithPrintDate = printPages.map(page => ({
        ...page,
        footer: { ...page.footer, printDate },
      }));
      const html = generatePrintHTML(pagesWithPrintDate, settings.reportTheme);
      await window.electronAPI.print(html);
      
      // Clear saved form data after successful print
      clearFormData();
      
      onReportSaved?.(report);

      // Reset for new report (only when not editing an existing report)
      if (isNewReport) {
        await resetForNewReport();
      }
    } catch (error) {
      console.error('Failed to print report:', error);
      setAlertDialog({
        isOpen: true,
        title: 'خطأ',
        message: 'فشل في طباعة التقرير. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setIsPrinting(false);
    }
  }, [buildReport, reportId, printPages, onReportSaved, selectedTests, clearFormData, resetForNewReport, isTestFilled]);

  /**
   * Prepare tests for payment modal — only filled tests
   */
  const prepareTestsForPayment = useCallback(async (): Promise<TestForPayment[]> => {
    if (!window.electronAPI?.finance) return [];
    
    const filledTests = selectedTests.filter(isTestFilled);
    const testsWithPrices = await Promise.all(
      filledTests.map(async (test) => {
        const price = await window.electronAPI.finance.getTestPrice(test.template.name);
        return {
          name: test.template.name,
          price: price || 0,
          hasMissingPrice: price === 0,
        };
      })
    );
    
    return testsWithPrices;
  }, [selectedTests, isTestFilled]);

  /**
   * Handle save button click - show payment modal first
   */
  const handleSave = useCallback(async () => {
    if (selectedTests.length === 0) {
      setAlertDialog({
        isOpen: true,
        title: 'تنبيه',
        message: 'يرجى اختيار تحليل واحد على الأقل قبل الحفظ.',
      });
      return;
    }
    
    // Check for lab code error
    if (labCodeError) {
      setAlertDialog({
        isOpen: true,
        title: 'خطأ في رقم التحليل',
        message: labCodeError,
      });
      return;
    }
    
    if (hasEmptyPatientFields(patientInfo)) {
      setWarningState({
        isOpen: true,
        action: 'save',
        emptyFields: getEmptyPatientFields(patientInfo),
      });
    } else {
      // Show payment modal
      const tests = await prepareTestsForPayment();
      setPaymentModal({
        isOpen: true,
        action: 'save',
        tests,
      });
    }
  }, [selectedTests, patientInfo, labCodeError, prepareTestsForPayment]);

  /**
   * Handle print button click - show payment modal first
   */
  const handlePrint = useCallback(async () => {
    if (selectedTests.length === 0) {
      setAlertDialog({
        isOpen: true,
        title: 'تنبيه',
        message: 'يرجى اختيار تحليل واحد على الأقل قبل الطباعة.',
      });
      return;
    }
    
    // Check for lab code error
    if (labCodeError) {
      setAlertDialog({
        isOpen: true,
        title: 'خطأ في رقم التحليل',
        message: labCodeError,
      });
      return;
    }
    
    if (hasEmptyPatientFields(patientInfo)) {
      setWarningState({
        isOpen: true,
        action: 'print',
        emptyFields: getEmptyPatientFields(patientInfo),
      });
    } else {
      // Show payment modal
      const tests = await prepareTestsForPayment();
      setPaymentModal({
        isOpen: true,
        action: 'print',
        tests,
      });
    }
  }, [selectedTests, patientInfo, labCodeError, prepareTestsForPayment]);

  // Keyboard shortcuts: Ctrl+S = Save PDF, Ctrl+P = Print
  useEffect(() => {
    if (viewOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (!isSaving && !isPrinting && selectedTests.length > 0) handleSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        if (!isSaving && !isPrinting && selectedTests.length > 0) handlePrint();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [viewOnly, isSaving, isPrinting, selectedTests.length, handleSave, handlePrint]);

  /**
   * Handle warning dialog proceed - show payment modal after warning
   */
  const handleWarningProceed = useCallback(async () => {
    const tests = await prepareTestsForPayment();
    setPaymentModal({
      isOpen: true,
      action: warningState.action,
      tests,
    });
  }, [warningState.action, prepareTestsForPayment]);

  /**
   * Handle payment modal confirm
   */
  const handlePaymentConfirm = useCallback((paymentData: PaymentData) => {
    setPaymentModal(prev => ({ ...prev, isOpen: false }));
    
    if (paymentModal.action === 'save') {
      executeSave(paymentData);
    } else {
      executePrint(paymentData);
    }
  }, [paymentModal.action, executeSave, executePrint]);

  /**
   * Handle payment modal cancel
   */
  const handlePaymentCancel = useCallback(() => {
    setPaymentModal(prev => ({ ...prev, isOpen: false }));
  }, []);

  /**
   * Close warning dialog
   */
  const handleWarningClose = useCallback(() => {
    setWarningState(prev => ({ ...prev, isOpen: false }));
  }, []);

  /**
   * Clear all form fields and reset to initial state
   */
  const handleClear = useCallback(async () => {
    // Reset patient info
    setPatientInfo(DEFAULT_PATIENT_INFO);
    setTestDate(new Date().toISOString().split('T')[0]);
    
    // Clear selected tests
    setSelectedTestIds([]);
    setSelectedTests([]);
    
    // Reset report ID (new report mode)
    setReportId('');
    
    // Clear saved form data from localStorage
    clearFormData();
    
    // Get next lab code for new report
    if (window.electronAPI) {
      try {
        const nextLabCode = await window.electronAPI.database.getNextLabCode();
        setLabCode(nextLabCode);
      } catch (error) {
        console.error('Failed to get next lab code:', error);
      }
    }
    
    // Close confirmation dialog
    setShowClearConfirm(false);
  }, [clearFormData]);

  // ============================================
  // Category Order Handling
  // ============================================
  
  /**
   * Handle category order change from drag-and-drop
   */
  const handleCategoryOrderChange = useCallback(async (newOrder: string[]) => {
    if (!window.electronAPI) return;
    
    try {
      await window.electronAPI.database.updateSettings({ categoryOrder: newOrder });
      setSettings(prev => ({ ...prev, categoryOrder: newOrder }));
    } catch (error) {
      console.error('Failed to save category order:', error);
    }
  }, []);

  // ============================================
  // Panel Resize Handling
  // ============================================
  
  const handleMouseDown = useCallback((panel: 'left' | 'right') => {
    if (panel === 'left') {
      isResizingLeft.current = true;
    } else {
      isResizingRight.current = true;
    }
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      
      const containerRect = containerRef.current.getBoundingClientRect();
      
      if (isResizingLeft.current) {
        const newWidth = e.clientX - containerRect.left;
        if (newWidth >= MIN_LEFT_PANEL_WIDTH && newWidth <= containerRect.width - MIN_MIDDLE_PANEL_WIDTH - MIN_RIGHT_PANEL_WIDTH - 8) {
          setLeftPanelWidth(newWidth);
        }
      }
      
      if (isResizingRight.current) {
        const newWidth = containerRect.right - e.clientX;
        if (newWidth >= MIN_RIGHT_PANEL_WIDTH && newWidth <= containerRect.width - MIN_LEFT_PANEL_WIDTH - MIN_MIDDLE_PANEL_WIDTH - 8) {
          setRightPanelWidth(newWidth);
        }
      }
    };

    const handleMouseUp = () => {
      isResizingLeft.current = false;
      isResizingRight.current = false;
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // ============================================
  // Render
  // ============================================
  
  // View-only mode - show only preview panel with back button
  if (viewOnly) {
    return (
      <div className="h-screen flex flex-col bg-gray-100">
        {/* Header with back button */}
        <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onExitView}
              className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md"
              title="Back to Archive"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-semibold text-gray-800">View Report</h1>
              <p className="text-sm text-gray-500">
                Lab Code: <span className="font-mono font-semibold text-blue-600">{labCode}</span>
                {patientInfo.name && <span className="ml-3">Patient: {patientInfo.name}</span>}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => executePrint()}
            disabled={isPrinting}
            className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isPrinting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Printing...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print
              </>
            )}
          </button>
        </header>

        {/* Full-width Preview Panel */}
        <div className="flex-1 overflow-hidden">
          <LivePreviewPanel
            pages={printPages}
            scale={0.7}
            labCode={labCode}
            testDate={testDate}
            isLoading={isLoading}
            settings={settings}
          />
        </div>
      </div>
    );
  }
  
  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header with actions */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-xl font-semibold text-gray-800">Report Dashboard</h1>
          <p className="text-sm text-gray-500">
            Lab Code: <span className="font-mono font-semibold text-blue-600">{labCode}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            disabled={isSaving || isPrinting || (selectedTests.length === 0 && !patientInfo.name)}
            className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
            title="Clear all fields"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Clear
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isPrinting || selectedTests.length === 0}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isSaving ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Saving...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                Save PDF
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={isSaving || isPrinting || selectedTests.length === 0}
            className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isPrinting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Printing...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print
              </>
            )}
          </button>
        </div>
      </header>

      {/* 3-Panel Layout */}
      <div ref={containerRef} className="flex-1 flex overflow-hidden">
        {/* Left Panel - Test Selection */}
        <div style={{ width: leftPanelWidth }} className="flex-shrink-0 overflow-hidden">
          <TestSelectionPanel
            templates={templates}
            selectedTests={selectedTestIds}
            onTestToggle={handleTestToggle}
            isLoading={isLoading}
            categoryOrder={settings.categoryOrder}
            onCategoryOrderChange={handleCategoryOrderChange}
          />
        </div>

        {/* Left Resize Handle */}
        <div
          className="w-1 bg-gray-300 hover:bg-blue-400 cursor-col-resize flex-shrink-0"
          onMouseDown={() => handleMouseDown('left')}
        />

        {/* Middle Panel - Patient Info + Input Fields (single scroll) */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <div className="flex-1 overflow-y-auto">
            <div className="p-4 bg-white">
              <PatientInfoForm
                patientInfo={patientInfo}
                onPatientInfoChange={handlePatientInfoChange}
                labCode={labCode}
                onLabCodeChange={handleLabCodeChange}
                testDate={testDate}
                onTestDateChange={handleTestDateChange}
                labCodeError={labCodeError}
              />
            </div>
            <InputFieldsPanel
              selectedTests={selectedTests}
              onFieldChange={handleFieldChange}
              onFormulaOverride={handleFormulaOverride}
              patientInfo={patientInfo}
              isLoading={isLoading}
            />
          </div>
        </div>

        {/* Right Resize Handle */}
        <div
          className="w-1 bg-gray-300 hover:bg-blue-400 cursor-col-resize flex-shrink-0"
          onMouseDown={() => handleMouseDown('right')}
        />

        {/* Right Panel - Live Preview */}
        <div style={{ width: rightPanelWidth }} className="flex-shrink-0 overflow-hidden">
          <LivePreviewPanel
            pages={printPages}
            scale={0.45}
            labCode={labCode}
            testDate={testDate}
            isLoading={isLoading}
            settings={settings}
          />
        </div>
      </div>

      {/* Empty Field Warning Dialog */}
      <EmptyFieldWarning
        isOpen={warningState.isOpen}
        onClose={handleWarningClose}
        onProceed={handleWarningProceed}
        action={warningState.action}
        emptyFields={warningState.emptyFields}
      />

      {/* Alert Dialog */}
      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={alertDialog.title}
        message={alertDialog.message}
        confirmText="حسناً"
        variant="warning"
        showCancel={false}
        onConfirm={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
        onCancel={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
      />

      {/* Clear Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showClearConfirm}
        title="مسح البيانات"
        message="هل أنت متأكد من مسح جميع البيانات؟ سيتم إعادة تعيين جميع الحقول."
        confirmText="مسح"
        cancelText="إلغاء"
        variant="danger"
        onConfirm={handleClear}
        onCancel={() => setShowClearConfirm(false)}
      />

      {/* Payment Modal */}
      <PaymentModal
        isOpen={paymentModal.isOpen}
        tests={paymentModal.tests}
        patientName={patientInfo.name}
        labCode={labCode}
        action={paymentModal.action}
        onConfirm={handlePaymentConfirm}
        onCancel={handlePaymentCancel}
        isProcessing={isSaving || isPrinting}
      />
    </div>
  );
};

export default ReportDashboard;
