/**
 * EditableCombobox Component
 * 
 * A hybrid dropdown component that allows both selection from predefined options
 * and manual text entry. Supports keyboard navigation for fast data entry workflow.
 * 
 * Uses React Portal to render dropdown at document body level to avoid clipping
 * by parent containers with overflow:hidden. Implements smart positioning to
 * flip the menu upward when there's not enough space below.
 * 
 * Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6
 */

import React, { useState, useRef, useEffect, useCallback, KeyboardEvent, ChangeEvent } from 'react';
import { createPortal } from 'react-dom';

export interface EditableComboboxProps {
  /** Current value of the input */
  value: string;
  /** Predefined options for the dropdown */
  options: string[];
  /** Callback when value changes */
  onChange: (value: string) => void;
  /** Placeholder text when empty */
  placeholder?: string;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Optional CSS class name */
  className?: string;
  /** Optional id for the input */
  id?: string;
  /** Optional name for the input */
  name?: string;
  /** Optional aria-label for accessibility */
  ariaLabel?: string;
}

interface DropdownPosition {
  top: number;
  left: number;
  width: number;
  openUpward: boolean;
}

/**
 * EditableCombobox - Hybrid dropdown with selection and manual entry
 * 
 * Features:
 * - Click dropdown arrow to show predefined options
 * - Click option to fill field instantly
 * - Field remains editable for custom values
 * - Tab key moves to next field for fast data entry
 * - Arrow keys, Enter, and Escape for dropdown navigation
 * - Portal-based rendering to avoid clipping issues
 * - Smart positioning (flips upward when near bottom)
 */
export const EditableCombobox: React.FC<EditableComboboxProps> = ({
  value,
  options,
  onChange,
  placeholder = '',
  disabled = false,
  className = '',
  id,
  name,
  ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [filteredOptions, setFilteredOptions] = useState<string[]>(options);
  const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition>({
    top: 0,
    left: 0,
    width: 0,
    openUpward: false,
  });
  
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Filter options based on current input value
  useEffect(() => {
    if (value.trim() === '') {
      setFilteredOptions(options);
    } else {
      const lowerValue = value.toLowerCase();
      const filtered = options.filter(option =>
        option.toLowerCase().includes(lowerValue)
      );
      setFilteredOptions(filtered);
    }
    // Reset highlighted index when options change
    setHighlightedIndex(-1);
  }, [value, options]);

  /**
   * Calculate dropdown position based on input element position
   * and available viewport space
   */
  const calculateDropdownPosition = useCallback(() => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const dropdownMaxHeight = 240; // max-h-60 = 15rem = 240px
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    
    // Determine if we should open upward
    const openUpward = spaceBelow < dropdownMaxHeight && spaceAbove > spaceBelow;
    
    setDropdownPosition({
      top: openUpward ? rect.top - 4 : rect.bottom + 4, // 4px gap
      left: rect.left,
      width: rect.width,
      openUpward,
    });
  }, []);

  // Update position when dropdown opens or window resizes/scrolls
  useEffect(() => {
    if (isOpen) {
      calculateDropdownPosition();
      
      const handlePositionUpdate = () => {
        calculateDropdownPosition();
      };

      window.addEventListener('resize', handlePositionUpdate);
      window.addEventListener('scroll', handlePositionUpdate, true);
      
      return () => {
        window.removeEventListener('resize', handlePositionUpdate);
        window.removeEventListener('scroll', handlePositionUpdate, true);
      };
    }
  }, [isOpen, calculateDropdownPosition]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      
      // Check if click is outside container
      if (containerRef.current && !containerRef.current.contains(target)) {
        // Also check if click is outside the portal dropdown
        if (listRef.current && !listRef.current.contains(target)) {
          setIsOpen(false);
          setHighlightedIndex(-1);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Scroll highlighted option into view
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && listRef.current) {
      const highlightedElement = listRef.current.children[highlightedIndex] as HTMLElement;
      if (highlightedElement) {
        highlightedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  /**
   * Handle input value change
   */
  const handleInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    // Open dropdown when typing
    if (!isOpen && newValue.length > 0) {
      setIsOpen(true);
    }
  }, [onChange, isOpen]);

  /**
   * Handle option selection from dropdown
   */
  const handleOptionSelect = useCallback((option: string) => {
    onChange(option);
    setIsOpen(false);
    setHighlightedIndex(-1);
    // Keep focus on input for continued editing
    inputRef.current?.focus();
  }, [onChange]);

  /**
   * Toggle dropdown visibility
   */
  const toggleDropdown = useCallback(() => {
    if (!disabled) {
      const newIsOpen = !isOpen;
      setIsOpen(newIsOpen);
      if (newIsOpen) {
        setHighlightedIndex(-1);
        inputRef.current?.focus();
        // Calculate position when opening
        setTimeout(calculateDropdownPosition, 0);
      }
    }
  }, [disabled, isOpen, calculateDropdownPosition]);

  /**
   * Handle keyboard navigation
   */
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          setHighlightedIndex(0);
          setTimeout(calculateDropdownPosition, 0);
        } else {
          setHighlightedIndex(prev =>
            prev < filteredOptions.length - 1 ? prev + 1 : prev
          );
        }
        break;

      case 'ArrowUp':
        e.preventDefault();
        if (isOpen) {
          setHighlightedIndex(prev => (prev > 0 ? prev - 1 : 0));
        }
        break;

      case 'Enter':
        e.preventDefault();
        if (isOpen && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          handleOptionSelect(filteredOptions[highlightedIndex]);
        } else {
          setIsOpen(false);
        }
        break;

      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setHighlightedIndex(-1);
        break;

      case 'Tab':
        setIsOpen(false);
        setHighlightedIndex(-1);
        break;

      default:
        break;
    }
  }, [isOpen, highlightedIndex, filteredOptions, handleOptionSelect, calculateDropdownPosition]);

  /**
   * Handle input focus
   */
  const handleFocus = useCallback(() => {
    // Optionally open dropdown on focus
    // setIsOpen(true);
  }, []);

  /**
   * Render dropdown menu using Portal
   */
  const renderDropdown = () => {
    if (!isOpen) return null;

    const dropdownContent = filteredOptions.length > 0 ? (
      <ul
        ref={listRef}
        id={id ? `${id}-listbox` : undefined}
        role="listbox"
        style={{
          position: 'fixed',
          top: dropdownPosition.openUpward ? 'auto' : dropdownPosition.top,
          bottom: dropdownPosition.openUpward ? `${window.innerHeight - dropdownPosition.top}px` : 'auto',
          left: dropdownPosition.left,
          width: dropdownPosition.width,
          zIndex: 9999,
        }}
        className="max-h-60 overflow-auto bg-white border border-gray-300 rounded-md shadow-lg"
      >
        {filteredOptions.map((option, index) => (
          <li
            key={option}
            role="option"
            aria-selected={index === highlightedIndex}
            onClick={() => handleOptionSelect(option)}
            onMouseEnter={() => setHighlightedIndex(index)}
            className={`
              px-3 py-2 cursor-pointer text-sm
              ${index === highlightedIndex
                ? 'bg-blue-500 text-white'
                : 'text-gray-900 hover:bg-gray-100'
              }
            `}
          >
            {option}
          </li>
        ))}
      </ul>
    ) : options.length > 0 ? (
      <div
        style={{
          position: 'fixed',
          top: dropdownPosition.openUpward ? 'auto' : dropdownPosition.top,
          bottom: dropdownPosition.openUpward ? `${window.innerHeight - dropdownPosition.top}px` : 'auto',
          left: dropdownPosition.left,
          width: dropdownPosition.width,
          zIndex: 9999,
        }}
        className="px-3 py-2 bg-white border border-gray-300 rounded-md shadow-lg text-sm text-gray-500"
      >
        No matching options
      </div>
    ) : null;

    return dropdownContent ? createPortal(dropdownContent, document.body) : null;
  };

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
    >
      {/* Input with dropdown button */}
      <div className="relative flex">
        <input
          ref={inputRef}
          type="text"
          id={id}
          name={name}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-autocomplete="list"
          aria-controls={id ? `${id}-listbox` : undefined}
          className={`
            w-full px-3 py-2 pr-10
            border border-gray-300 rounded-md
            focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
            disabled:bg-gray-100 disabled:cursor-not-allowed
            text-sm
          `}
        />
        
        {/* Dropdown toggle button */}
        <button
          type="button"
          onClick={toggleDropdown}
          disabled={disabled}
          tabIndex={-1}
          aria-label="Toggle dropdown"
          className={`
            absolute right-0 top-0 h-full px-2
            flex items-center justify-center
            text-gray-500 hover:text-gray-700
            disabled:cursor-not-allowed disabled:text-gray-300
            focus:outline-none
          `}
        >
          <svg
            className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>
      </div>

      {/* Dropdown rendered via Portal */}
      {renderDropdown()}
    </div>
  );
};

export default EditableCombobox;
