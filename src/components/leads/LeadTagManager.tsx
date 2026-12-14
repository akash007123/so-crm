import React, { useMemo, useState } from 'react';
import { Check, Loader2, Pencil, Plus, Settings2, Tag, Trash2, X } from 'lucide-react';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
} from '../ui/CrmDesignSystem';
import { Modal } from '../ui/Primitives';
import type { LeadLabel, LeadLabelColor, WorkspaceLeadLabel } from '../../types/crm';

export const LEAD_LABEL_COLOR_ORDER: LeadLabelColor[] = [
  'indigo',
  'emerald',
  'amber',
  'rose',
  'sky',
  'violet',
  'teal',
  'orange',
  'slate',
];

export const LEAD_LABEL_PALETTE: Record<
  LeadLabelColor,
  {
    name: string;
    dot: string;
    chip: string;
    swatch: string;
  }
> = {
  indigo: {
    name: 'Indigo',
    dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]',
    chip: 'bg-[#635BDB]/10 text-[#4338CA] border-[#635BDB]/25 dark:bg-[#635BDB]/20 dark:text-[#C7D2FE] dark:border-[#635BDB]/40',
    swatch: 'bg-[#635BDB]',
  },
  emerald: {
    name: 'Emerald',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
    swatch: 'bg-emerald-500',
  },
  amber: {
    name: 'Amber',
    dot: 'bg-amber-500',
    chip: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
    swatch: 'bg-amber-500',
  },
  rose: {
    name: 'Rose',
    dot: 'bg-rose-500',
    chip: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
    swatch: 'bg-rose-500',
  },
  sky: {
    name: 'Sky',
    dot: 'bg-sky-500',
    chip: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70',
    swatch: 'bg-sky-500',
  },
  violet: {
    name: 'Violet',
    dot: 'bg-violet-500',
    chip: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
    swatch: 'bg-violet-500',
  },
  teal: {
    name: 'Teal',
    dot: 'bg-teal-500',
    chip: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/70',
    swatch: 'bg-teal-500',
  },
  orange: {
    name: 'Orange',
    dot: 'bg-orange-500',
    chip: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/70',
    swatch: 'bg-orange-500',
  },
  slate: {
    name: 'Slate',
    dot: 'bg-slate-500',
    chip: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    swatch: 'bg-slate-500',
  },
};

export function resolveLeadLabels(
  labels?: LeadLabel[],
  tags?: string[],
  workspaceLabels: WorkspaceLeadLabel[] = []
): LeadLabel[] {
  const colorByName = new Map<string, LeadLabelColor>();
  for (const w of workspaceLabels) {
    colorByName.set(w.name.toLowerCase(), w.color);
  }
  const seen = new Set<string>();
  const resolved: LeadLabel[] = [];

  if (Array.isArray(labels) && labels.length > 0) {
    for (const item of labels) {
      const name = item.name?.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const color =
        colorByName.get(key) ||
        (item.color && LEAD_LABEL_PALETTE[item.color] ? item.color : 'indigo');
      resolved.push({ name, color });
    }
    return resolved;
  }

  if (Array.isArray(tags) && tags.length > 0) {
    for (const t of tags) {
      const name = String(t || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      resolved.push({ name, color: colorByName.get(key) || 'indigo' });
    }
  }

  return resolved;
}

export function LeadTagChip({
  label,
  size = 'sm',
  active = false,
  onClick,
  onRemove,
}: {
  label: LeadLabel;
  size?: 'xs' | 'sm';
  active?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
}) {
  const style = LEAD_LABEL_PALETTE[label.color] || LEAD_LABEL_PALETTE.indigo;
  const sizeClass =
    size === 'xs'
      ? 'text-[10px] px-1.5 py-0.5 gap-1 leading-tight'
      : 'text-[11px] px-2 py-0.5 gap-1.5 leading-snug';

  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium max-w-[150px] transition-all ${style.chip} ${sizeClass} ${
        active ? 'ring-2 ring-[#635BDB]/50 ring-offset-1 dark:ring-offset-[#111827]' : ''
      } ${onClick ? 'cursor-pointer hover:brightness-95 dark:hover:brightness-110' : ''}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="truncate text-left focus:outline-none"
          title={`Filter leads by "${label.name}"`}
        >
          {label.name}
        </button>
      ) : (
        <span className="truncate">{label.name}</span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove tag ${label.name}`}
          className="ml-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 p-0.5 transition-colors shrink-0"
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </span>
  );
}

export function LeadTagsCell({
  labels,
  activeTagFilter,
  canEdit,
  onFilterByTag,
  onEditTags,
}: {
  labels: LeadLabel[];
  activeTagFilter?: string;
  canEdit?: boolean;
  onFilterByTag: (tagName: string) => void;
  onEditTags?: () => void;
}) {
  const visible = labels.slice(0, 2);
  const overflow = labels.length - visible.length;

  return (
    <div className="flex flex-wrap items-center gap-1 min-w-[120px] max-w-[210px]">
      {visible.map((lbl) => (
        <LeadTagChip
          key={lbl.name.toLowerCase()}
          label={lbl}
          size="xs"
          active={Boolean(
            activeTagFilter &&
              activeTagFilter !== 'All' &&
              activeTagFilter.toLowerCase() === lbl.name.toLowerCase()
          )}
          onClick={() => onFilterByTag(lbl.name)}
        />
      ))}
      {overflow > 0 && (
        <button
          type="button"
          onClick={onEditTags}
          title={labels.slice(2).map((l) => l.name).join(', ')}
          className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300 hover:border-[#635BDB] transition-colors"
        >
          +{overflow}
        </button>
      )}
      {canEdit && onEditTags && (
        <button
          type="button"
          onClick={onEditTags}
          title={labels.length > 0 ? 'Edit lead tags' : 'Add color-coded tags'}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-[10px] font-medium text-slate-500 dark:text-slate-400 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC] transition-colors"
        >
          <Plus className="h-2.5 w-2.5" />
          {labels.length === 0 && <span>Tag</span>}
        </button>
      )}
      {!canEdit && labels.length === 0 && (
        <span className="text-[11px] text-slate-400">—</span>
      )}
    </div>
  );
}

export function ColorSwatchPicker({
  value,
  onChange,
}: {
  value: LeadLabelColor;
  onChange: (color: LeadLabelColor) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Label color">
      {LEAD_LABEL_COLOR_ORDER.map((color) => {
        const meta = LEAD_LABEL_PALETTE[color];
        const selected = value === color;
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            title={meta.name}
            onClick={() => onChange(color)}
            className={`h-6 w-6 rounded-md flex items-center justify-center transition-transform ${meta.swatch} ${
              selected
                ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#111827] scale-105'
                : 'opacity-80 hover:opacity-100 hover:scale-105'
            }`}
          >
            {selected && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
          </button>
        );
      })}
    </div>
  );
}

export function LeadTagEditor({
  selectedLabels,
  workspaceLabels,
  canEdit,
  saving = false,
  onChange,
  onOpenLabelManager,
}: {
  selectedLabels: LeadLabel[];
  workspaceLabels: WorkspaceLeadLabel[];
  canEdit: boolean;
  saving?: boolean;
  onChange: (nextLabels: LeadLabel[]) => void;
  onOpenLabelManager?: () => void;
}) {
  const [customName, setCustomName] = useState('');
  const [customColor, setCustomColor] = useState<LeadLabelColor>('indigo');

  const selectedSet = useMemo(
    () => new Set(selectedLabels.map((l) => l.name.toLowerCase())),
    [selectedLabels]
  );

  const toggleWorkspaceLabel = (lbl: WorkspaceLeadLabel) => {
    if (!canEdit || saving) return;
    const key = lbl.name.toLowerCase();
    if (selectedSet.has(key)) {
      onChange(selectedLabels.filter((l) => l.name.toLowerCase() !== key));
    } else {
      onChange([...selectedLabels, { name: lbl.name, color: lbl.color }]);
    }
  };

  const removeLabel = (name: string) => {
    if (!canEdit || saving) return;
    const key = name.toLowerCase();
    onChange(selectedLabels.filter((l) => l.name.toLowerCase() !== key));
  };

  const handleAddCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customName.trim().slice(0, 40);
    if (!trimmed || !canEdit || saving) return;
    const key = trimmed.toLowerCase();
    if (selectedSet.has(key)) {
      setCustomName('');
      return;
    }
    const existingWorkspace = workspaceLabels.find((w) => w.name.toLowerCase() === key);
    onChange([
      ...selectedLabels,
      { name: existingWorkspace?.name || trimmed, color: existingWorkspace?.color || customColor },
    ]);
    setCustomName('');
  };

  return (
    <div className="space-y-3">
      {/* Applied tags */}
      <div className="flex flex-wrap items-center gap-1.5 min-h-[28px]">
        {selectedLabels.length === 0 ? (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            No tags assigned yet.
          </span>
        ) : (
          selectedLabels.map((lbl) => (
            <LeadTagChip
              key={lbl.name.toLowerCase()}
              label={lbl}
              size="sm"
              onRemove={canEdit ? () => removeLabel(lbl.name) : undefined}
            />
          ))
        )}
        {saving && (
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 ml-1">
            <Loader2 className="h-3 w-3 animate-spin text-[#635BDB]" />
            <span>Saving...</span>
          </span>
        )}
      </div>

      {canEdit && (
        <>
          {/* Quick-select workspace labels */}
          {workspaceLabels.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Workspace Labels (click to toggle)
                </p>
                {onOpenLabelManager && (
                  <button
                    type="button"
                    onClick={onOpenLabelManager}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
                  >
                    <Settings2 className="h-3 w-3" />
                    <span>Manage Labels</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {workspaceLabels.map((lbl) => {
                  const isAssigned = selectedSet.has(lbl.name.toLowerCase());
                  const palette = LEAD_LABEL_PALETTE[lbl.color] || LEAD_LABEL_PALETTE.indigo;
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      disabled={saving}
                      onClick={() => toggleWorkspaceLabel(lbl)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-medium transition-all ${
                        isAssigned
                          ? `${palette.chip} ring-1 ring-[#635BDB]/40`
                          : 'bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#635BDB]'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${palette.dot}`} />
                      <span>{lbl.name}</span>
                      {isAssigned && <Check className="h-3 w-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Create & attach a custom color-coded tag inline */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Create &amp; Attach Custom Tag
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                maxLength={40}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustom();
                  }
                }}
                placeholder="e.g. Q4 Priority, SaaS Buyer..."
                className={`${CRM_INPUT} flex-1`}
              />
              <button
                type="button"
                disabled={!customName.trim() || saving}
                onClick={() => handleAddCustom()}
                className={`${CRM_BTN_SECONDARY} shrink-0 disabled:opacity-50`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Tag</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ColorSwatchPicker value={customColor} onChange={setCustomColor} />
              {customName.trim() && (
                <LeadTagChip
                  label={{ name: customName.trim(), color: customColor }}
                  size="sm"
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function LabelManagerModal({
  open,
  onClose,
  labels,
  onCreateLabel,
  onUpdateLabel,
  onDeleteLabel,
}: {
  open: boolean;
  onClose: () => void;
  labels: WorkspaceLeadLabel[];
  onCreateLabel: (payload: { name: string; color: LeadLabelColor }) => Promise<void>;
  onUpdateLabel: (id: string, payload: { name: string; color: LeadLabelColor }) => Promise<void>;
  onDeleteLabel: (id: string) => Promise<void>;
}) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<LeadLabelColor>('indigo');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<LeadLabelColor>('indigo');
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await onCreateLabel({ name: newName.trim(), color: newColor });
      setNewName('');
      setNewColor('indigo');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (lbl: WorkspaceLeadLabel) => {
    setConfirmDeleteId(null);
    setEditingId(lbl.id);
    setEditName(lbl.name);
    setEditColor(lbl.color);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim()) return;
    setSavingEdit(true);
    try {
      await onUpdateLabel(id, { name: editName.trim(), color: editColor });
      setEditingId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteLabel(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Manage Lead Labels & Tags"
      subtitle="Create, recolor, or rename workspace labels. Edits automatically sync across all tagged leads."
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* Create New Label Form */}
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Tag className="h-3.5 w-3.5 text-[#635BDB]" />
              <span>Create New Label</span>
            </span>
            {newName.trim() && (
              <LeadTagChip label={{ name: newName.trim(), color: newColor }} size="sm" />
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
            <div>
              <label className={CRM_LABEL}>Label Name</label>
              <input
                type="text"
                required
                maxLength={40}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Enterprise, High Intent, Partner..."
                className={CRM_INPUT}
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={creating || !newName.trim()}
                className={`${CRM_BTN_PRIMARY} w-full sm:w-auto disabled:opacity-50`}
              >
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                <span>Create Label</span>
              </button>
            </div>
          </div>
          <div>
            <label className={CRM_LABEL}>Tag Color</label>
            <ColorSwatchPicker value={newColor} onChange={setNewColor} />
          </div>
        </form>

        {/* Existing Workspace Labels */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Workspace Labels ({labels.length})
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Changes cascade to leads immediately
            </span>
          </div>

          {labels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
              No workspace labels configured yet. Create your first color-coded label above.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] max-h-72 overflow-y-auto">
              {labels.map((lbl) => {
                const isEditing = editingId === lbl.id;
                const isConfirmingDelete = confirmDeleteId === lbl.id;

                return (
                  <div key={lbl.id} className="p-3 space-y-2.5">
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={40}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className={`${CRM_INPUT} flex-1`}
                          />
                          <button
                            type="button"
                            disabled={savingEdit || !editName.trim()}
                            onClick={() => handleSaveEdit(lbl.id)}
                            className={CRM_BTN_PRIMARY}
                          >
                            {savingEdit ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className={CRM_BTN_SECONDARY}
                          >
                            Cancel
                          </button>
                        </div>
                        <ColorSwatchPicker value={editColor} onChange={setEditColor} />
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <LeadTagChip label={{ name: lbl.name, color: lbl.color }} size="sm" />
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {lbl.usage_count ?? 0}{' '}
                            {(lbl.usage_count ?? 0) === 1 ? 'lead' : 'leads'}
                          </span>
                        </div>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                              Remove from leads too?
                            </span>
                            <button
                              type="button"
                              disabled={deletingId === lbl.id}
                              onClick={() => handleDelete(lbl.id)}
                              className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold transition-colors disabled:opacity-50"
                            >
                              {deletingId === lbl.id ? 'Deleting...' : 'Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(lbl)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#635BDB] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title={`Edit ${lbl.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(lbl.id);
                              }}
                              className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              title={`Delete ${lbl.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
          <button type="button" onClick={onClose} className={CRM_BTN_SECONDARY}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
