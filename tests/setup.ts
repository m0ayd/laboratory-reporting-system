/**
 * Test Setup File
 * 
 * Global setup for all tests including DOM environment setup
 * and common mocks.
 */

import { vi } from 'vitest';

// Mock global objects that might not be available in test environment
Object.defineProperty(global, 'crypto', {
  value: {
    randomUUID: () => 'test-uuid-' + Math.random().toString(36).substr(2, 9),
  },
});

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  error: vi.fn(),
  warn: vi.fn(),
  log: vi.fn(),
};

// Mock fetch for offline testing
global.fetch = vi.fn();

// Mock navigator for offline testing
Object.defineProperty(global, 'navigator', {
  value: {
    onLine: true,
  },
  writable: true,
});