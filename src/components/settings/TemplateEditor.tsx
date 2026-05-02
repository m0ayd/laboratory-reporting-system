/**
 * TemplateEditor — Guided Table Builder
 *
 * Simple, doctor-friendly interface for creating and editing lab test templates.
 * Supports: list view, create/edit/clone/delete, table-row builder, reference ranges per row.
 */

import React, { useState, useCallback } from 'react';
import type {
  TestTemplate, TemplateField, TableRow,
  ReferenceRangeDefinition, GenderOption,
} from '../../types';
import { ConfirmDialog } from '../common/ConfirmDialog';

// ─── constants ───────────────────────────────────────────────────────────────

const DEFAULT_CATEGORIES = [
  'Hematology', 'Chemistry', 'Diabetic Profile', 'Renal Profile',
  'Liver Profile', 'Lipid Profile', 'Thyroid Profile', 'Coagulation',
  'Virology', 'Urinalysis', 'Serology', 'Hormones', 'Vitamins',
  'Tumor Markers', 'Microbiology', 'Other',
];

const GENDER_OPTIONS: { value: GenderOption; label: string }[] = [
  { value: 'both', label: 'الجنسين' },
  { value: 'male', label: 'ذكر' },
  { value: 'female', label: 'أنثى' },
];

// ─── props ───────────────────────────────────────────────────────────────────

export interface TemplateEditorProps {
  templates: TestTemplate[];
  onSave: (template: TestTemplate) => Promise<void>;
  onDelete: (templateId: string) => Promise<void>;
  onReloadTemplates?: () => Promise<void>;
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function makeTableField(rows: TableRow[] = []): TemplateField {
  return { id: crypto.randomUUID(), name: 'Results', type: 'table', referenceRanges: [], tableRows: rows, order: 0 };
}

function makeRow(order: number): TableRow {
  return { id: crypto.randomUUID(), parameter: '', unit: '', referenceRanges: [], order };
}

function makeRange(): ReferenceRangeDefinition {
  return { id: crypto.randomUUID(), gender: 'both', displayText: '' };
}

function blankTemplate(): TestTemplate {
  return {
    id: crypto.randomUUID(), name: '', nameArabic: '',
    category: DEFAULT_CATEGORIES[0], isComplex: false, price: undefined,
    fields: [makeTableField([makeRow(0)])],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
}

function getTableField(template: TestTemplate): TemplateField {
  return template.fields.find(f => f.type === 'table') ?? makeTableField();
}

function getRows(template: TestTemplate): TableRow[] {
  return getTableField(template).tableRows ?? [];
}

function updateRows(template: TestTemplate, rows: TableRow[]): TestTemplate {
  const tableField = { ...getTableField(template), tableRows: rows };
  const otherFields = template.fields.filter(f => f.type !== 'table');
  return { ...template, fields: [...otherFields, tableField], updatedAt: new Date().toISOString() };
}

/**
 * Migrate a legacy template (fields-based) to the new tableRows structure.
 * Called when opening a legacy template for editing.
 * Non-table fields (numeric/text) become rows; existing tableRows are preserved.
 */
function migrateToTableRows(template: TestTemplate): TestTemplate {
  // Already has tableRows — nothing to do
  const existingTable = template.fields.find(f => f.type === 'table');
  if (existingTable?.tableRows && existingTable.tableRows.length > 0) return template;

  // Convert legacy fields to tableRows
  const legacyFields = template.fields
    .filter(f => f.type !== 'table')
    .sort((a, b) => a.order - b.order);

  if (legacyFields.length === 0) return template;

  const tableRows: TableRow[] = legacyFields.map((f, i) => ({
    id: crypto.randomUUID(),
    parameter: f.name,
    unit: f.unit ?? '',
    referenceRanges: f.referenceRanges ?? [],
    order: i,
  }));

  const tableField = makeTableField(tableRows);
  return {
    ...template,
    fields: [tableField],
  };
}

// ─── sub-components ──────────────────────────────────────────────────────────

/** Inline reference range editor for a single row */
const RangeEditor: React.FC<{
  ranges: ReferenceRangeDefinition[];
  onChange: (ranges: ReferenceRangeDefinition[]) => void;
}> = ({ ranges, onChange }) => {
  const add = () => onChange([...ranges, makeRange()]);
  const remove = (id: string) => onChange(ranges.filter(r => r.id !== id));
  const update = (id: string, patch: Partial<ReferenceRangeDefinition>) =>
    onChange(ranges.map(r => r.id === id ? { ...r, ...patch } : r));

  return (
    <div className="mt-1 space-y-1">
      {ranges.map(r => (
        <div key={r.id} className="flex items-center gap-1 flex-wrap">
          <select
            value={r.gender}
            onChange={e => update(r.id, { gender: e.target.value as GenderOption })}
            className="text-xs border border-gray-300 rounded px-1 py-0.5"
          >
            {GENDER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <input
            type="number" placeholder="عمر من" value={r.ageMin ?? ''}
            onChange={e => update(r.id, { ageMin: e.target.value ? Number(e.target.value) : undefined })}
            className="w-16 text-xs border border-gray-300 rounded px-1 py-0.5"
          />
          <input
            type="number" placeholder="عمر إلى" value={r.ageMax ?? ''}
            onChange={e => update(r.id, { ageMax: e.target.value ? Number(e.target.value) : undefined })}
            className="w-16 text-xs border border-gray-300 rounded px-1 py-0.5"
          />
          <input
            placeholder="المدى (مثال: 4-11)" value={r.displayText}
            onChange={e => update(r.id, { displayText: e.target.value })}
            className="flex-1 min-w-24 text-xs border border-gray-300 rounded px-1 py-0.5"
          />
          <button type="button" onClick={() => remove(r.id)} className="text-red-400 hover:text-red-600 text-xs px-1">✕</button>
        </div>
      ))}
      <button type="button" onClick={add} className="text-xs text-blue-600 hover:underline">+ إضافة مدى</button>
    </div>
  );
};

// ─── main component ───────────────────────────────────────────────────────────

export const TemplateEditor: React.FC<TemplateEditorProps> = ({ templates, onSave, onDelete, onReloadTemplates }) => {
  const [editing, setEditing] = useState<TestTemplate | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string; name: string }>({ isOpen: false, id: '', name: '' });
  const [searchTerm, setSearchTerm] = useState('');

  // ── list helpers ──────────────────────────────────────────────────────────

  const filtered = templates.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const grouped = filtered.reduce<Record<string, TestTemplate[]>>((acc, t) => {
    (acc[t.category] ??= []).push(t);
    return acc;
  }, {});

  // ── editor helpers ────────────────────────────────────────────────────────

  const rows = editing ? getRows(editing) : [];

  const setRows = useCallback((rows: TableRow[]) => {
    setEditing(prev => prev ? updateRows(prev, rows) : prev);
  }, []);

  const addRow = () => {
    setRows([...rows, makeRow(rows.length)]);
  };

  const removeRow = (id: string) => {
    setRows(rows.filter(r => r.id !== id).map((r, i) => ({ ...r, order: i })));
    if (expandedRow === id) setExpandedRow(null);
  };

  const updateRow = (id: string, patch: Partial<TableRow>) => {
    setRows(rows.map(r => r.id === id ? { ...r, ...patch } : r));
  };

  const moveRow = (id: string, dir: -1 | 1) => {
    const idx = rows.findIndex(r => r.id === id);
    if (idx < 0) return;
    const next = idx + dir;
    if (next < 0 || next >= rows.length) return;
    const copy = [...rows];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    setRows(copy.map((r, i) => ({ ...r, order: i })));
  };

  // ── save ──────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.name.trim()) { setError('اسم القالب مطلوب'); return; }
    if (rows.length === 0) { setError('يجب إضافة صف واحد على الأقل'); return; }
    if (rows.some(r => !r.parameter.trim())) { setError('جميع أسماء الفحوصات مطلوبة'); return; }

    // Check unique name (excluding self)
    const duplicate = templates.find(t => t.name.trim() === editing.name.trim() && t.id !== editing.id);
    if (duplicate) { setError('يوجد قالب بنفس الاسم'); return; }

    setIsSaving(true);
    setError('');
    try {
      await onSave({ ...editing, updatedAt: new Date().toISOString() });
      setEditing(null);
    } catch (e) {
      setError('فشل الحفظ');
    } finally {
      setIsSaving(false);
    }
  };

  // ── clone ─────────────────────────────────────────────────────────────────

  const handleClone = (t: TestTemplate) => {
    const clone: TestTemplate = {
      ...JSON.parse(JSON.stringify(t)),
      id: crypto.randomUUID(),
      name: `${t.name} (نسخة)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setEditing(migrateToTableRows(clone));
    setError('');
    setExpandedRow(null);
  };

  // ── delete ────────────────────────────────────────────────────────────────

  const handleDeleteConfirmed = async () => {
    await onDelete(deleteConfirm.id);
    setDeleteConfirm({ isOpen: false, id: '', name: '' });
    if (editing?.id === deleteConfirm.id) setEditing(null);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER: editor view
  // ─────────────────────────────────────────────────────────────────────────

  if (editing) {
    return (
      <div className="flex flex-col h-full">
        {/* Editor header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setEditing(null)} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <h2 className="text-lg font-semibold text-gray-800">
              {editing.name || 'قالب جديد'}
            </h2>
          </div>
          <button
            type="button" onClick={handleSave} disabled={isSaving}
            className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium"
          >
            {isSaving ? 'جاري الحفظ...' : 'حفظ القالب'}
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>
          )}

          {/* Basic info */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">معلومات القالب</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">اسم الفحص *</label>
                <input
                  value={editing.name}
                  onChange={e => setEditing(prev => prev ? { ...prev, name: e.target.value } : prev)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                  placeholder="مثال: CBC - WBC"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الاسم بالعربي</label>
                <input
                  value={editing.nameArabic ?? ''}
                  onChange={e => setEditing(prev => prev ? { ...prev, nameArabic: e.target.value } : prev)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                  placeholder="مثال: تعداد الدم الكامل"
                  dir="rtl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">التصنيف *</label>
                <select
                  value={editing.category}
                  onChange={e => setEditing(prev => prev ? { ...prev, category: e.target.value } : prev)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                >
                  {DEFAULT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">السعر (اختياري)</label>
                <input
                  type="number" min="0"
                  value={editing.price ?? ''}
                  onChange={e => setEditing(prev => prev ? { ...prev, price: e.target.value ? Number(e.target.value) : undefined } : prev)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                  placeholder="0"
                />
              </div>
            </div>
          </div>

          {/* Table builder */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">جدول الفحوصات</h3>
              <button
                type="button" onClick={addRow}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                إضافة صف
              </button>
            </div>

            {/* Column headers */}
            <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-gray-100 text-xs font-semibold text-gray-600 uppercase tracking-wide border-b border-gray-200">
              <div className="col-span-1 text-center">#</div>
              <div className="col-span-4">اسم الفحص (Parameter)</div>
              <div className="col-span-2">الوحدة (Unit)</div>
              <div className="col-span-4">المدى الطبيعي</div>
              <div className="col-span-1 text-center">إجراء</div>
            </div>

            {rows.length === 0 && (
              <div className="px-4 py-8 text-center text-gray-400 text-sm">
                لا توجد فحوصات — اضغط "إضافة صف" للبدء
              </div>
            )}

            {rows.map((row, idx) => (
              <div key={row.id} className="border-b border-gray-100 last:border-0">
                {/* Main row */}
                <div className="grid grid-cols-12 gap-2 px-4 py-2 items-center hover:bg-gray-50">
                  {/* Order controls */}
                  <div className="col-span-1 flex flex-col items-center gap-0.5">
                    <button type="button" onClick={() => moveRow(row.id, -1)} disabled={idx === 0}
                      className="text-gray-400 hover:text-gray-600 disabled:opacity-20 leading-none">▲</button>
                    <span className="text-xs text-gray-400">{idx + 1}</span>
                    <button type="button" onClick={() => moveRow(row.id, 1)} disabled={idx === rows.length - 1}
                      className="text-gray-400 hover:text-gray-600 disabled:opacity-20 leading-none">▼</button>
                  </div>

                  {/* Parameter */}
                  <div className="col-span-4">
                    <input
                      value={row.parameter}
                      onChange={e => updateRow(row.id, { parameter: e.target.value })}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none text-sm"
                      placeholder="مثال: WBC"
                    />
                  </div>

                  {/* Unit */}
                  <div className="col-span-2">
                    <input
                      value={row.unit}
                      onChange={e => updateRow(row.id, { unit: e.target.value })}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none text-sm"
                      placeholder="10^9/L"
                    />
                  </div>

                  {/* Range summary + expand */}
                  <div className="col-span-4">
                    <button
                      type="button"
                      onClick={() => setExpandedRow(expandedRow === row.id ? null : row.id)}
                      className="w-full text-left px-2 py-1.5 border border-gray-300 rounded text-sm hover:bg-gray-50 flex items-center justify-between"
                    >
                      <span className="text-gray-600 truncate">
                        {row.referenceRanges.length === 0
                          ? 'لا يوجد مدى — اضغط للإضافة'
                          : row.referenceRanges.map(r => r.displayText).filter(Boolean).join(' | ')}
                      </span>
                      <svg className={`w-3 h-3 text-gray-400 flex-shrink-0 transition-transform ${expandedRow === row.id ? 'rotate-180' : ''}`}
                        fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </div>

                  {/* Delete */}
                  <div className="col-span-1 flex justify-center">
                    <button type="button" onClick={() => removeRow(row.id)}
                      className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Expanded range editor */}
                {expandedRow === row.id && (
                  <div className="px-6 pb-3 bg-blue-50 border-t border-blue-100">
                    <p className="text-xs text-blue-700 font-medium mt-2 mb-1">المدى الطبيعي لـ {row.parameter || 'هذا الفحص'}</p>
                    <RangeEditor
                      ranges={row.referenceRanges}
                      onChange={ranges => updateRow(row.id, { referenceRanges: ranges })}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER: list view
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">
      {/* List header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white flex-shrink-0 gap-4">
        <h2 className="text-lg font-semibold text-gray-800 flex-shrink-0">قوالب التحاليل</h2>
        <div className="flex-1 max-w-sm">
          <input
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="بحث..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          {onReloadTemplates && (
            <button type="button" onClick={onReloadTemplates}
              className="px-3 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
              إعادة تحميل
            </button>
          )}
          <button type="button" onClick={() => { setEditing(blankTemplate()); setError(''); setExpandedRow(null); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            قالب جديد
          </button>
        </div>
      </div>

      {/* Template list */}
      <div className="flex-1 overflow-auto p-6">
        {Object.keys(grouped).length === 0 && (
          <div className="text-center py-16 text-gray-400">
            {searchTerm ? 'لا توجد نتائج' : 'لا توجد قوالب — أنشئ قالباً جديداً'}
          </div>
        )}

        {Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b)).map(([category, list]) => (
          <div key={category} className="mb-6">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-1">{category}</h3>
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              {list.map((t, idx) => (
                <div key={t.id} className={`flex items-center justify-between px-4 py-3 hover:bg-gray-50 ${idx < list.length - 1 ? 'border-b border-gray-100' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{t.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {t.nameArabic && <span className="ml-2">{t.nameArabic}</span>}
                      {t.price != null && <span className="text-green-600 font-medium">{t.price.toLocaleString()} SDG</span>}
                      {t.fields.find(f => f.type === 'table')?.tableRows && (
                        <span className="ml-2 text-gray-400">
                          {t.fields.find(f => f.type === 'table')?.tableRows?.length ?? 0} فحص
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 ml-3">
                    <button type="button" onClick={() => { setEditing(migrateToTableRows(JSON.parse(JSON.stringify(t)))); setError(''); setExpandedRow(null); }}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="تعديل">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button type="button" onClick={() => handleClone(t)}
                      className="p-1.5 text-gray-500 hover:bg-gray-100 rounded" title="نسخ">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                    {/* Only allow deleting user-created templates, not built-in ones */}
                    {!t.id.startsWith('template-') && (
                      <button type="button" onClick={() => setDeleteConfirm({ isOpen: true, id: t.id, name: t.name })}
                        className="p-1.5 text-red-400 hover:bg-red-50 rounded" title="حذف">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="حذف القالب"
        message={`هل أنت متأكد من حذف قالب "${deleteConfirm.name}"؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmText="حذف"
        variant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: '', name: '' })}
      />
    </div>
  );
};

export default TemplateEditor;
