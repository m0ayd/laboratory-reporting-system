/**
 * TestSelectionPanel Component
 * 
 * Left panel of the 3-panel dashboard layout for selecting tests.
 * Displays templates grouped by category with checkbox selection,
 * filter/search functionality, and drag-and-drop category reordering.
 * 
 * Requirements: 4.1, 4.2
 */

import React, { useState, useMemo, useCallback, ChangeEvent, useEffect } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { TestTemplate } from '../../types';

export interface TestSelectionPanelProps {
  /** Available test templates */
  templates: TestTemplate[];
  /** IDs of currently selected tests */
  selectedTests: string[];
  /** Callback when a test is toggled */
  onTestToggle: (templateId: string) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Custom category order from settings */
  categoryOrder?: string[];
  /** Callback when category order changes */
  onCategoryOrderChange?: (newOrder: string[]) => void;
}

/**
 * Groups templates by their category
 */
function groupTemplatesByCategory(templates: TestTemplate[]): Map<string, TestTemplate[]> {
  const grouped = new Map<string, TestTemplate[]>();
  
  for (const template of templates) {
    const category = template.category || 'Uncategorized';
    const existing = grouped.get(category) || [];
    existing.push(template);
    grouped.set(category, existing);
  }
  
  // Sort templates within each category by name
  for (const [category, categoryTemplates] of grouped) {
    grouped.set(category, categoryTemplates.sort((a, b) => a.name.localeCompare(b.name)));
  }
  
  return grouped;
}

/**
 * Sortable Category Item Component
 */
interface SortableCategoryProps {
  category: string;
  categoryTemplates: TestTemplate[];
  isCollapsed: boolean;
  selectedCount: number;
  onToggleCollapse: () => void;
  onTemplateToggle: (templateId: string) => void;
  isSelected: (templateId: string) => boolean;
}

const SortableCategory: React.FC<SortableCategoryProps> = ({
  category,
  categoryTemplates,
  isCollapsed,
  selectedCount,
  onToggleCollapse,
  onTemplateToggle,
  isSelected,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 'auto',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`border-b border-gray-100 last:border-b-0 ${isDragging ? 'bg-blue-50 shadow-lg rounded-lg' : ''}`}
    >
      {/* Category Header */}
      <div className="flex items-center bg-gray-50 hover:bg-gray-100 transition-colors">
        {/* Drag Handle */}
        <div
          {...attributes}
          {...listeners}
          className="px-2 py-3 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600"
          title="Drag to reorder"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z" />
          </svg>
        </div>
        
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex-1 px-2 py-3 flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <svg
              className={`w-4 h-4 text-gray-500 transition-transform ${isCollapsed ? '' : 'rotate-90'}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <span className="font-medium text-gray-700">{category}</span>
            <span className="text-xs text-gray-500">({categoryTemplates.length})</span>
          </div>
          {selectedCount > 0 && (
            <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
              {selectedCount}
            </span>
          )}
        </button>
      </div>
      
      {/* Category Templates */}
      {!isCollapsed && (
        <div className="py-1">
          {categoryTemplates.map(template => (
            <label
              key={template.id}
              className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={isSelected(template.id)}
                onChange={() => onTemplateToggle(template.id)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-gray-800 truncate">
                  {template.name}
                </div>
                {template.nameArabic && (
                  <div className="text-xs text-gray-500 truncate font-arabic" dir="rtl">
                    {template.nameArabic}
                  </div>
                )}
              </div>
              {template.isComplex && (
                <span className="px-1.5 py-0.5 text-xs bg-amber-100 text-amber-700 rounded" title="Full page layout">
                  Complex
                </span>
              )}
            </label>
          ))}
        </div>
      )}
    </div>
  );
};


/**
 * TestSelectionPanel - Left panel for test selection
 * 
 * Features:
 * - Templates grouped by category
 * - Checkbox selection for multiple tests
 * - Search/filter functionality
 * - Collapsible category sections
 * - Drag-and-drop category reordering
 * - React.memo for performance optimization
 */
export const TestSelectionPanel: React.FC<TestSelectionPanelProps> = React.memo(({
  templates,
  selectedTests,
  onTestToggle,
  isLoading = false,
  categoryOrder,
  onCategoryOrderChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  // Start with all categories collapsed - will be populated when templates load
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string> | null>(null);
  const [localCategoryOrder, setLocalCategoryOrder] = useState<string[]>([]);

  // Setup drag sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  /**
   * Filter templates based on search query (Deep Search)
   * Searches through: category names, template names, and sub-test/field names
   * Case-insensitive, works for both Arabic and English
   */
  const filteredTemplates = useMemo(() => {
    if (!searchQuery.trim()) {
      return templates;
    }
    
    const query = searchQuery.toLowerCase().trim();
    const queryArabic = searchQuery.trim(); // Keep original for Arabic matching
    
    return templates.filter(template => {
      // Match template name (English)
      if (template.name.toLowerCase().includes(query)) {
        return true;
      }
      
      // Match template name (Arabic)
      if (template.nameArabic && template.nameArabic.includes(queryArabic)) {
        return true;
      }
      
      // Match category name
      if (template.category.toLowerCase().includes(query)) {
        return true;
      }
      
      // Deep Search: Match sub-test/field names (English and Arabic)
      if (template.fields && Array.isArray(template.fields)) {
        for (const field of template.fields) {
          // Match field name (English)
          if (field.name && field.name.toLowerCase().includes(query)) {
            return true;
          }
          // Match field name (Arabic)
          if (field.nameArabic && field.nameArabic.includes(queryArabic)) {
            return true;
          }
        }
      }
      
      return false;
    });
  }, [templates, searchQuery]);

  /**
   * Group filtered templates by category
   */
  const groupedTemplates = useMemo(() => {
    return groupTemplatesByCategory(filteredTemplates);
  }, [filteredTemplates]);

  /**
   * Get sorted category names based on custom order or alphabetical
   */
  const sortedCategories = useMemo(() => {
    const allCategories = Array.from(groupedTemplates.keys());
    
    // If we have a custom order, use it
    if (localCategoryOrder.length > 0) {
      // Sort by custom order, putting unknown categories at the end
      return allCategories.sort((a, b) => {
        const indexA = localCategoryOrder.indexOf(a);
        const indexB = localCategoryOrder.indexOf(b);
        
        // If both are in the order, sort by their position
        if (indexA !== -1 && indexB !== -1) {
          return indexA - indexB;
        }
        // If only a is in the order, it comes first
        if (indexA !== -1) return -1;
        // If only b is in the order, it comes first
        if (indexB !== -1) return 1;
        // If neither is in the order, sort alphabetically
        return a.localeCompare(b);
      });
    }
    
    return allCategories.sort();
  }, [groupedTemplates, localCategoryOrder]);

  // Initialize local category order from props or from available categories
  useEffect(() => {
    if (categoryOrder && categoryOrder.length > 0) {
      setLocalCategoryOrder(categoryOrder);
    } else if (sortedCategories.length > 0 && localCategoryOrder.length === 0) {
      // Initialize with current sorted categories if no saved order
      const allCategories = Array.from(groupedTemplates.keys()).sort();
      setLocalCategoryOrder(allCategories);
    }
  }, [categoryOrder, groupedTemplates]);

  // Initialize all categories as collapsed when templates first load
  useEffect(() => {
    if (collapsedCategories === null && groupedTemplates.size > 0) {
      // Start with all categories collapsed
      const allCategories = Array.from(groupedTemplates.keys());
      setCollapsedCategories(new Set(allCategories));
    }
  }, [groupedTemplates, collapsedCategories]);

  /**
   * Handle drag end - reorder categories
   */
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = sortedCategories.indexOf(active.id as string);
      const newIndex = sortedCategories.indexOf(over.id as string);
      
      const newOrder = arrayMove(sortedCategories, oldIndex, newIndex);
      setLocalCategoryOrder(newOrder);
      
      // Notify parent of order change
      if (onCategoryOrderChange) {
        onCategoryOrderChange(newOrder);
      }
    }
  }, [sortedCategories, onCategoryOrderChange]);

  /**
   * Handle search input change
   */
  const handleSearchChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  /**
   * Clear search query
   */
  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  /**
   * Toggle category collapse state
   */
  const toggleCategory = useCallback((category: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev || []);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);

  /**
   * Handle checkbox change for a template
   */
  const handleTemplateToggle = useCallback((templateId: string) => {
    onTestToggle(templateId);
  }, [onTestToggle]);

  /**
   * Check if a template is selected
   */
  const isSelected = useCallback((templateId: string) => {
    return selectedTests.includes(templateId);
  }, [selectedTests]);

  /**
   * Get count of selected tests in a category
   */
  const getSelectedCountInCategory = useCallback((category: string) => {
    const categoryTemplates = groupedTemplates.get(category) || [];
    return categoryTemplates.filter(t => selectedTests.includes(t.id)).length;
  }, [groupedTemplates, selectedTests]);

  if (isLoading) {
    return (
      <div className="h-full flex flex-col bg-white border-r border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800">Test Selection</h2>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-gray-500">Loading templates...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white border-r border-gray-200">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Test Selection</h2>
        
        {/* Search Input */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search tests, categories, or sub-tests..."
            className="w-full px-3 py-2 pl-9 pr-8 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
          {/* Search Icon */}
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          {/* Clear Button */}
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
              aria-label="Clear search"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        
        {/* Selected count */}
        {selectedTests.length > 0 && (
          <div className="mt-2 text-sm text-blue-600">
            {selectedTests.length} test{selectedTests.length !== 1 ? 's' : ''} selected
          </div>
        )}
        
        {/* Drag hint */}
        {!searchQuery && sortedCategories.length > 1 && (
          <div className="mt-2 text-xs text-gray-400 flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z" />
            </svg>
            Drag categories to reorder
          </div>
        )}
      </div>

      {/* Template List */}
      <div className="flex-1 overflow-y-auto">
        {sortedCategories.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            {searchQuery ? 'No tests match your search' : 'No templates available'}
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sortedCategories}
              strategy={verticalListSortingStrategy}
            >
              {sortedCategories.map(category => {
                const categoryTemplates = groupedTemplates.get(category) || [];
                // Default to collapsed if collapsedCategories is null or category is in the set
                const isCollapsed = collapsedCategories === null || collapsedCategories.has(category);
                const selectedCount = getSelectedCountInCategory(category);
                
                return (
                  <SortableCategory
                    key={category}
                    category={category}
                    categoryTemplates={categoryTemplates}
                    isCollapsed={isCollapsed}
                    selectedCount={selectedCount}
                    onToggleCollapse={() => toggleCategory(category)}
                    onTemplateToggle={handleTemplateToggle}
                    isSelected={isSelected}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
});

export default TestSelectionPanel;
