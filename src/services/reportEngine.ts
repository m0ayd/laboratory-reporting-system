/**
 * Report Engine Service
 * 
 * Manages report operations including serialization, deserialization,
 * and pretty-printing for storage and reprinting.
 * 
 * Requirements: 7.8, 7.9
 */

import {
  Report,
  ReportTest,
  ReportField,
  PatientInfo,
  ValidationResult,
} from '../types';

/**
 * Parses a JSON string into a Report object.
 * @param json - The JSON string to parse
 * @returns The parsed Report
 * @throws Error if the JSON is invalid or malformed
 */
export function parseReport(json: string): Report {
  try {
    const parsed = JSON.parse(json);
    return parsed as Report;
  } catch (error) {
    throw new Error(`Failed to parse report JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Serializes a Report object to a JSON string.
 * @param report - The report to serialize
 * @returns The JSON string representation
 */
export function serializeReport(report: Report): string {
  return JSON.stringify(report);
}

/**
 * Pretty-prints a Report to formatted JSON for readability and archival.
 * @param report - The report to format
 * @returns Formatted JSON string with 2-space indentation
 */
export function prettyPrintReport(report: Report): string {
  return JSON.stringify(report, null, 2);
}


/**
 * Validates a ReportField object.
 */
function validateReportField(field: ReportField, testName: string): string[] {
  const errors: string[] = [];

  if (!field.fieldId || typeof field.fieldId !== 'string') {
    errors.push(`Test "${testName}": Field missing valid fieldId`);
  }

  if (!field.fieldName || typeof field.fieldName !== 'string') {
    errors.push(`Test "${testName}": Field missing fieldName`);
  }

  if (typeof field.value !== 'string') {
    errors.push(`Test "${testName}": Field "${field.fieldName || field.fieldId}" value must be a string`);
  }

  if (typeof field.isOverridden !== 'boolean') {
    errors.push(`Test "${testName}": Field "${field.fieldName || field.fieldId}" isOverridden must be a boolean`);
  }

  if (typeof field.isAbnormal !== 'boolean') {
    errors.push(`Test "${testName}": Field "${field.fieldName || field.fieldId}" isAbnormal must be a boolean`);
  }

  if (field.isAbnormal && field.abnormalDirection !== undefined) {
    if (!['high', 'low'].includes(field.abnormalDirection)) {
      errors.push(`Test "${testName}": Field "${field.fieldName || field.fieldId}" abnormalDirection must be 'high' or 'low'`);
    }
  }

  return errors;
}

/**
 * Validates a ReportTest object.
 */
function validateReportTest(test: ReportTest): string[] {
  const errors: string[] = [];
  const testName = test.templateName || test.templateId;

  if (!test.templateId || typeof test.templateId !== 'string') {
    errors.push('ReportTest missing valid templateId');
  }

  if (!test.templateName || typeof test.templateName !== 'string') {
    errors.push(`Test "${test.templateId}": missing templateName`);
  }

  if (!test.category || typeof test.category !== 'string') {
    errors.push(`Test "${testName}": missing category`);
  }

  if (!Array.isArray(test.fields)) {
    errors.push(`Test "${testName}": fields must be an array`);
  } else {
    for (const field of test.fields) {
      errors.push(...validateReportField(field, testName));
    }
  }

  return errors;
}

/**
 * Validates PatientInfo object.
 */
function validatePatientInfo(patientInfo: PatientInfo): string[] {
  const errors: string[] = [];

  if (typeof patientInfo.name !== 'string') {
    errors.push('PatientInfo: name must be a string');
  }

  if (!['male', 'female'].includes(patientInfo.sex)) {
    errors.push(`PatientInfo: sex must be 'male' or 'female', got "${patientInfo.sex}"`);
  }

  if (typeof patientInfo.age !== 'number' || patientInfo.age < 0) {
    errors.push('PatientInfo: age must be a non-negative number');
  }

  if (!['years', 'months', 'days'].includes(patientInfo.ageUnit)) {
    errors.push(`PatientInfo: ageUnit must be 'years', 'months', or 'days', got "${patientInfo.ageUnit}"`);
  }

  return errors;
}


/**
 * Validates a Report object for correctness.
 * Checks required fields, patient info, and test data integrity.
 * 
 * @param report - The report to validate
 * @returns ValidationResult with isValid flag and any errors
 */
export function validateReport(report: Report): ValidationResult {
  const errors: string[] = [];

  // Validate required top-level fields
  if (!report.id || typeof report.id !== 'string') {
    errors.push('Report missing valid id');
  }

  if (typeof report.labCode !== 'number' || report.labCode < 0) {
    errors.push('Report labCode must be a non-negative number');
  }

  if (!report.testDate || typeof report.testDate !== 'string') {
    errors.push('Report missing testDate');
  }

  if (!report.createdAt || typeof report.createdAt !== 'string') {
    errors.push('Report missing createdAt timestamp');
  }

  if (!report.updatedAt || typeof report.updatedAt !== 'string') {
    errors.push('Report missing updatedAt timestamp');
  }

  // Validate patient info
  if (!report.patientInfo) {
    errors.push('Report missing patientInfo');
  } else {
    errors.push(...validatePatientInfo(report.patientInfo));
  }

  // Validate tests array
  if (!Array.isArray(report.tests)) {
    errors.push('Report tests must be an array');
  } else {
    for (const test of report.tests) {
      errors.push(...validateReportTest(test));
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Creates an empty report with default values.
 * @param labCode - The lab code to assign
 * @returns A new Report with default structure
 */
export function createEmptyReport(labCode: number = 0): Report {
  const now = new Date().toISOString();
  return {
    id: '',
    labCode,
    patientInfo: {
      name: '',
      sex: 'male',
      age: 0,
      ageUnit: 'years',
      referredBy: '',
    },
    testDate: now.split('T')[0], // Just the date part
    createdAt: now,
    updatedAt: now,
    tests: [],
  };
}

// Export the ReportEngine interface for type checking
export interface ReportEngine {
  parseReport(json: string): Report;
  serializeReport(report: Report): string;
  prettyPrintReport(report: Report): string;
  validateReport(report: Report): ValidationResult;
  createEmptyReport(labCode?: number): Report;
}

// Default export as an object implementing the interface
export const reportEngine: ReportEngine = {
  parseReport,
  serializeReport,
  prettyPrintReport,
  validateReport,
  createEmptyReport,
};

export default reportEngine;
