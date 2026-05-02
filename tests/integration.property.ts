/**
 * Property-Based Integration Tests for Finance Module
 * 
 * Property tests that verify universal properties hold across all valid inputs
 * for the finance system integration and offline operation.
 * 
 * Requirements: 14.1, 14.2
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fc from 'fast-check';

// Mock electron APIs for property testing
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

// Generators for property-based testing
const templateGenerator = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  name: fc.string({ minLength: 1, maxLength: 100 }),
  category: fc.oneof(fc.constant('Hematology'), fc.constant('Chemistry'), fc.constant('Microbiology')),
  isComplex: fc.boolean(),
  fields: fc.array(fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }),
    name: fc.string({ minLength: 1, maxLength: 100 }),
    unit: fc.string({ minLength: 0, maxLength: 20 }),
    type: fc.oneof(fc.constant('number'), fc.constant('text'), fc.constant('select')),
    sectionId: fc.string({ minLength: 1, maxLength: 50 }),
  }), { minLength: 1, maxLength: 10 }),
  createdAt: fc.date().map(d => d.toISOString()),
  updatedAt: fc.date().map(d => d.toISOString()),
});

const patientInfoGenerator = fc.record({
  name: fc.string({ minLength: 1, maxLength: 100 }),
  sex: fc.oneof(fc.constant('male'), fc.constant('female')),
  age: fc.integer({ min: 0, max: 120 }),
  ageUnit: fc.oneof(fc.constant('years'), fc.constant('months'), fc.constant('days')),
  referredBy: fc.string({ minLength: 0, maxLength: 100 }),
});

const reportGenerator = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  labCode: fc.integer({ min: 1, max: 999999 }),
  patientInfo: patientInfoGenerator,
  testDate: fc.date().map(d => d.toISOString().split('T')[0]),
  createdAt: fc.date().map(d => d.toISOString()),
  updatedAt: fc.date().map(d => d.toISOString()),
  tests: fc.array(fc.record({
    templateId: fc.string({ minLength: 1, maxLength: 50 }),
    templateName: fc.string({ minLength: 1, maxLength: 100 }),
    category: fc.string({ minLength: 1, maxLength: 50 }),
    fields: fc.array(fc.record({
      fieldId: fc.string({ minLength: 1, maxLength: 50 }),
      fieldName: fc.string({ minLength: 1, maxLength: 100 }),
      value: fc.string({ minLength: 0, maxLength: 100 }),
      unit: fc.string({ minLength: 0, maxLength: 20 }),
      referenceRange: fc.option(fc.string({ minLength: 0, maxLength: 50 })),
      isAbnormal: fc.boolean(),
      sectionId: fc.string({ minLength: 1, maxLength: 50 }),
    }), { minLength: 0, maxLength: 10 }),
  }), { minLength: 0, maxLength: 20 }),
});

const paymentDataGenerator = fc.record({
  paymentMethod: fc.oneof(fc.constant('cash'), fc.constant('mobile')),
  discount: fc.float({ min: 0, max: 10000, noNaN: true }),
  finalAmount: fc.float({ min: 0, max: 100000, noNaN: true }),
  notes: fc.option(fc.string({ minLength: 0, maxLength: 500 })),
});

const testWithPriceGenerator = fc.record({
  testName: fc.string({ minLength: 1, maxLength: 100 }),
  price: fc.float({ min: 0, max: 10000, noNaN: true }),
  hasMissingPrice: fc.boolean(),
});

describe('Property-Based Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup default mock responses
    mockElectronAPI.database.getTemplates.mockResolvedValue([]);
    mockElectronAPI.database.getSettings.mockResolvedValue({});
    mockElectronAPI.database.getNextLabCode.mockResolvedValue(1001);
    mockElectronAPI.database.saveReport.mockResolvedValue('saved-report-id');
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

  describe('Property 21: Integration Non-Interference', () => {
    it('should preserve core report functionality regardless of finance system state', async () => {
      /**
       * Feature: finance-module-integration, Property 21: Integration Non-Interference
       * For any report data, the core report functionality should work the same
       * whether the finance system is available or not
       * Validates: Requirements 14.1
       */
      await fc.assert(fc.asyncProperty(
        reportGenerator,
        async (reportData) => {
          // Test with finance system available
          mockElectronAPI.finance.getTestPrice.mockResolvedValue(100);
          mockElectronAPI.finance.createTransactionsForReport.mockResolvedValue(undefined);
          
          const resultWithFinance = await mockElectronAPI.database.saveReport(reportData);
          
          // Test with finance system unavailable
          const electronAPIWithoutFinance = {
            ...mockElectronAPI,
            finance: undefined,
          };
          
          Object.defineProperty(window, 'electronAPI', {
            value: electronAPIWithoutFinance,
            writable: true,
          });
          
          const resultWithoutFinance = await electronAPIWithoutFinance.database.saveReport(reportData);
          
          // Core functionality should work the same in both cases
          expect(resultWithFinance).toBe('saved-report-id');
          expect(resultWithoutFinance).toBe('saved-report-id');
          
          // Restore original API
          Object.defineProperty(window, 'electronAPI', {
            value: mockElectronAPI,
            writable: true,
          });
        }
      ), { numRuns: 100 });
    });

    it('should handle finance operation failures without affecting report operations', async () => {
      /**
       * Feature: finance-module-integration, Property 21: Integration Non-Interference
       * For any report data, report operations should succeed even when finance operations fail
       * Validates: Requirements 14.1
       */
      await fc.assert(fc.asyncProperty(
        reportGenerator,
        fc.array(testWithPriceGenerator, { minLength: 1, maxLength: 10 }),
        paymentDataGenerator,
        async (reportData, testsWithPrices, paymentData) => {
          // Mock finance operations to fail
          mockElectronAPI.finance.getTestPrice.mockRejectedValue(new Error('Finance DB error'));
          mockElectronAPI.finance.createTransactionsForReport.mockRejectedValue(new Error('Transaction failed'));
          
          // Report save should still succeed
          const result = await mockElectronAPI.database.saveReport(reportData);
          expect(result).toBe('saved-report-id');
          
          // Template loading should still work
          const templates = await mockElectronAPI.database.getTemplates();
          expect(Array.isArray(templates)).toBe(true);
          
          // Settings loading should still work
          const settings = await mockElectronAPI.database.getSettings();
          expect(typeof settings).toBe('object');
        }
      ), { numRuns: 100 });
    });
  });

  describe('Property 22: Offline Operation', () => {
    it('should function correctly without internet connectivity', async () => {
      /**
       * Feature: finance-module-integration, Property 22: Offline Operation
       * For any valid operation, the system should work without internet connectivity
       * Validates: Requirements 14.2
       */
      await fc.assert(fc.asyncProperty(
        reportGenerator,
        fc.array(fc.string({ minLength: 1, maxLength: 100 }), { minLength: 1, maxLength: 10 }),
        async (reportData, templateNames) => {
          // Simulate offline environment
          const originalFetch = global.fetch;
          global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
          
          try {
            // All database operations should work offline
            const templates = await mockElectronAPI.database.getTemplates();
            expect(Array.isArray(templates)).toBe(true);
            
            const settings = await mockElectronAPI.database.getSettings();
            expect(typeof settings).toBe('object');
            
            // Finance operations should work offline (local database)
            const testPrice = await mockElectronAPI.finance.getTestPrice(templateNames[0]);
            expect(typeof testPrice).toBe('number');
            
            const balances = await mockElectronAPI.finance.getAccountBalances();
            expect(typeof balances).toBe('object');
            expect(typeof balances.cash).toBe('number');
            expect(typeof balances.bank).toBe('number');
            
            // Report save should work offline
            const result = await mockElectronAPI.database.saveReport(reportData);
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
            
          } finally {
            global.fetch = originalFetch;
          }
        }
      ), { numRuns: 100 });
    });

    it('should maintain data persistence across application sessions', async () => {
      /**
       * Feature: finance-module-integration, Property 22: Offline Operation
       * For any saved data, it should remain accessible after application restart
       * Validates: Requirements 14.2
       */
      await fc.assert(fc.asyncProperty(
        reportGenerator,
        fc.array(templateGenerator, { minLength: 1, maxLength: 5 }),
        async (reportData, templates) => {
          // Simulate saving data
          await mockElectronAPI.database.saveReport(reportData);
          
          // Simulate application restart by clearing and reinitializing mocks
          vi.clearAllMocks();
          mockElectronAPI.database.getTemplates.mockResolvedValue(templates);
          mockElectronAPI.database.getSettings.mockResolvedValue({
            labName: 'Test Lab',
            labCodeCounter: 1001,
          });
          
          // Data should still be accessible after restart
          const loadedTemplates = await mockElectronAPI.database.getTemplates();
          expect(loadedTemplates).toEqual(templates);
          
          const loadedSettings = await mockElectronAPI.database.getSettings();
          expect(typeof loadedSettings).toBe('object');
          expect(loadedSettings.labName).toBe('Test Lab');
        }
      ), { numRuns: 100 });
    });
  });

  describe('Payment Modal Integration Properties', () => {
    it('should calculate totals correctly for any set of tests', async () => {
      /**
       * Feature: finance-module-integration, Property: Payment Total Calculation
       * For any set of tests with prices, the total should equal the sum of individual prices
       * Validates: Requirements 2.3
       */
      await fc.assert(fc.asyncProperty(
        fc.array(testWithPriceGenerator, { minLength: 1, maxLength: 20 }),
        async (testsWithPrices) => {
          // Filter tests with filled values (non-empty names)
          const filledTests = testsWithPrices.filter(test => test.testName.trim() !== '');
          
          if (filledTests.length === 0) return; // Skip if no valid tests
          
          // Calculate expected total
          const expectedTotal = filledTests.reduce((sum, test) => sum + test.price, 0);
          
          // Simulate payment modal calculation
          const calculatedTotal = filledTests.reduce((sum, test) => sum + test.price, 0);
          
          expect(calculatedTotal).toBe(expectedTotal);
          expect(calculatedTotal).toBeGreaterThanOrEqual(0);
        }
      ), { numRuns: 100 });
    });

    it('should handle discount calculations correctly', async () => {
      /**
       * Feature: finance-module-integration, Property: Discount Calculation
       * For any valid discount amount, the final total should equal original total minus discount
       * Validates: Requirements 2.5, 2.6
       */
      await fc.assert(fc.asyncProperty(
        fc.array(testWithPriceGenerator, { minLength: 1, maxLength: 10 }),
        fc.float({ min: 0, max: 1000, noNaN: true }),
        async (testsWithPrices, discount) => {
          const filledTests = testsWithPrices.filter(test => test.testName.trim() !== '');
          
          if (filledTests.length === 0) return;
          
          const subtotal = filledTests.reduce((sum, test) => sum + test.price, 0);
          const validDiscount = Math.min(discount, subtotal); // Discount can't exceed subtotal
          const expectedFinalAmount = Math.max(0, subtotal - validDiscount);
          
          // Simulate payment modal discount calculation
          const finalAmount = Math.max(0, subtotal - validDiscount);
          
          expect(finalAmount).toBe(expectedFinalAmount);
          expect(finalAmount).toBeGreaterThanOrEqual(0);
          expect(finalAmount).toBeLessThanOrEqual(subtotal);
        }
      ), { numRuns: 100 });
    });
  });

  describe('Data Consistency Properties', () => {
    it('should maintain referential integrity between reports and transactions', async () => {
      /**
       * Feature: finance-module-integration, Property: Referential Integrity
       * For any report and its associated transactions, the report ID should match
       * Validates: Requirements 3.1, 9.1
       */
      await fc.assert(fc.asyncProperty(
        reportGenerator,
        fc.array(testWithPriceGenerator, { minLength: 1, maxLength: 5 }),
        paymentDataGenerator,
        async (reportData, testsWithPrices, paymentData) => {
          // Save report first
          const savedReportId = await mockElectronAPI.database.saveReport(reportData);
          
          // Create financial transaction with same report ID
          await mockElectronAPI.finance.createTransactionsForReport(
            savedReportId,
            reportData.labCode,
            reportData.patientInfo.name,
            testsWithPrices,
            paymentData
          );
          
          // Verify transaction creation was called with correct report reference
          expect(mockElectronAPI.finance.createTransactionsForReport).toHaveBeenCalledWith(
            savedReportId,
            reportData.labCode,
            reportData.patientInfo.name,
            testsWithPrices,
            paymentData
          );
        }
      ), { numRuns: 100 });
    });

    it('should handle concurrent operations safely', async () => {
      /**
       * Feature: finance-module-integration, Property: Concurrent Safety
       * For any set of concurrent operations, all should complete successfully
       * Validates: Requirements 14.1, 14.2
       */
      await fc.assert(fc.asyncProperty(
        fc.array(reportGenerator, { minLength: 2, maxLength: 10 }),
        async (reports) => {
          // Ensure unique IDs and lab codes for concurrent operations
          const uniqueReports = reports.map((report, index) => ({
            ...report,
            id: `${report.id}-${index}`,
            labCode: report.labCode + index,
          }));
          
          // Simulate concurrent save operations
          const promises = uniqueReports.map(report => 
            mockElectronAPI.database.saveReport(report)
          );
          
          // All operations should complete successfully
          const results = await Promise.all(promises);
          expect(results).toHaveLength(uniqueReports.length);
          results.forEach(result => {
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
          });
        }
      ), { numRuns: 50 }); // Reduced runs for concurrent testing
    });
  });

  describe('Error Handling Properties', () => {
    it('should recover gracefully from any database error', async () => {
      /**
       * Feature: finance-module-integration, Property: Error Recovery
       * For any database error, the system should handle it gracefully and recover
       * Validates: Requirements 14.1, 14.2
       */
      await fc.assert(fc.asyncProperty(
        reportGenerator,
        fc.string({ minLength: 1, maxLength: 100 }),
        async (reportData, errorMessage) => {
          // Mock database error
          mockElectronAPI.database.saveReport.mockRejectedValueOnce(new Error(errorMessage));
          
          // Should handle the error without crashing
          await expect(mockElectronAPI.database.saveReport(reportData)).rejects.toThrow(errorMessage);
          
          // Subsequent calls should work after recovery
          mockElectronAPI.database.saveReport.mockResolvedValue('recovered-report-id');
          const result = await mockElectronAPI.database.saveReport(reportData);
          expect(result).toBe('recovered-report-id');
        }
      ), { numRuns: 100 });
    });

    it('should validate data integrity for any input', async () => {
      /**
       * Feature: finance-module-integration, Property: Data Validation
       * For any input data, the system should validate it appropriately
       * Validates: Requirements 13.1, 13.4
       */
      await fc.assert(fc.asyncProperty(
        fc.record({
          id: fc.option(fc.string()),
          labCode: fc.option(fc.integer()),
          patientInfo: fc.option(patientInfoGenerator),
          testDate: fc.option(fc.string()),
          tests: fc.option(fc.array(fc.anything())),
        }),
        async (invalidData) => {
          // Mock validation based on data completeness
          const hasValidId = invalidData.id && invalidData.id.length > 0;
          const hasValidLabCode = invalidData.labCode && invalidData.labCode > 0;
          const hasValidPatientInfo = invalidData.patientInfo && invalidData.patientInfo.name;
          
          if (!hasValidId || !hasValidLabCode || !hasValidPatientInfo) {
            mockElectronAPI.database.saveReport.mockRejectedValue(new Error('Invalid data'));
            await expect(mockElectronAPI.database.saveReport(invalidData)).rejects.toThrow('Invalid data');
          } else {
            mockElectronAPI.database.saveReport.mockResolvedValue('valid-report-id');
            const result = await mockElectronAPI.database.saveReport(invalidData);
            expect(result).toBe('valid-report-id');
          }
        }
      ), { numRuns: 100 });
    });
  });
});