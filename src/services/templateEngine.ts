/**
 * Template Engine Service
 * 
 * Manages test template operations including serialization, deserialization,
 * pretty-printing, and validation.
 * 
 * Requirements: 3.9, 3.10
 */

import {
  TestTemplate,
  TemplateField,
  ReferenceRangeDefinition,
  TableColumn,
  ValidationResult,
  FieldType,
} from '../types';

const VALID_FIELD_TYPES: FieldType[] = ['numeric', 'text', 'dropdown', 'table'];

/**
 * Parses a JSON string into a TestTemplate object.
 * @param json - The JSON string to parse
 * @returns The parsed TestTemplate
 * @throws Error if the JSON is invalid or malformed
 */
export function parseTemplate(json: string): TestTemplate {
  try {
    const parsed = JSON.parse(json);
    return parsed as TestTemplate;
  } catch (error) {
    throw new Error(`Failed to parse template JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Serializes a TestTemplate object to a JSON string.
 * @param template - The template to serialize
 * @returns The JSON string representation
 */
export function serializeTemplate(template: TestTemplate): string {
  return JSON.stringify(template);
}

/**
 * Pretty-prints a TestTemplate to formatted JSON for readability.
 * @param template - The template to format
 * @returns Formatted JSON string with 2-space indentation
 */
export function prettyPrintTemplate(template: TestTemplate): string {
  return JSON.stringify(template, null, 2);
}


/**
 * Validates a reference range definition.
 */
function validateReferenceRange(range: ReferenceRangeDefinition, fieldName: string): string[] {
  const errors: string[] = [];

  if (!range.id || typeof range.id !== 'string') {
    errors.push(`Field "${fieldName}": Reference range missing valid id`);
  }

  if (!['male', 'female', 'both'].includes(range.gender)) {
    errors.push(`Field "${fieldName}": Reference range has invalid gender "${range.gender}"`);
  }

  if (range.ageMin !== undefined && typeof range.ageMin !== 'number') {
    errors.push(`Field "${fieldName}": Reference range ageMin must be a number`);
  }

  if (range.ageMax !== undefined && typeof range.ageMax !== 'number') {
    errors.push(`Field "${fieldName}": Reference range ageMax must be a number`);
  }

  if (range.ageMin !== undefined && range.ageMax !== undefined && range.ageMin > range.ageMax) {
    errors.push(`Field "${fieldName}": Reference range ageMin cannot be greater than ageMax`);
  }

  if (range.min !== undefined && typeof range.min !== 'number') {
    errors.push(`Field "${fieldName}": Reference range min must be a number`);
  }

  if (range.max !== undefined && typeof range.max !== 'number') {
    errors.push(`Field "${fieldName}": Reference range max must be a number`);
  }

  if (range.min !== undefined && range.max !== undefined && range.min > range.max) {
    errors.push(`Field "${fieldName}": Reference range min cannot be greater than max`);
  }

  if (!range.displayText || typeof range.displayText !== 'string') {
    errors.push(`Field "${fieldName}": Reference range missing displayText`);
  }

  return errors;
}

/**
 * Validates a table column definition.
 */
function validateTableColumn(column: TableColumn, fieldName: string): string[] {
  const errors: string[] = [];

  if (!column.id || typeof column.id !== 'string') {
    errors.push(`Field "${fieldName}": Table column missing valid id`);
  }

  if (!column.name || typeof column.name !== 'string') {
    errors.push(`Field "${fieldName}": Table column missing name`);
  }

  if (typeof column.width !== 'number' || column.width <= 0) {
    errors.push(`Field "${fieldName}": Table column width must be a positive number`);
  }

  return errors;
}

/**
 * Validates a template field.
 */
function validateField(field: TemplateField): string[] {
  const errors: string[] = [];

  if (!field.id || typeof field.id !== 'string') {
    errors.push('Field missing valid id');
    return errors;
  }

  const fieldName = field.name || field.id;

  if (!field.name || typeof field.name !== 'string') {
    errors.push(`Field "${field.id}": missing name`);
  }

  if (!VALID_FIELD_TYPES.includes(field.type)) {
    errors.push(`Field "${fieldName}": invalid type "${field.type}". Must be one of: ${VALID_FIELD_TYPES.join(', ')}`);
  }

  if (typeof field.order !== 'number') {
    errors.push(`Field "${fieldName}": order must be a number`);
  }

  // Validate dropdown-specific requirements
  if (field.type === 'dropdown') {
    if (!field.dropdownOptions || !Array.isArray(field.dropdownOptions)) {
      errors.push(`Field "${fieldName}": dropdown type requires dropdownOptions array`);
    } else if (field.dropdownOptions.length === 0) {
      errors.push(`Field "${fieldName}": dropdown type requires at least one option`);
    }
  }

  // Validate table-specific requirements
  if (field.type === 'table') {
    if (!field.tableColumns || !Array.isArray(field.tableColumns)) {
      errors.push(`Field "${fieldName}": table type requires tableColumns array`);
    } else if (field.tableColumns.length === 0) {
      errors.push(`Field "${fieldName}": table type requires at least one column`);
    } else {
      for (const column of field.tableColumns) {
        errors.push(...validateTableColumn(column, fieldName));
      }
    }
  }

  // Validate reference ranges
  if (!Array.isArray(field.referenceRanges)) {
    errors.push(`Field "${fieldName}": referenceRanges must be an array`);
  } else {
    for (const range of field.referenceRanges) {
      errors.push(...validateReferenceRange(range, fieldName));
    }
  }

  return errors;
}


/**
 * Validates a TestTemplate object for correctness.
 * Checks required fields, field types, and structural integrity.
 * 
 * @param template - The template to validate
 * @returns ValidationResult with isValid flag and any errors
 */
export function validateTemplate(template: TestTemplate): ValidationResult {
  const errors: string[] = [];

  // Validate required top-level fields
  if (!template.id || typeof template.id !== 'string') {
    errors.push('Template missing valid id');
  }

  if (!template.name || typeof template.name !== 'string') {
    errors.push('Template missing name');
  }

  if (!template.category || typeof template.category !== 'string') {
    errors.push('Template missing category');
  }

  if (typeof template.isComplex !== 'boolean') {
    errors.push('Template isComplex must be a boolean');
  }

  if (!template.createdAt || typeof template.createdAt !== 'string') {
    errors.push('Template missing createdAt timestamp');
  }

  if (!template.updatedAt || typeof template.updatedAt !== 'string') {
    errors.push('Template missing updatedAt timestamp');
  }

  // Validate fields array
  if (!Array.isArray(template.fields)) {
    errors.push('Template fields must be an array');
  } else {
    // Check for duplicate field IDs
    const fieldIds = new Set<string>();
    for (const field of template.fields) {
      if (field.id && fieldIds.has(field.id)) {
        errors.push(`Duplicate field id: "${field.id}"`);
      }
      fieldIds.add(field.id);
      errors.push(...validateField(field));
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Creates an empty template with default values.
 * @returns A new TestTemplate with default structure
 */
export function createEmptyTemplate(): TestTemplate {
  const now = new Date().toISOString();
  return {
    id: '',
    name: '',
    nameArabic: '',
    category: '',
    isComplex: false,
    fields: [],
    createdAt: now,
    updatedAt: now,
  };
}

// Export the TemplateEngine interface for type checking
export interface TemplateEngine {
  parseTemplate(json: string): TestTemplate;
  serializeTemplate(template: TestTemplate): string;
  prettyPrintTemplate(template: TestTemplate): string;
  validateTemplate(template: TestTemplate): ValidationResult;
  createEmptyTemplate(): TestTemplate;
}

// Default export as an object implementing the interface
export const templateEngine: TemplateEngine = {
  parseTemplate,
  serializeTemplate,
  prettyPrintTemplate,
  validateTemplate,
  createEmptyTemplate,
};

export default templateEngine;
