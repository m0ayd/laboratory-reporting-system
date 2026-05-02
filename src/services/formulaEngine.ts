/**
 * Formula Engine Service
 * 
 * Evaluates mathematical formulas with field references, handles precision rounding,
 * and provides graceful degradation for non-numeric inputs.
 * 
 * Requirements: 3.5, 3.6, 13.3, 13.4, 17.1, 17.2, 17.3, 17.4
 */

import { FormulaResult, ValidationResult } from '../types';

// Regex to match field references like [PT], [Control PT], [Field Name]
const FIELD_REFERENCE_REGEX = /\[([^\]]+)\]/g;

// Regex to validate formula syntax (basic mathematical expression with field refs)
const VALID_FORMULA_CHARS = /^[\s\d+\-*/().^[\]a-zA-Z\u0600-\u06FF_]+$/;

/**
 * Extracts all field references from a formula string.
 * Field references are enclosed in square brackets, e.g., [PT], [Control PT]
 * 
 * @param formula - The formula string to parse
 * @returns Array of field names referenced in the formula
 */
export function extractFieldReferences(formula: string): string[] {
  const references: string[] = [];
  let match: RegExpExecArray | null;
  
  // Reset regex state
  FIELD_REFERENCE_REGEX.lastIndex = 0;
  
  while ((match = FIELD_REFERENCE_REGEX.exec(formula)) !== null) {
    const fieldName = match[1].trim();
    if (fieldName && !references.includes(fieldName)) {
      references.push(fieldName);
    }
  }
  
  return references;
}

/**
 * Validates a formula string for syntax correctness.
 * 
 * @param formula - The formula to validate
 * @param availableFields - List of available field names that can be referenced
 * @returns ValidationResult with isValid flag and any errors
 */
export function validateFormula(formula: string, availableFields: string[] = []): ValidationResult {
  const errors: string[] = [];
  
  if (!formula || typeof formula !== 'string') {
    errors.push('Formula must be a non-empty string');
    return { isValid: false, errors };
  }
  
  const trimmedFormula = formula.trim();
  
  if (trimmedFormula.length === 0) {
    errors.push('Formula cannot be empty');
    return { isValid: false, errors };
  }
  
  // Check for valid characters
  if (!VALID_FORMULA_CHARS.test(trimmedFormula)) {
    errors.push('Formula contains invalid characters');
  }
  
  // Check for balanced brackets
  let bracketCount = 0;
  for (const char of trimmedFormula) {
    if (char === '[') bracketCount++;
    if (char === ']') bracketCount--;
    if (bracketCount < 0) {
      errors.push('Formula has unbalanced brackets');
      break;
    }
  }
  if (bracketCount !== 0) {
    errors.push('Formula has unbalanced brackets');
  }
  
  // Check for balanced parentheses
  let parenCount = 0;
  for (const char of trimmedFormula) {
    if (char === '(') parenCount++;
    if (char === ')') parenCount--;
    if (parenCount < 0) {
      errors.push('Formula has unbalanced parentheses');
      break;
    }
  }
  if (parenCount !== 0) {
    errors.push('Formula has unbalanced parentheses');
  }
  
  // Check that all referenced fields exist (if availableFields provided)
  if (availableFields.length > 0) {
    const referencedFields = extractFieldReferences(trimmedFormula);
    for (const field of referencedFields) {
      if (!availableFields.includes(field)) {
        errors.push(`Formula references unknown field: "${field}"`);
      }
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Rounds a number to medical-standard precision (2 decimal places).
 * Uses standard rounding rules: 1.245 → 1.25, 1.244 → 1.24
 * 
 * Requirements: 17.1, 17.2
 * 
 * @param value - The number to round
 * @param decimals - Number of decimal places (default: 2)
 * @returns The rounded number
 */
export function roundToMedicalPrecision(value: number, decimals: number = 2): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}


/**
 * Safely evaluates a mathematical expression string.
 * Handles basic arithmetic operations: +, -, *, /, ^, ()
 * 
 * @param expression - The mathematical expression to evaluate
 * @returns The calculated result or null if evaluation fails
 */
function safeEvaluate(expression: string): number | null {
  try {
    // Replace ^ with ** for exponentiation
    let sanitized = expression.replace(/\^/g, '**');
    
    // Remove any remaining whitespace
    sanitized = sanitized.replace(/\s+/g, '');
    
    // Validate that only safe characters remain
    if (!/^[\d+\-*/().]+$/.test(sanitized)) {
      return null;
    }
    
    // Check for empty expression
    if (sanitized.length === 0) {
      return null;
    }
    
    // Check for division by zero patterns
    if (/\/0(?![.\d])/.test(sanitized) || /\/0$/.test(sanitized)) {
      return null;
    }
    
    // Use Function constructor for safe evaluation
    // This is safer than eval() as it creates a new scope
    const result = new Function(`"use strict"; return (${sanitized})`)();
    
    if (typeof result !== 'number' || !Number.isFinite(result)) {
      return null;
    }
    
    return result;
  } catch {
    return null;
  }
}

/**
 * Checks if a string represents a valid numeric value.
 * 
 * @param value - The string to check
 * @returns true if the string is a valid number
 */
function isNumericValue(value: string): boolean {
  if (typeof value !== 'string' || value.trim() === '') {
    return false;
  }
  const num = parseFloat(value);
  return !isNaN(num) && isFinite(num);
}

/**
 * Evaluates a formula with field references replaced by actual values.
 * 
 * Requirements: 3.5, 13.3, 13.4, 17.1, 17.2, 17.3
 * 
 * @param formula - The formula string with field references (e.g., "[PT] * 1.1")
 * @param fieldValues - Record mapping field names to their string values
 * @returns FormulaResult with success status, calculated value, and rounded display value
 */
export function evaluate(formula: string, fieldValues: Record<string, string>): FormulaResult {
  if (!formula || typeof formula !== 'string') {
    return {
      success: false,
      error: 'Invalid formula: must be a non-empty string',
    };
  }
  
  const trimmedFormula = formula.trim();
  
  if (trimmedFormula.length === 0) {
    return {
      success: false,
      error: 'Formula is empty',
    };
  }
  
  // Extract all field references
  const fieldRefs = extractFieldReferences(trimmedFormula);
  
  // Check if all referenced fields have numeric values
  for (const fieldName of fieldRefs) {
    const value = fieldValues[fieldName];
    
    if (value === undefined || value === null) {
      return {
        success: false,
        error: `Missing value for field: "${fieldName}"`,
      };
    }
    
    if (!isNumericValue(value)) {
      // Graceful degradation: return failure when non-numeric input
      // The caller should display the raw input value
      return {
        success: false,
        error: `Non-numeric value for field "${fieldName}": "${value}"`,
      };
    }
  }
  
  // Replace field references with their numeric values
  let expression = trimmedFormula;
  
  // Reset regex state
  FIELD_REFERENCE_REGEX.lastIndex = 0;
  
  expression = expression.replace(FIELD_REFERENCE_REGEX, (_match, fieldName) => {
    const value = fieldValues[fieldName.trim()];
    return parseFloat(value).toString();
  });
  
  // Evaluate the expression
  const result = safeEvaluate(expression);
  
  if (result === null) {
    return {
      success: false,
      error: 'Failed to evaluate formula expression',
    };
  }
  
  // Round to medical precision (2 decimal places)
  const roundedValue = roundToMedicalPrecision(result);
  
  return {
    success: true,
    value: result,
    roundedValue: roundedValue.toFixed(2),
  };
}

// Export the FormulaEngine interface for type checking
export interface FormulaEngine {
  evaluate(formula: string, fieldValues: Record<string, string>): FormulaResult;
  validateFormula(formula: string, availableFields?: string[]): ValidationResult;
  extractFieldReferences(formula: string): string[];
  roundToMedicalPrecision(value: number, decimals?: number): number;
  getDisplayValue(manualValue: string, calculatedValue: string | undefined, isOverridden: boolean): string;
  shouldMarkAsOverridden(currentValue: string, calculatedValue: string | undefined, hasFormula: boolean): boolean;
  processFieldUpdate(newValue: string, formula: string | undefined, fieldValues: Record<string, string>, wasOverridden: boolean): { value: string; calculatedValue: string | undefined; isOverridden: boolean };
  recalculateField(currentValue: string, formula: string | undefined, fieldValues: Record<string, string>, isOverridden: boolean): { value: string; calculatedValue: string | undefined; isOverridden: boolean };
  evaluateWithFallback(formula: string | undefined, fieldValues: Record<string, string>, rawInputValue: string): string;
  canEvaluateFormula(formula: string | undefined, fieldValues: Record<string, string>): boolean;
  getFormulaFailureReason(formula: string | undefined, fieldValues: Record<string, string>): { reason: 'no_formula' | 'missing_field' | 'non_numeric' | 'invalid_expression' | 'division_by_zero'; details?: string };
}

// Default export as an object implementing the interface
export const formulaEngine: FormulaEngine = {
  evaluate,
  validateFormula,
  extractFieldReferences,
  roundToMedicalPrecision,
  getDisplayValue,
  shouldMarkAsOverridden,
  processFieldUpdate,
  recalculateField,
  evaluateWithFallback,
  canEvaluateFormula,
  getFormulaFailureReason,
};

export default formulaEngine;
// Formula Override Handling
// Requirements: 3.6, 17.4
// ============================================

/**
 * Determines the display value for a field, respecting override status.
 * When isOverridden is true, the manual value is preserved.
 * When isOverridden is false, the calculated value is used if available.
 * 
 * Requirements: 3.6, 17.4
 * 
 * @param manualValue - The value manually entered by the user
 * @param calculatedValue - The value calculated by the formula engine
 * @param isOverridden - Whether the user has overridden the calculated value
 * @returns The value to display (manual if overridden, calculated otherwise)
 */
export function getDisplayValue(
  manualValue: string,
  calculatedValue: string | undefined,
  isOverridden: boolean
): string {
  // If user has overridden, always use manual value
  if (isOverridden) {
    return manualValue;
  }
  
  // If there's a calculated value and not overridden, use it
  if (calculatedValue !== undefined && calculatedValue !== '') {
    return calculatedValue;
  }
  
  // Fall back to manual value
  return manualValue;
}

/**
 * Determines if a field value should be marked as overridden.
 * A field is overridden when:
 * - It has a formula defined
 * - The user has manually changed the value from the calculated result
 * 
 * Requirements: 3.6
 * 
 * @param currentValue - The current value in the field
 * @param calculatedValue - The value calculated by the formula
 * @param hasFormula - Whether the field has a formula defined
 * @returns true if the field should be marked as overridden
 */
export function shouldMarkAsOverridden(
  currentValue: string,
  calculatedValue: string | undefined,
  hasFormula: boolean
): boolean {
  // No formula means no override concept
  if (!hasFormula) {
    return false;
  }
  
  // If no calculated value yet, not overridden
  if (calculatedValue === undefined || calculatedValue === '') {
    return false;
  }
  
  // Compare values - if different, it's overridden
  return currentValue !== calculatedValue;
}

/**
 * Processes a field value update, determining the new override status
 * and the value to store.
 * 
 * Requirements: 3.6, 17.4
 * 
 * @param newValue - The new value being entered
 * @param formula - The formula for this field (if any)
 * @param fieldValues - Current values of all fields for formula evaluation
 * @param _wasOverridden - Previous override status (reserved for future use)
 * @returns Object with the value to store, calculated value, and override status
 */
export function processFieldUpdate(
  newValue: string,
  formula: string | undefined,
  fieldValues: Record<string, string>,
  _wasOverridden: boolean
): {
  value: string;
  calculatedValue: string | undefined;
  isOverridden: boolean;
} {
  // No formula - just store the value
  if (!formula || formula.trim() === '') {
    return {
      value: newValue,
      calculatedValue: undefined,
      isOverridden: false,
    };
  }
  
  // Evaluate the formula
  const result = evaluate(formula, fieldValues);
  
  if (!result.success) {
    // Formula couldn't be evaluated - store raw value, no override
    return {
      value: newValue,
      calculatedValue: undefined,
      isOverridden: false,
    };
  }
  
  const calculatedValue = result.roundedValue!;
  
  // If user entered a value different from calculated, mark as overridden
  const isOverridden = newValue !== calculatedValue && newValue !== '';
  
  return {
    value: isOverridden ? newValue : calculatedValue,
    calculatedValue,
    isOverridden,
  };
}

/**
 * Recalculates a formula field value, preserving override if set.
 * Used when dependent field values change.
 * 
 * Requirements: 3.6, 17.4
 * 
 * @param currentValue - The current stored value
 * @param formula - The formula to evaluate
 * @param fieldValues - Current values of all fields
 * @param isOverridden - Whether the field is currently overridden
 * @returns Object with updated value, calculated value, and override status
 */
export function recalculateField(
  currentValue: string,
  formula: string | undefined,
  fieldValues: Record<string, string>,
  isOverridden: boolean
): {
  value: string;
  calculatedValue: string | undefined;
  isOverridden: boolean;
} {
  // No formula - return current state
  if (!formula || formula.trim() === '') {
    return {
      value: currentValue,
      calculatedValue: undefined,
      isOverridden: false,
    };
  }
  
  // Evaluate the formula
  const result = evaluate(formula, fieldValues);
  
  if (!result.success) {
    // Formula couldn't be evaluated - preserve current value
    return {
      value: currentValue,
      calculatedValue: undefined,
      isOverridden: false,
    };
  }
  
  const calculatedValue = result.roundedValue!;
  
  // If overridden, preserve the manual value
  if (isOverridden) {
    return {
      value: currentValue,
      calculatedValue,
      isOverridden: true,
    };
  }
  
  // Not overridden - update to new calculated value
  return {
    value: calculatedValue,
    calculatedValue,
    isOverridden: false,
  };
}


// ============================================
// Graceful Degradation for Non-Numeric Inputs
// Requirements: 13.3, 13.4
// ============================================

/**
 * Attempts to evaluate a formula, returning the raw input value on failure.
 * This provides graceful degradation when formula calculation is not possible.
 * 
 * Requirements: 13.3, 13.4
 * 
 * @param formula - The formula to evaluate
 * @param fieldValues - Current values of all fields
 * @param rawInputValue - The raw input value to return on failure
 * @returns The calculated value if successful, or the raw input value on failure
 */
export function evaluateWithFallback(
  formula: string | undefined,
  fieldValues: Record<string, string>,
  rawInputValue: string
): string {
  // No formula - return raw input
  if (!formula || formula.trim() === '') {
    return rawInputValue;
  }
  
  // Try to evaluate
  const result = evaluate(formula, fieldValues);
  
  // On success, return the rounded value
  if (result.success && result.roundedValue !== undefined) {
    return result.roundedValue;
  }
  
  // On failure (non-numeric input, division by zero, etc.), return raw input
  return rawInputValue;
}

/**
 * Checks if a formula can be evaluated with the given field values.
 * Useful for determining whether to show calculated or raw values.
 * 
 * @param formula - The formula to check
 * @param fieldValues - Current values of all fields
 * @returns true if the formula can be successfully evaluated
 */
export function canEvaluateFormula(
  formula: string | undefined,
  fieldValues: Record<string, string>
): boolean {
  if (!formula || formula.trim() === '') {
    return false;
  }
  
  const result = evaluate(formula, fieldValues);
  return result.success;
}

/**
 * Gets detailed information about why a formula evaluation failed.
 * Useful for debugging and user feedback.
 * 
 * @param formula - The formula that failed
 * @param fieldValues - The field values used in evaluation
 * @returns Object with failure reason and details
 */
export function getFormulaFailureReason(
  formula: string | undefined,
  fieldValues: Record<string, string>
): {
  reason: 'no_formula' | 'missing_field' | 'non_numeric' | 'invalid_expression' | 'division_by_zero';
  details?: string;
} {
  if (!formula || formula.trim() === '') {
    return { reason: 'no_formula' };
  }
  
  const result = evaluate(formula, fieldValues);
  
  if (result.success) {
    // This shouldn't happen if called after a failure, but handle it
    return { reason: 'no_formula', details: 'Formula evaluated successfully' };
  }
  
  const error = result.error || '';
  
  if (error.includes('Missing value for field')) {
    return { reason: 'missing_field', details: error };
  }
  
  if (error.includes('Non-numeric value')) {
    return { reason: 'non_numeric', details: error };
  }
  
  if (error.includes('division') || error.includes('zero')) {
    return { reason: 'division_by_zero', details: error };
  }
  
  return { reason: 'invalid_expression', details: error };
}
