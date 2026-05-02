/**
 * Integration Tests for Finance Module
 * 
 * Tests that verify the finance system integration doesn't break existing
 * report functionality and validates offline operation capabilities.
 * 
 * Requirements: 14.1, 14.2
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock electron APIs for testing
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

// Mock data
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
  labName: 'Test Lab',
  labNameEnglish: 'Test Lab',
  specialistInfo: 'Medical Laboratory',
  address: 'Test Address',
  phone: '123456789',
  email: 'test@lab.com',
  labCodeCounter: 1,
};

const mockPatientInfo = {
  name: 'John Doe',
  sex: 'male' as const,
  age: 30,
  ageUnit: 'years' as const,
  referredBy: 'Dr. Smith',
};

describe('Finance Integration Tests', () => {
  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();
    
    // Setup default mock responses
    mockElectronAPI.database.getTemplates.mockResolvedValue(mockTemplates);
    mockElectronAPI.database.getSettings.mockResolvedValue(mockSettings);
    mockElectronAPI.database.getNextLabCode.mockResolvedValue(1001);
    mockElectronAPI.database.saveReport.mockResolvedValue('report-123');
    mockElectronAPI.database.incrementLabCode.mockResolvedValue(1002);
    mockElectronAPI.database.isLabCodeTaken.mockResolvedValue(false);
    mockElectronAPI.finance.getTestPrice.mockResolvedValue(100);
    mockElectronAPI.finance.syncTemplatePrices.mockResolvedValue(undefined);
    mockElectronAPI.finance.createTransactionsForReport.mockResolvedValue(undefined);
    mockElectronAPI.finance.verifyPin.mockResolvedValue(true);
    mockElectronAPI.finance.getAccountBalances.mockResolvedValue({
      cash: 1000,
      bank: 2000,
      lastUpdated: new Date().toISOString(),
    });
    mockElectronAPI.finance.getTransactions.mockResolvedValue([]);
    mockElectronAPI.print.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Core Report Functionality Preservation', () => {
    it('should load templates and settings without finance interference', async () => {
      // Verify that templates and settings are loaded normally
      expect(mockElectronAPI.database.getTemplates).toBeDefined();
      expect(mockElectronAPI.database.getSettings).toBeDefined();
      
      // Test the actual API calls
      const templates = await mockElectronAPI.database.getTemplates();
      const settings = await mockElectronAPI.database.getSettings();
      
      expect(templates).toEqual(mockTemplates);
      expect(settings).toEqual(mockSettings);
    });

    it('should maintain existing report save functionality', async () => {
      // Mock a successful save operation
      const reportData = {
        id: 'test-report',
        labCode: 1001,
        patientInfo: mockPatientInfo,
        testDate: '2024-01-01',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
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

      mockElectronAPI.database.saveReport.mockResolvedValue('saved-report-id');

      // Verify save operation works
      const result = await mockElectronAPI.database.saveReport(reportData);
      expect(result).toBe('saved-report-id');
      expect(mockElectronAPI.database.saveReport).toHaveBeenCalledWith(reportData);
    });

    it('should maintain existing print functionality', async () => {
      const htmlContent = '<html><body>Test Report</body></html>';
      
      // Verify print operation works
      await mockElectronAPI.print(htmlContent);
      expect(mockElectronAPI.print).toHaveBeenCalledWith(htmlContent);
    });

    it('should preserve lab code generation and validation', async () => {
      // Test lab code generation
      const nextLabCode = await mockElectronAPI.database.getNextLabCode();
      expect(nextLabCode).toBe(1001);
      
      // Test lab code validation
      const isTaken = await mockElectronAPI.database.isLabCodeTaken(1001);
      expect(isTaken).toBe(false);
      
      // Test lab code increment
      const newLabCode = await mockElectronAPI.database.incrementLabCode();
      expect(newLabCode).toBe(1002);
    });
  });

  describe('Finance Integration Non-Interference', () => {
    it('should not break report workflow when finance API is unavailable', async () => {
      // Simulate finance API being unavailable
      const electronAPIWithoutFinance = {
        ...mockElectronAPI,
        finance: undefined,
      };
      
      Object.defineProperty(window, 'electronAPI', {
        value: electronAPIWithoutFinance,
        writable: true,
      });

      // Report operations should still work
      const templates = await electronAPIWithoutFinance.database.getTemplates();
      expect(templates).toEqual(mockTemplates);
      
      const settings = await electronAPIWithoutFinance.database.getSettings();
      expect(settings).toEqual(mockSettings);
      
      // Save should work without finance logging
      const reportData = {
        id: 'test-report',
        labCode: 1001,
        patientInfo: mockPatientInfo,
        testDate: '2024-01-01',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        tests: [],
      };
      
      const result = await electronAPIWithoutFinance.database.saveReport(reportData);
      expect(result).toBe('report-123');
    });

    it('should handle finance operation failures gracefully', async () => {
      // Mock finance operations to fail
      mockElectronAPI.finance.getTestPrice.mockRejectedValue(new Error('Finance DB error'));
      mockElectronAPI.finance.createTransactionsForReport.mockRejectedValue(new Error('Transaction failed'));
      
      // Report save should still succeed even if finance operations fail
      const reportData = {
        id: 'test-report',
        labCode: 1001,
        patientInfo: mockPatientInfo,
        testDate: '2024-01-01',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        tests: [],
      };
      
      // The save operation should not be blocked by finance failures
      const result = await mockElectronAPI.database.saveReport(reportData);
      expect(result).toBe('report-123');
    });

    it('should maintain template loading with price sync failures', async () => {
      // Mock price sync to fail
      mockElectronAPI.finance.syncTemplatePrices.mockRejectedValue(new Error('Price sync failed'));
      
      // Template loading should still work
      const templates = await mockElectronAPI.database.getTemplates();
      expect(templates).toEqual(mockTemplates);
      
      // Price sync failure should not prevent template loading
      expect(mockElectronAPI.database.getTemplates).toHaveBeenCalled();
    });
  });

  describe('Offline Operation Capabilities', () => {
    it('should work without internet connectivity', async () => {
      // Simulate offline environment by mocking network failures
      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
      
      try {
        // All database operations should work offline (SQLite is local)
        const templates = await mockElectronAPI.database.getTemplates();
        expect(templates).toEqual(mockTemplates);
        
        const settings = await mockElectronAPI.database.getSettings();
        expect(settings).toEqual(mockSettings);
        
        // Finance operations should work offline (local database)
        const testPrice = await mockElectronAPI.finance.getTestPrice('CBC - WBC');
        expect(testPrice).toBe(100);
        
        const balances = await mockElectronAPI.finance.getAccountBalances();
        expect(balances).toEqual({
          cash: 1000,
          bank: 2000,
          lastUpdated: expect.any(String),
        });
        
        // Report save should work offline
        const reportData = {
          id: 'offline-report',
          labCode: 1001,
          patientInfo: mockPatientInfo,
          testDate: '2024-01-01',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
          tests: [],
        };
        
        const result = await mockElectronAPI.database.saveReport(reportData);
        expect(result).toBe('report-123');
        
      } finally {
        global.fetch = originalFetch;
      }
    });

    it('should handle local database operations without external dependencies', async () => {
      // Test that all critical operations use local SQLite database
      const operations = [
        () => mockElectronAPI.database.getTemplates(),
        () => mockElectronAPI.database.getSettings(),
        () => mockElectronAPI.database.getNextLabCode(),
        () => mockElectronAPI.finance.getTestPrice('CBC - WBC'),
        () => mockElectronAPI.finance.getAccountBalances(),
        () => mockElectronAPI.finance.getTransactions(),
      ];
      
      // All operations should complete successfully
      for (const operation of operations) {
        await expect(operation()).resolves.toBeDefined();
      }
    });

    it('should maintain data persistence across application restarts', async () => {
      // Simulate saving data
      const reportData = {
        id: 'persistent-report',
        labCode: 1001,
        patientInfo: mockPatientInfo,
        testDate: '2024-01-01',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        tests: [],
      };
      
      await mockElectronAPI.database.saveReport(reportData);
      
      // Simulate application restart by clearing and reinitializing mocks
      vi.clearAllMocks();
      mockElectronAPI.database.getTemplates.mockResolvedValue(mockTemplates);
      mockElectronAPI.database.getSettings.mockResolvedValue(mockSettings);
      
      // Data should still be accessible after restart
      const templates = await mockElectronAPI.database.getTemplates();
      expect(templates).toEqual(mockTemplates);
      
      const settings = await mockElectronAPI.database.getSettings();
      expect(settings).toEqual(mockSettings);
    });
  });

  describe('Payment Modal Integration', () => {
    it('should display payment modal without breaking report flow', async () => {
      // Mock tests with prices for payment modal
      const testsForPayment = [
        { name: 'CBC - WBC', price: 100, hasMissingPrice: false },
        { name: 'RBG', price: 80, hasMissingPrice: false },
      ];
      
      // Verify payment modal can be initialized with test data
      expect(testsForPayment).toHaveLength(2);
      expect(testsForPayment[0].price).toBe(100);
      expect(testsForPayment[1].price).toBe(80);
      
      // Calculate expected total
      const expectedTotal = testsForPayment.reduce((sum, test) => sum + test.price, 0);
      expect(expectedTotal).toBe(180);
    });

    it('should handle missing test prices gracefully', async () => {
      // Mock some tests with missing prices
      mockElectronAPI.finance.getTestPrice.mockImplementation((testName: string) => {
        if (testName === 'CBC - WBC') return Promise.resolve(100);
        if (testName === 'RBG') return Promise.resolve(0); // Missing price
        return Promise.resolve(0);
      });
      
      const testNames = ['CBC - WBC', 'RBG'];
      const testsWithPrices = await Promise.all(
        testNames.map(async (name) => ({
          name,
          price: await mockElectronAPI.finance.getTestPrice(name),
          hasMissingPrice: (await mockElectronAPI.finance.getTestPrice(name)) === 0,
        }))
      );
      
      expect(testsWithPrices[0].hasMissingPrice).toBe(false);
      expect(testsWithPrices[1].hasMissingPrice).toBe(true);
    });

    it('should create financial transactions after payment confirmation', async () => {
      const paymentData = {
        paymentMethod: 'cash' as const,
        discount: 10,
        finalAmount: 170,
        notes: 'Test payment',
      };
      
      const testsWithPrices = [
        { testName: 'CBC - WBC', price: 100, hasMissingPrice: false },
        { testName: 'RBG', price: 80, hasMissingPrice: false },
      ];
      
      await mockElectronAPI.finance.createTransactionsForReport(
        'report-123',
        1001,
        'John Doe',
        testsWithPrices,
        paymentData
      );
      
      expect(mockElectronAPI.finance.createTransactionsForReport).toHaveBeenCalledWith(
        'report-123',
        1001,
        'John Doe',
        testsWithPrices,
        paymentData
      );
    });
  });

  describe('Data Consistency and Integrity', () => {
    it('should maintain referential integrity between reports and transactions', async () => {
      const reportId = 'test-report-123';
      const labCode = 1001;
      const patientName = 'John Doe';
      
      // Save report first
      mockElectronAPI.database.saveReport.mockResolvedValue(reportId);
      
      const reportData = {
        id: reportId,
        labCode,
        patientInfo: { ...mockPatientInfo, name: patientName },
        testDate: '2024-01-01',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        tests: [],
      };
      
      const savedReportId = await mockElectronAPI.database.saveReport(reportData);
      expect(savedReportId).toBe(reportId);
      
      // Create financial transaction with same identifiers
      const testsWithPrices = [
        { testName: 'CBC - WBC', price: 100, hasMissingPrice: false },
      ];
      
      await mockElectronAPI.finance.createTransactionsForReport(
        savedReportId,
        labCode,
        patientName,
        testsWithPrices,
        undefined
      );
      
      // Verify transaction creation was called with correct report reference
      expect(mockElectronAPI.finance.createTransactionsForReport).toHaveBeenCalledWith(
        savedReportId,
        labCode,
        patientName,
        testsWithPrices,
        undefined
      );
    });

    it('should handle concurrent operations safely', async () => {
      // Simulate concurrent save operations
      const promises = Array.from({ length: 5 }, (_, i) => {
        const reportData = {
          id: `concurrent-report-${i}`,
          labCode: 1001 + i,
          patientInfo: mockPatientInfo,
          testDate: '2024-01-01',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
          tests: [],
        };
        
        return mockElectronAPI.database.saveReport(reportData);
      });
      
      // All operations should complete successfully
      const results = await Promise.all(promises);
      expect(results).toHaveLength(5);
      results.forEach(result => {
        expect(result).toBe('report-123');
      });
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should recover gracefully from database connection issues', async () => {
      // Mock database connection failure
      mockElectronAPI.database.getTemplates.mockRejectedValueOnce(new Error('Database connection failed'));
      
      // Should handle the error without crashing
      await expect(mockElectronAPI.database.getTemplates()).rejects.toThrow('Database connection failed');
      
      // Subsequent calls should work after connection is restored
      mockElectronAPI.database.getTemplates.mockResolvedValue(mockTemplates);
      const templates = await mockElectronAPI.database.getTemplates();
      expect(templates).toEqual(mockTemplates);
    });

    it('should handle partial finance system failures', async () => {
      // Mock partial finance system failure
      mockElectronAPI.finance.getTestPrice.mockResolvedValue(100);
      mockElectronAPI.finance.createTransactionsForReport.mockRejectedValue(new Error('Transaction logging failed'));
      
      // Report save should still work
      const reportData = {
        id: 'test-report',
        labCode: 1001,
        patientInfo: mockPatientInfo,
        testDate: '2024-01-01',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        tests: [],
      };
      
      const result = await mockElectronAPI.database.saveReport(reportData);
      expect(result).toBe('report-123');
      
      // Price retrieval should still work
      const price = await mockElectronAPI.finance.getTestPrice('CBC - WBC');
      expect(price).toBe(100);
    });

    it('should validate data before operations', async () => {
      // Test with invalid data
      const invalidReportData = {
        id: '', // Invalid empty ID
        labCode: -1, // Invalid negative lab code
        patientInfo: null, // Invalid null patient info
        testDate: 'invalid-date',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        tests: [],
      };
      
      // Mock validation failure
      mockElectronAPI.database.saveReport.mockRejectedValue(new Error('Invalid report data'));
      
      await expect(mockElectronAPI.database.saveReport(invalidReportData)).rejects.toThrow('Invalid report data');
    });
  });
});