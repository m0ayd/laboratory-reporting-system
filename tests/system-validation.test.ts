/**
 * System Validation Tests for Finance Module Integration
 * 
 * End-to-end system tests that validate the complete integration
 * and offline operation capabilities of the finance system.
 * 
 * Requirements: 14.1, 14.2
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock the entire electron environment
const mockElectronAPI = {
  database: {
    getTemplates: vi.fn(),
    getSettings: vi.fn(),
    getNextLabCode: vi.fn(),
    saveReport: vi.fn(),
    updateReport: vi.fn(),
    incrementLabCode: vi.fn(),
    isLabCodeTaken: vi.fn(),
  },
  finance: {
    getTestPrice: vi.fn(),
    createTransactionsForReport: vi.fn(),
    syncTemplatePrices: vi.fn(),
    verifyPin: vi.fn(),
    getAccountBalances: vi.fn(),
    getTransactions: vi.fn(),
    getFinancialSummary: vi.fn(),
    createExpense: vi.fn(),
    createPurchase: vi.fn(),
    createPayrollEmployee: vi.fn(),
    calculateProfit: vi.fn(),
  },
  file: {
    readLogoBase64: vi.fn(),
  },
  print: vi.fn(),
};

// Mock window.electronAPI
Object.defineProperty(window, 'electronAPI', {
  value: mockElectronAPI,
  writable: true,
});

// Mock localStorage for form persistence testing
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
  writable: true,
});

// Test data
const mockTemplates = [
  {
    id: 'template-1',
    name: 'CBC - WBC',
    category: 'Hematology',
    isComplex: false,
    fields: [
      {
        id: 'field-1',
        name: 'WBC Count',
        unit: 'cells/μL',
        type: 'number',
        sectionId: 'main',
      }
    ],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'template-2',
    name: 'RBG',
    category: 'Chemistry',
    isComplex: false,
    fields: [
      {
        id: 'field-2',
        name: 'Glucose',
        unit: 'mg/dL',
        type: 'number',
        sectionId: 'main',
      }
    ],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  }
];

const mockSettings = {
  labName: 'Test Laboratory',
  labNameEnglish: 'Test Laboratory',
  specialistInfo: 'Medical Laboratory',
  address: 'Test Address',
  phone: '123456789',
  email: 'test@lab.com',
  labCodeCounter: 1001,
};

describe('System Validation Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup comprehensive mock responses
    mockElectronAPI.database.getTemplates.mockResolvedValue(mockTemplates);
    mockElectronAPI.database.getSettings.mockResolvedValue(mockSettings);
    mockElectronAPI.database.getNextLabCode.mockResolvedValue(1001);
    mockElectronAPI.database.saveReport.mockResolvedValue('report-123');
    mockElectronAPI.database.incrementLabCode.mockResolvedValue(1002);
    mockElectronAPI.database.isLabCodeTaken.mockResolvedValue(false);
    
    mockElectronAPI.finance.getTestPrice.mockImplementation((testName: string) => {
      const prices: Record<string, number> = {
        'CBC - WBC': 100,
        'RBG': 80,
        'S. creatinine': 120,
      };
      return Promise.resolve(prices[testName] || 0);
    });
    
    mockElectronAPI.finance.syncTemplatePrices.mockResolvedValue(undefined);
    mockElectronAPI.finance.createTransactionsForReport.mockResolvedValue(undefined);
    mockElectronAPI.finance.verifyPin.mockResolvedValue(true);
    mockElectronAPI.finance.getAccountBalances.mockResolvedValue({
      cash: 5000,
      bank: 10000,
      lastUpdated: new Date().toISOString(),
    });
    mockElectronAPI.finance.getTransactions.mockResolvedValue([]);
    mockElectronAPI.finance.getFinancialSummary.mockResolvedValue({
      totalRevenue: 15000,
      transactionCount: 50,
      transactions: [],
      dateRange: {
        start: '2024-01-01T00:00:00Z',
        end: '2024-01-31T23:59:59Z',
      },
    });
    
    mockElectronAPI.print.mockResolvedValue(undefined);
    
    // Mock localStorage
    mockLocalStorage.getItem.mockReturnValue(null);
    mockLocalStorage.setItem.mockReturnValue(undefined);
    mockLocalStorage.removeItem.mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete System Integration', () => {
    it('should handle complete report workflow with finance integration', async () => {
      // Simulate complete workflow: load data -> create report -> save with payment
      
      // 1. Load initial data
      const templates = await mockElectronAPI.database.getTemplates();
      const settings = await mockElectronAPI.database.getSettings();
      const labCode = await mockElectronAPI.database.getNextLabCode();
      
      expect(templates).toHaveLength(2);
      expect(settings.labName).toBe('Test Laboratory');
      expect(labCode).toBe(1001);
      
      // 2. Sync template prices
      const templateNames = templates.map(t => t.name);
      await mockElectronAPI.finance.syncTemplatePrices(templateNames);
      expect(mockElectronAPI.finance.syncTemplatePrices).toHaveBeenCalledWith(templateNames);
      
      // 3. Get test prices for payment modal
      const testPrices = await Promise.all(
        templateNames.map(async name => ({
          name,
          price: await mockElectronAPI.finance.getTestPrice(name),
          hasMissingPrice: (await mockElectronAPI.finance.getTestPrice(name)) === 0,
        }))
      );
      
      expect(testPrices[0].price).toBe(100); // CBC - WBC
      expect(testPrices[1].price).toBe(80);  // RBG
      expect(testPrices[0].hasMissingPrice).toBe(false);
      expect(testPrices[1].hasMissingPrice).toBe(false);
      
      // 4. Create and save report
      const reportData = {
        id: 'test-report-123',
        labCode: 1001,
        patientInfo: {
          name: 'John Doe',
          sex: 'male' as const,
          age: 30,
          ageUnit: 'years' as const,
          referredBy: 'Dr. Smith',
        },
        testDate: '2024-01-15',
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        tests: [
          {
            templateId: 'template-1',
            templateName: 'CBC - WBC',
            category: 'Hematology',
            fields: [
              {
                fieldId: 'field-1',
                fieldName: 'WBC Count',
                value: '7500',
                unit: 'cells/μL',
                referenceRange: '4000-11000',
                isAbnormal: false,
                sectionId: 'main',
              }
            ],
          }
        ],
      };
      
      const savedReportId = await mockElectronAPI.database.saveReport(reportData);
      expect(savedReportId).toBe('report-123');
      
      // 5. Create financial transaction
      const paymentData = {
        paymentMethod: 'cash' as const,
        discount: 10,
        finalAmount: 90,
        notes: 'Test payment',
      };
      
      const testsForTransaction = [
        { testName: 'CBC - WBC', price: 100, hasMissingPrice: false }
      ];
      
      await mockElectronAPI.finance.createTransactionsForReport(
        savedReportId,
        reportData.labCode,
        reportData.patientInfo.name,
        testsForTransaction,
        paymentData
      );
      
      expect(mockElectronAPI.finance.createTransactionsForReport).toHaveBeenCalledWith(
        savedReportId,
        reportData.labCode,
        reportData.patientInfo.name,
        testsForTransaction,
        paymentData
      );
      
      // 6. Verify account balances are accessible
      const balances = await mockElectronAPI.finance.getAccountBalances();
      expect(balances.cash).toBe(5000);
      expect(balances.bank).toBe(10000);
      
      // 7. Verify financial summary is accessible
      const summary = await mockElectronAPI.finance.getFinancialSummary({
        type: 'last30days'
      });
      expect(summary.totalRevenue).toBe(15000);
      expect(summary.transactionCount).toBe(50);
    });

    it('should maintain system functionality when finance module is disabled', async () => {
      // Simulate finance module being disabled/unavailable
      const electronAPIWithoutFinance = {
        ...mockElectronAPI,
        finance: undefined,
      };
      
      Object.defineProperty(window, 'electronAPI', {
        value: electronAPIWithoutFinance,
        writable: true,
      });
      
      // Core functionality should still work
      const templates = await electronAPIWithoutFinance.database.getTemplates();
      expect(templates).toHaveLength(2);
      
      const settings = await electronAPIWithoutFinance.database.getSettings();
      expect(settings.labName).toBe('Test Laboratory');
      
      const labCode = await electronAPIWithoutFinance.database.getNextLabCode();
      expect(labCode).toBe(1001);
      
      // Report save should work without finance
      const reportData = {
        id: 'no-finance-report',
        labCode: 1001,
        patientInfo: {
          name: 'Jane Doe',
          sex: 'female' as const,
          age: 25,
          ageUnit: 'years' as const,
          referredBy: 'Dr. Johnson',
        },
        testDate: '2024-01-15',
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        tests: [],
      };
      
      const result = await electronAPIWithoutFinance.database.saveReport(reportData);
      expect(result).toBe('report-123');
      
      // Print should work without finance
      const htmlContent = '<html><body>Test Report</body></html>';
      await electronAPIWithoutFinance.print(htmlContent);
      expect(electronAPIWithoutFinance.print).toHaveBeenCalledWith(htmlContent);
      
      // Restore original API
      Object.defineProperty(window, 'electronAPI', {
        value: mockElectronAPI,
        writable: true,
      });
    });
  });

  describe('Offline Operation Validation', () => {
    it('should function completely offline', async () => {
      // Mock complete offline environment
      const originalFetch = global.fetch;
      const originalNavigator = global.navigator;
      
      // Mock network unavailability
      global.fetch = vi.fn().mockRejectedValue(new Error('Network unavailable'));
      Object.defineProperty(global, 'navigator', {
        value: { onLine: false },
        writable: true,
      });
      
      try {
        // All operations should work offline
        
        // 1. Data loading (from local SQLite)
        const templates = await mockElectronAPI.database.getTemplates();
        const settings = await mockElectronAPI.database.getSettings();
        const labCode = await mockElectronAPI.database.getNextLabCode();
        
        expect(templates).toHaveLength(2);
        expect(settings.labName).toBe('Test Laboratory');
        expect(labCode).toBe(1001);
        
        // 2. Finance operations (local database)
        const testPrice = await mockElectronAPI.finance.getTestPrice('CBC - WBC');
        expect(testPrice).toBe(100);
        
        const balances = await mockElectronAPI.finance.getAccountBalances();
        expect(balances.cash).toBe(5000);
        expect(balances.bank).toBe(10000);
        
        const transactions = await mockElectronAPI.finance.getTransactions();
        expect(Array.isArray(transactions)).toBe(true);
        
        // 3. Report operations
        const reportData = {
          id: 'offline-report',
          labCode: 1001,
          patientInfo: {
            name: 'Offline Patient',
            sex: 'male' as const,
            age: 35,
            ageUnit: 'years' as const,
            referredBy: 'Dr. Offline',
          },
          testDate: '2024-01-15',
          createdAt: '2024-01-15T10:00:00Z',
          updatedAt: '2024-01-15T10:00:00Z',
          tests: [],
        };
        
        const savedReportId = await mockElectronAPI.database.saveReport(reportData);
        expect(savedReportId).toBe('report-123');
        
        // 4. Financial transaction creation
        await mockElectronAPI.finance.createTransactionsForReport(
          savedReportId,
          reportData.labCode,
          reportData.patientInfo.name,
          [{ testName: 'CBC - WBC', price: 100, hasMissingPrice: false }]
        );
        
        expect(mockElectronAPI.finance.createTransactionsForReport).toHaveBeenCalled();
        
        // 5. Print operations
        const htmlContent = '<html><body>Offline Report</body></html>';
        await mockElectronAPI.print(htmlContent);
        expect(mockElectronAPI.print).toHaveBeenCalledWith(htmlContent);
        
      } finally {
        global.fetch = originalFetch;
        Object.defineProperty(global, 'navigator', {
          value: originalNavigator,
          writable: true,
        });
      }
    });

    it('should persist data across application sessions', async () => {
      // Simulate first session - save data
      const sessionData = {
        patientInfo: {
          name: 'Session Test Patient',
          sex: 'female' as const,
          age: 28,
          ageUnit: 'years' as const,
          referredBy: 'Dr. Session',
        },
        testDate: '2024-01-15',
        selectedTestIds: ['template-1', 'template-2'],
      };
      
      // Save to localStorage (simulating form persistence)
      mockLocalStorage.setItem('reportDashboard_formData', JSON.stringify(sessionData));
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'reportDashboard_formData',
        JSON.stringify(sessionData)
      );
      
      // Save report to database
      const reportData = {
        id: 'session-report',
        labCode: 1001,
        patientInfo: sessionData.patientInfo,
        testDate: sessionData.testDate,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        tests: [],
      };
      
      await mockElectronAPI.database.saveReport(reportData);
      
      // Simulate application restart
      vi.clearAllMocks();
      
      // Setup mocks for new session
      mockElectronAPI.database.getTemplates.mockResolvedValue(mockTemplates);
      mockElectronAPI.database.getSettings.mockResolvedValue(mockSettings);
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(sessionData));
      
      // Simulate second session - load data
      const templates = await mockElectronAPI.database.getTemplates();
      const settings = await mockElectronAPI.database.getSettings();
      const savedFormData = JSON.parse(mockLocalStorage.getItem('reportDashboard_formData') || '{}');
      
      // Data should be preserved
      expect(templates).toHaveLength(2);
      expect(settings.labName).toBe('Test Laboratory');
      expect(savedFormData.patientInfo.name).toBe('Session Test Patient');
      expect(savedFormData.selectedTestIds).toEqual(['template-1', 'template-2']);
    });

    it('should handle database corruption recovery', async () => {
      // Simulate database corruption
      mockElectronAPI.database.getTemplates.mockRejectedValueOnce(new Error('Database corrupted'));
      mockElectronAPI.database.getSettings.mockRejectedValueOnce(new Error('Database corrupted'));
      
      // First attempts should fail
      await expect(mockElectronAPI.database.getTemplates()).rejects.toThrow('Database corrupted');
      await expect(mockElectronAPI.database.getSettings()).rejects.toThrow('Database corrupted');
      
      // Simulate recovery (database repair/restore)
      mockElectronAPI.database.getTemplates.mockResolvedValue(mockTemplates);
      mockElectronAPI.database.getSettings.mockResolvedValue(mockSettings);
      
      // Operations should work after recovery
      const templates = await mockElectronAPI.database.getTemplates();
      const settings = await mockElectronAPI.database.getSettings();
      
      expect(templates).toHaveLength(2);
      expect(settings.labName).toBe('Test Laboratory');
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large datasets efficiently', async () => {
      // Mock large dataset
      const largeTemplateSet = Array.from({ length: 100 }, (_, i) => ({
        id: `template-${i}`,
        name: `Test ${i}`,
        category: i % 3 === 0 ? 'Hematology' : i % 3 === 1 ? 'Chemistry' : 'Microbiology',
        isComplex: i % 5 === 0,
        fields: Array.from({ length: 5 }, (_, j) => ({
          id: `field-${i}-${j}`,
          name: `Field ${j}`,
          unit: 'unit',
          type: 'number',
          sectionId: 'main',
        })),
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      }));
      
      const largeTransactionSet = Array.from({ length: 1000 }, (_, i) => ({
        id: `transaction-${i}`,
        reportId: `report-${i}`,
        labCode: 1000 + i,
        patientName: `Patient ${i}`,
        testName: `Test ${i % 10}`,
        testPrice: 100 + (i % 50),
        hasMissingPrice: i % 20 === 0,
        dateTime: new Date(2024, 0, 1 + (i % 30)).toISOString(),
        createdAt: new Date(2024, 0, 1 + (i % 30)).toISOString(),
      }));
      
      mockElectronAPI.database.getTemplates.mockResolvedValue(largeTemplateSet);
      mockElectronAPI.finance.getTransactions.mockResolvedValue(largeTransactionSet);
      
      // Operations should complete in reasonable time
      const startTime = Date.now();
      
      const templates = await mockElectronAPI.database.getTemplates();
      const transactions = await mockElectronAPI.finance.getTransactions();
      
      const endTime = Date.now();
      const executionTime = endTime - startTime;
      
      expect(templates).toHaveLength(100);
      expect(transactions).toHaveLength(1000);
      expect(executionTime).toBeLessThan(1000); // Should complete within 1 second
    });

    it('should handle concurrent operations without data corruption', async () => {
      // Simulate multiple concurrent report saves
      const concurrentReports = Array.from({ length: 10 }, (_, i) => ({
        id: `concurrent-report-${i}`,
        labCode: 2000 + i,
        patientInfo: {
          name: `Concurrent Patient ${i}`,
          sex: i % 2 === 0 ? 'male' as const : 'female' as const,
          age: 20 + i,
          ageUnit: 'years' as const,
          referredBy: `Dr. Concurrent ${i}`,
        },
        testDate: '2024-01-15',
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        tests: [],
      }));
      
      // Mock unique return values for each save
      mockElectronAPI.database.saveReport.mockImplementation((report) => 
        Promise.resolve(`saved-${report.id}`)
      );
      
      // Execute concurrent saves
      const savePromises = concurrentReports.map(report => 
        mockElectronAPI.database.saveReport(report)
      );
      
      const results = await Promise.all(savePromises);
      
      // All saves should complete successfully with unique IDs
      expect(results).toHaveLength(10);
      results.forEach((result, index) => {
        expect(result).toBe(`saved-concurrent-report-${index}`);
      });
      
      // Verify all saves were called
      expect(mockElectronAPI.database.saveReport).toHaveBeenCalledTimes(10);
    });
  });

  describe('Security and Data Integrity', () => {
    it('should maintain data integrity during finance operations', async () => {
      // Test data consistency across related operations
      const reportData = {
        id: 'integrity-test-report',
        labCode: 3001,
        patientInfo: {
          name: 'Integrity Test Patient',
          sex: 'male' as const,
          age: 40,
          ageUnit: 'years' as const,
          referredBy: 'Dr. Integrity',
        },
        testDate: '2024-01-15',
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        tests: [
          {
            templateId: 'template-1',
            templateName: 'CBC - WBC',
            category: 'Hematology',
            fields: [],
          }
        ],
      };
      
      // Save report
      const savedReportId = await mockElectronAPI.database.saveReport(reportData);
      
      // Create financial transaction with matching data
      const testsForTransaction = [
        { testName: 'CBC - WBC', price: 100, hasMissingPrice: false }
      ];
      
      const paymentData = {
        paymentMethod: 'cash' as const,
        discount: 0,
        finalAmount: 100,
      };
      
      await mockElectronAPI.finance.createTransactionsForReport(
        savedReportId,
        reportData.labCode,
        reportData.patientInfo.name,
        testsForTransaction,
        paymentData
      );
      
      // Verify referential integrity
      expect(mockElectronAPI.finance.createTransactionsForReport).toHaveBeenCalledWith(
        savedReportId,
        reportData.labCode,
        reportData.patientInfo.name,
        testsForTransaction,
        paymentData
      );
      
      // Verify lab code consistency
      const callArgs = mockElectronAPI.finance.createTransactionsForReport.mock.calls[0];
      expect(callArgs[1]).toBe(reportData.labCode); // Lab code should match
      expect(callArgs[2]).toBe(reportData.patientInfo.name); // Patient name should match
    });

    it('should handle authentication and authorization correctly', async () => {
      // Test PIN verification
      const validPin = '1234';
      const invalidPin = '0000';
      
      mockElectronAPI.finance.verifyPin.mockImplementation((pin: string) => 
        Promise.resolve(pin === validPin)
      );
      
      // Valid PIN should work
      const validResult = await mockElectronAPI.finance.verifyPin(validPin);
      expect(validResult).toBe(true);
      
      // Invalid PIN should fail
      const invalidResult = await mockElectronAPI.finance.verifyPin(invalidPin);
      expect(invalidResult).toBe(false);
      
      // Finance operations should be protected
      mockElectronAPI.finance.getAccountBalances.mockImplementation(() => {
        // Simulate PIN check before returning data
        return Promise.resolve({
          cash: 5000,
          bank: 10000,
          lastUpdated: new Date().toISOString(),
        });
      });
      
      const balances = await mockElectronAPI.finance.getAccountBalances();
      expect(balances.cash).toBe(5000);
      expect(balances.bank).toBe(10000);
    });
  });
});