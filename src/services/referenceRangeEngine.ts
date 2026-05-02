/**
 * Reference Range Engine Service
 * 
 * Determines appropriate reference ranges based on patient demographics (gender, age)
 * and detects abnormal values by comparing results against range bounds.
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7
 */

import {
  ReferenceRangeDefinition,
  TemplateField,
  Gender,
  AgeUnit,
  ReferenceRange,
  AbnormalResult,
} from '../types';

/**
 * Converts age to years for consistent comparison.
 * 
 * @param age - The age value
 * @param unit - The unit of the age (years, months, days)
 * @returns Age in years (as a decimal for precision)
 */
export function convertAgeToYears(age: number, unit: AgeUnit): number {
  switch (unit) {
    case 'years':
      return age;
    case 'months':
      return age / 12;
    case 'days':
      return age / 365;
    default:
      return age;
  }
}

/**
 * Checks if a patient's age falls within a reference range's age bounds.
 * 
 * @param patientAgeInYears - Patient's age in years
 * @param rangeAgeMin - Minimum age for the range (undefined = no minimum)
 * @param rangeAgeMax - Maximum age for the range (undefined = no maximum)
 * @returns true if the patient's age is within the range bounds
 */
function isAgeInRange(
  patientAgeInYears: number,
  rangeAgeMin?: number,
  rangeAgeMax?: number
): boolean {
  // If no age constraints, age always matches
  if (rangeAgeMin === undefined && rangeAgeMax === undefined) {
    return true;
  }
  
  // Check minimum age bound
  if (rangeAgeMin !== undefined && patientAgeInYears < rangeAgeMin) {
    return false;
  }
  
  // Check maximum age bound
  if (rangeAgeMax !== undefined && patientAgeInYears > rangeAgeMax) {
    return false;
  }
  
  return true;
}

/**
 * Checks if a reference range definition matches the patient's gender.
 * 
 * @param rangeGender - The gender specification of the range ('male', 'female', 'both')
 * @param patientGender - The patient's gender ('male', 'female')
 * @returns true if the range applies to the patient's gender
 */
function isGenderMatch(
  rangeGender: 'male' | 'female' | 'both',
  patientGender: Gender
): boolean {
  return rangeGender === 'both' || rangeGender === patientGender;
}

/**
 * Calculates a specificity score for a reference range definition.
 * Higher scores indicate more specific matches.
 * 
 * Priority: exact gender+age > gender only > both genders
 * 
 * @param range - The reference range definition
 * @param patientGender - The patient's gender
 * @returns A specificity score (higher = more specific)
 */
function calculateSpecificityScore(
  range: ReferenceRangeDefinition,
  patientGender: Gender
): number {
  let score = 0;
  
  // Gender specificity: exact match > 'both'
  if (range.gender === patientGender) {
    score += 10; // Exact gender match
  } else if (range.gender === 'both') {
    score += 1; // Generic gender match
  }
  
  // Age specificity: having age constraints adds specificity
  if (range.ageMin !== undefined || range.ageMax !== undefined) {
    score += 5; // Has age constraints
    
    // Narrower age ranges are more specific
    if (range.ageMin !== undefined && range.ageMax !== undefined) {
      score += 2; // Both bounds defined
    }
  }
  
  return score;
}

/**
 * Gets the most applicable reference range for a patient based on their demographics.
 * 
 * Priority order:
 * 1. Exact gender match + age match
 * 2. Exact gender match only
 * 3. 'Both' genders + age match
 * 4. 'Both' genders only
 * 
 * Requirements: 6.5, 6.6, 6.7
 * 
 * @param field - The template field containing reference range definitions
 * @param patientGender - The patient's gender
 * @param patientAge - The patient's age
 * @param ageUnit - The unit of the patient's age (default: 'years')
 * @returns The most applicable reference range, or null if none match
 */
export function getApplicableRange(
  field: TemplateField,
  patientGender: Gender,
  patientAge: number,
  ageUnit: AgeUnit = 'years'
): ReferenceRange | null {
  const { referenceRanges } = field;
  
  // No reference ranges defined
  if (!referenceRanges || referenceRanges.length === 0) {
    return null;
  }
  
  // Convert patient age to years for consistent comparison
  const patientAgeInYears = convertAgeToYears(patientAge, ageUnit);
  
  // Find all matching ranges
  const matchingRanges: Array<{
    range: ReferenceRangeDefinition;
    score: number;
  }> = [];
  
  for (const range of referenceRanges) {
    // Check gender match
    if (!isGenderMatch(range.gender, patientGender)) {
      continue;
    }
    
    // Check age match
    if (!isAgeInRange(patientAgeInYears, range.ageMin, range.ageMax)) {
      continue;
    }
    
    // Calculate specificity score
    const score = calculateSpecificityScore(range, patientGender);
    matchingRanges.push({ range, score });
  }
  
  // No matching ranges found
  if (matchingRanges.length === 0) {
    return null;
  }
  
  // Sort by specificity score (descending) and pick the most specific
  matchingRanges.sort((a, b) => b.score - a.score);
  const bestMatch = matchingRanges[0].range;
  
  // Convert to ReferenceRange format
  return {
    min: bestMatch.min,
    max: bestMatch.max,
    displayText: bestMatch.displayText,
  };
}


/**
 * Parses a string value to a number for comparison.
 * Returns null if the value is not a valid number.
 * 
 * @param value - The string value to parse
 * @returns The parsed number, or null if invalid
 */
function parseNumericValue(value: string): number | null {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  
  const num = parseFloat(value);
  
  if (isNaN(num) || !isFinite(num)) {
    return null;
  }
  
  return num;
}

/**
 * Determines if a test result value is abnormal based on reference range bounds.
 * 
 * Handles partial ranges:
 * - Min only: value is abnormal if below min (low)
 * - Max only: value is abnormal if above max (high)
 * - Both: value is abnormal if below min (low) or above max (high)
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4
 * 
 * @param value - The test result value as a string
 * @param range - The reference range to compare against (null = no range defined)
 * @returns AbnormalResult with isAbnormal flag and direction ('high' or 'low')
 */
export function isAbnormal(
  value: string,
  range: ReferenceRange | null
): AbnormalResult {
  // No range defined - cannot determine abnormality
  if (range === null) {
    return { isAbnormal: false };
  }
  
  // Parse the value to a number
  const numericValue = parseNumericValue(value);
  
  // Non-numeric values cannot be compared - not abnormal
  if (numericValue === null) {
    return { isAbnormal: false };
  }
  
  // No bounds defined - cannot determine abnormality
  if (range.min === undefined && range.max === undefined) {
    return { isAbnormal: false };
  }
  
  // Check if below minimum (low)
  if (range.min !== undefined && numericValue < range.min) {
    return {
      isAbnormal: true,
      direction: 'low',
    };
  }
  
  // Check if above maximum (high)
  if (range.max !== undefined && numericValue > range.max) {
    return {
      isAbnormal: true,
      direction: 'high',
    };
  }
  
  // Value is within range - not abnormal
  return { isAbnormal: false };
}

/**
 * Convenience function to check abnormality using a field and patient demographics.
 * Combines getApplicableRange and isAbnormal into a single call.
 * 
 * @param value - The test result value
 * @param field - The template field with reference ranges
 * @param patientGender - The patient's gender
 * @param patientAge - The patient's age
 * @param ageUnit - The unit of the patient's age
 * @returns AbnormalResult with isAbnormal flag and direction
 */
export function checkAbnormality(
  value: string,
  field: TemplateField,
  patientGender: Gender,
  patientAge: number,
  ageUnit: AgeUnit = 'years'
): AbnormalResult {
  const range = getApplicableRange(field, patientGender, patientAge, ageUnit);
  return isAbnormal(value, range);
}

// Export the ReferenceRangeEngine interface for type checking
export interface ReferenceRangeEngine {
  getApplicableRange(
    field: TemplateField,
    patientGender: Gender,
    patientAge: number,
    ageUnit?: AgeUnit
  ): ReferenceRange | null;
  
  isAbnormal(
    value: string,
    range: ReferenceRange | null
  ): AbnormalResult;
  
  checkAbnormality(
    value: string,
    field: TemplateField,
    patientGender: Gender,
    patientAge: number,
    ageUnit?: AgeUnit
  ): AbnormalResult;
  
  convertAgeToYears(age: number, unit: AgeUnit): number;
}

// Default export as an object implementing the interface
export const referenceRangeEngine: ReferenceRangeEngine = {
  getApplicableRange,
  isAbnormal,
  checkAbnormality,
  convertAgeToYears,
};

export default referenceRangeEngine;
