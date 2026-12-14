import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_SELECT,
} from '../ui/CrmDesignSystem';
import { Modal } from '../ui/Primitives';

const ACCEPTED_EXTENSIONS = ['.json', '.csv', '.xlsx', '.xls'];
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

type DuplicateStrategy = 'skip' | 'update' | 'new_only';

interface TargetFieldDef {
  key: string;
  label: string;
  required: boolean;
  hint: string;
}

interface PreviewRow {
  rowNumber: number;
  displayName: string;
  leadName: string;
  company_name: string;
  category: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  city: string;
  lead_status: string;
  importStatus: 'valid' | 'invalid' | 'duplicate' | 'duplicate_in_file' | 'will_update';
  duplicateType: 'database' | 'file' | null;
  duplicateMatch: { id?: string; lead_code?: string; company_name?: string; rowNumber?: number } | null;
  reason: string;
}

interface ImportPreviewResponse {
  fileName: string;
  fileType: 'json' | 'csv' | 'excel';
  fileSize: number;
  sheets: string[];
  selectedSheet: string | null;
  headers: string[];
  mapping: Record<string, string>;
  targetFields: TargetFieldDef[];
  duplicateStrategy: DuplicateStrategy;
  summary: {
    totalDetected: number;
    validRecords: number;
    invalidRecords: number;
    duplicateRecords: number;
    duplicateInDatabase: number;
    duplicateInFile: number;
    readyToImport: number;
  };
  previewRows: PreviewRow[];
  isPreviewTruncated: boolean;
  previewLimit: number;
}

interface FailedImportRecord {
  rowNumber: number;
  leadName: string;
  reason: string;
}

interface ImportResultResponse {
  fileName: string;
  fileType: string;
  duplicateStrategy: DuplicateStrategy;
  totalRecords: number;
  imported: number;
  updated: number;
  skippedDuplicates: number;
  failed: number;
  failedRecords: FailedImportRecord[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeCsvField(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function LeadImportModal({
  open,
  onClose,
  onImported,
  onViewNewLeads,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  onViewNewLeads: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [dragActive, setDragActive] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [mappingDirty, setMappingDirty] = useState(false);
  const [mappingExpanded, setMappingExpanded] = useState(true);
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('skip');
  const [rowFilter, setRowFilter] = useState<'all' | 'ready' | 'duplicates' | 'invalid'>('all');

  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [result, setResult] = useState<ImportResultResponse | null>(null);

  const resetState = () => {
    setStep('upload');
    setDragActive(false);
    setSelectedFile(null);
    setFileError(null);
    setPreviewing(false);
    setPreview(null);
    setSelectedSheet('');
    setMapping({});
    setMappingDirty(false);
    setMappingExpanded(true);
    setDuplicateStrategy('skip');
    setRowFilter('all');
    setImporting(false);
    setImportProgress(0);
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const validateAndSelectFile = (file: File | null) => {
    setFileError(null);
    if (!file) return;

    const lower = file.name.toLowerCase();
    const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!hasValidExt) {
      setSelectedFile(null);
      setFileError(
        `Unsupported file "${file.name}". Please upload a .json, .csv, .xlsx, or .xls file.`
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setFileError('Selected file is empty. Please choose a file containing lead records.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setSelectedFile(null);
      setFileError('File exceeds the 10 MB maximum size limit.');
      return;
    }

    setSelectedFile(file);
  };

  const runPreviewRequest = async (opts?: {
    fileOverride?: File;
    sheetOverride?: string;
    mappingOverride?: Record<string, string> | null;
    strategyOverride?: DuplicateStrategy;
  }) => {
    const fileToUse = opts?.fileOverride || selectedFile;
    if (!fileToUse) {
      setFileError('Please select a JSON, CSV, XLSX, or XLS file first.');
      return;
    }

    setPreviewing(true);
    setFileError(null);
    try {
      const formData = new FormData();
      formData.append('file', fileToUse);
      const sheetToSend = opts?.sheetOverride !== undefined ? opts.sheetOverride : selectedSheet;
      if (sheetToSend) {
        formData.append('sheetName', sheetToSend);
      }
      const strategyToSend = opts?.strategyOverride || duplicateStrategy;
      formData.append('duplicateStrategy', strategyToSend);
      if (opts?.mappingOverride) {
        formData.append('mapping', JSON.stringify(opts.mappingOverride));
      }

      const data = await apiFetch<ImportPreviewResponse>('/leads/import/preview', {
        method: 'POST',
        body: formData,
      });

      setPreview(data);
      setSelectedSheet(data.selectedSheet || '');
      setMapping(data.mapping || {});
      setMappingDirty(false);
      setDuplicateStrategy(data.duplicateStrategy || strategyToSend);
      setRowFilter('all');
      setStep('preview');
    } catch (err: any) {
      const msg = err?.message || 'Unable to parse the selected file.';
      setFileError(msg);
      toast.error(msg);
    } finally {
      setPreviewing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedFile || !preview || importing) return;

    setImporting(true);
    setImportProgress(18);
    const progressTimer = window.setInterval(() => {
      setImportProgress((prev) => (prev < 86 ? prev + Math.floor(Math.random() * 12 + 4) : prev));
    }, 350);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (selectedSheet) {
        formData.append('sheetName', selectedSheet);
      }
      formData.append('duplicateStrategy', duplicateStrategy);
      formData.append('mapping', JSON.stringify(mapping));

      const res = await apiFetch<ImportResultResponse>('/leads/import', {
        method: 'POST',
        body: formData,
      });

      window.clearInterval(progressTimer);
      setImportProgress(100);
      setResult(res);
      setStep('result');

      if (res.imported > 0 || res.updated > 0) {
        onImported();
        toast.success(
          `Import finished: ${res.imported} lead(s) added with status New${
            res.updated > 0 ? `, ${res.updated} updated` : ''
          }.`
        );
      } else if (res.failed > 0) {
        toast.warning(`Import finished with ${res.failed} failed record(s).`);
      } else {
        toast.info('No new leads were imported (all valid records matched existing duplicates).');
      }
    } catch (err: any) {
      window.clearInterval(progressTimer);
      setImportProgress(0);
      toast.error(err?.message || 'Lead import failed. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadSample = (format: 'json' | 'csv') => {
    const content =
      format === 'json'
        ? JSON.stringify(
            [
              {
                title: 'Fitness First Health Club',
                categoryName: 'Gym',
                website: null,
                phone: '+91 62642 65151',
                address: 'Agar Rd, naka, Ujjain, Madhya Pradesh 456001, India',
                city: 'Ujjain',
              },
              {
                title: 'ABC Fitness Center',
                categoryName: 'Fitness Center',
                website: 'https://example.com',
                phone: '+91 9876543210',
                address: 'Freeganj, Ujjain, Madhya Pradesh, India',
                city: 'Ujjain',
              },
            ],
            null,
            2
          )
        : [
            'title,categoryName,website,phone,address,city',
            'Fitness First Health Club,Gym,,+91 62642 65151,"Agar Rd, naka, Ujjain, Madhya Pradesh 456001, India",Ujjain',
            'ABC Fitness Center,Fitness Center,https://example.com,+91 9876543210,"Freeganj, Ujjain, Madhya Pradesh, India",Ujjain',
          ].join('\n');

    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sosapient_sample_leads.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadErrorReport = () => {
    if (!result || result.failedRecords.length === 0) return;
    const headers = ['Row Number', 'Lead Name', 'Failure Reason'];
    const lines = [
      headers.map(escapeCsvField).join(','),
      ...result.failedRecords.map((r) =>
        [r.rowNumber, r.leadName, r.reason].map(escapeCsvField).join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sosapient_import_errors.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredPreviewRows = useMemo(() => {
    if (!preview) return [];
    if (rowFilter === 'all') return preview.previewRows;
    if (rowFilter === 'ready') {
      return preview.previewRows.filter(
        (r) => r.importStatus === 'valid' || r.importStatus === 'will_update'
      );
    }
    if (rowFilter === 'duplicates') {
      return preview.previewRows.filter(
        (r) =>
          r.importStatus === 'duplicate' ||
          r.importStatus === 'duplicate_in_file' ||
          r.importStatus === 'will_update'
      );
    }
    return preview.previewRows.filter((r) => r.importStatus === 'invalid');
  }, [preview, rowFilter]);

  const unmappedCount = useMemo(() => {
    if (!preview) return 0;
    return preview.headers.filter((h) => !mapping[h]).length;
  }, [preview, mapping]);

  const hasNameMapping = useMemo(() => {
    const targets = new Set(Object.values(mapping));
    return targets.has('title') || targets.has('first_name') || targets.has('company_name');
  }, [mapping]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Leads"
      subtitle="Upload JSON, CSV, or Excel (.xlsx, .xls) files. Every newly imported lead automatically receives Lead Status: New."
      maxWidth="max-w-5xl"
    >
      <div className="space-y-5">
        {/* Step Progress Indicator */}
        <div className="flex items-center gap-2 text-xs">
          {[
            { id: 'upload', num: 1, label: 'Upload File' },
            { id: 'preview', num: 2, label: 'Map Fields & Preview' },
            { id: 'result', num: 3, label: 'Import Summary' },
          ].map((s, idx) => {
            const stepIndex = step === 'upload' ? 0 : step === 'preview' ? 1 : 2;
            const isDone = idx < stepIndex;
            const isActive = idx === stepIndex;
            return (
              <React.Fragment key={s.id}>
                <div
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${
                    isActive
                      ? 'bg-[#635BDB]/10 border-[#635BDB]/40 text-[#635BDB] dark:text-[#A5B4FC]'
                      : isDone
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                      isActive
                        ? 'bg-[#635BDB] text-white'
                        : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isDone ? '✓' : s.num}
                  </span>
                  <span className="hidden sm:inline">{s.label}</span>
                </div>
                {idx < 2 && (
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* STEP 1: FILE UPLOAD */}
        {step === 'upload' && (
          <div className="space-y-4">
            <div
              onDragEnter={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragActive(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0] || null;
                validateAndSelectFile(dropped);
              }}
              className={`rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
                dragActive
                  ? 'border-[#635BDB] bg-[#635BDB]/5 dark:bg-[#635BDB]/10'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 hover:border-[#635BDB]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv,.xlsx,.xls,application/json,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => validateAndSelectFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <div className="mx-auto h-12 w-12 rounded-xl bg-[#635BDB]/10 dark:bg-[#635BDB]/20 flex items-center justify-center text-[#635BDB] dark:text-[#A5B4FC] mb-3">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Drag &amp; drop your lead file here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Supports <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">.json</span>,{' '}
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">.csv</span>,{' '}
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">.xlsx</span>, and{' '}
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">.xls</span> · Max 10 MB · Up to 5,000 leads
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={CRM_BTN_PRIMARY}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Browse Files</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSample('json')}
                  className={CRM_BTN_SECONDARY}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Sample JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSample('csv')}
                  className={CRM_BTN_SECONDARY}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Sample CSV</span>
                </button>
              </div>
            </div>

            {selectedFile && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/25 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {formatFileSize(selectedFile.size)} · Ready for parsing &amp; field detection
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setFileError(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove selected file"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {fileError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{fileError}</span>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Automatic Field Detection &amp; Default Status Rules
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <li>
                  Automatically maps common columns such as <code className="font-mono text-slate-700 dark:text-slate-300">title</code>,{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">categoryName</code>,{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">website</code>,{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">phone</code>,{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">address</code>, and{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">city</code> — and lets you customize any column manually.
                </li>
                <li>
                  Every newly imported lead is strictly assigned <strong className="text-slate-800 dark:text-slate-200">Lead Status: New</strong>.
                </li>
                <li>
                  Nothing is saved to MongoDB until you review the validation preview and click <strong className="text-slate-800 dark:text-slate-200">Confirm Import</strong>.
                </li>
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={handleClose} className={CRM_BTN_SECONDARY}>
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedFile || previewing}
                onClick={() => runPreviewRequest()}
                className={`${CRM_BTN_PRIMARY} disabled:opacity-50`}
              >
                {previewing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Parsing File...</span>
                  </>
                ) : (
                  <>
                    <span>Preview &amp; Map Fields</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: FIELD MAPPING, DUPLICATE HANDLING & DATA PREVIEW */}
        {step === 'preview' && preview && (
          <div className="space-y-4">
            {/* File bar + optional Excel worksheet switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="h-4 w-4 text-[#635BDB] shrink-0" />
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {preview.fileName}
                </span>
                <span className="font-mono text-[11px] uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {preview.fileType}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {formatFileSize(preview.fileSize)}
                </span>
              </div>

              {preview.sheets.length > 1 && (
                <div className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-slate-500" />
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Worksheet:
                  </label>
                  <select
                    value={selectedSheet}
                    disabled={previewing || importing}
                    onChange={(e) => {
                      const nextSheet = e.target.value;
                      setSelectedSheet(nextSheet);
                      runPreviewRequest({ sheetOverride: nextSheet, mappingOverride: null });
                    }}
                    className={`${CRM_SELECT} h-8 text-xs`}
                  >
                    {preview.sheets.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Detected</p>
                <p className="text-lg font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {preview.summary.totalDetected}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Valid New</p>
                <p className="text-lg font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {preview.summary.validRecords}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20 p-3">
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-400">Duplicates</p>
                <p className="text-lg font-display font-bold font-mono tabular-nums text-amber-800 dark:text-amber-300 mt-0.5">
                  {preview.summary.duplicateRecords}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/20 p-3">
                <p className="text-[11px] font-medium text-rose-700 dark:text-rose-400">Invalid</p>
                <p className="text-lg font-display font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300 mt-0.5">
                  {preview.summary.invalidRecords}
                </p>
              </div>
              <div className="rounded-xl border border-[#635BDB]/30 bg-[#635BDB]/5 dark:bg-[#635BDB]/15 p-3 col-span-2 sm:col-span-1">
                <p className="text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC]">Ready to Import</p>
                <p className="text-lg font-display font-bold font-mono tabular-nums text-[#635BDB] dark:text-[#A5B4FC] mt-0.5">
                  {preview.summary.readyToImport}
                </p>
              </div>
            </div>

            {!hasNameMapping && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  No column is currently mapped to <strong>Lead / Business Name</strong>, <strong>First Name</strong>, or <strong>Company Name</strong>. Please map a column below and refresh the preview.
                </span>
              </div>
            )}

            {/* Field Mapping Panel */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
              <button
                type="button"
                onClick={() => setMappingExpanded((prev) => !prev)}
                className="w-full px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#635BDB]" />
                  <span>
                    Field Mapping ({preview.headers.length - unmappedCount}/{preview.headers.length} columns mapped)
                  </span>
                  {unmappedCount > 0 && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                      {unmappedCount} unmapped
                    </span>
                  )}
                </span>
                {mappingExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {mappingExpanded && (
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
                    {preview.headers.map((header) => {
                      const currentTarget = mapping[header] || '';
                      return (
                        <div
                          key={header}
                          className={`rounded-lg border p-2.5 space-y-1.5 ${
                            currentTarget
                              ? 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30'
                              : 'border-amber-200/80 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="text-[11px] font-mono font-semibold text-slate-800 dark:text-slate-200 truncate"
                              title={header}
                            >
                              {header}
                            </span>
                            <span
                              className={`text-[10px] font-medium shrink-0 ${
                                currentTarget
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {currentTarget ? 'Mapped' : 'Ignored'}
                            </span>
                          </div>
                          <select
                            value={currentTarget}
                            disabled={previewing || importing}
                            onChange={(e) => {
                              setMapping((prev) => ({ ...prev, [header]: e.target.value }));
                              setMappingDirty(true);
                            }}
                            aria-label={`Map column ${header}`}
                            className={`${CRM_SELECT} w-full h-8 text-xs`}
                          >
                            <option value="">— Ignore Column —</option>
                            {preview.targetFields.map((tf) => (
                              <option key={tf.key} value={tf.key}>
                                {tf.label}
                                {tf.required ? ' *' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  {mappingDirty && (
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        Field mapping changed. Refresh preview to re-validate rows before importing.
                      </p>
                      <button
                        type="button"
                        disabled={previewing}
                        onClick={() => runPreviewRequest({ mappingOverride: mapping })}
                        className={CRM_BTN_SECONDARY}
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${previewing ? 'animate-spin' : ''}`} />
                        <span>Apply Mapping &amp; Refresh</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Duplicate Handling Options */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Duplicate Handling Strategy
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Default: Skip duplicates · New leads always get <strong>Lead Status: New</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'skip',
                      title: 'Skip Duplicates (Recommended)',
                      desc: 'Keep existing CRM leads unchanged and import only new records.',
                    },
                    {
                      id: 'update',
                      title: 'Update Existing Leads',
                      desc: 'Update matching leads with non-empty fields (keeps current status).',
                    },
                    {
                      id: 'new_only',
                      title: 'Import Only New Leads',
                      desc: 'Insert brand-new leads only and ignore all duplicate matches.',
                    },
                  ] as const
                ).map((opt) => {
                  const active = duplicateStrategy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={previewing || importing}
                      onClick={() => {
                        setDuplicateStrategy(opt.id);
                        runPreviewRequest({
                          mappingOverride: mapping,
                          strategyOverride: opt.id,
                        });
                      }}
                      className={`text-left rounded-lg border p-2.5 transition-colors ${
                        active
                          ? 'border-[#635BDB] bg-[#635BDB]/5 dark:bg-[#635BDB]/15'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <p
                        className={`text-xs font-semibold ${
                          active
                            ? 'text-[#635BDB] dark:text-[#A5B4FC]'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {opt.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preview Table Filter Tabs + Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {(
                    [
                      { id: 'all', label: `All (${preview.previewRows.length})` },
                      { id: 'ready', label: `Ready (${preview.summary.readyToImport})` },
                      { id: 'duplicates', label: `Duplicates (${preview.summary.duplicateRecords})` },
                      { id: 'invalid', label: `Invalid (${preview.summary.invalidRecords})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRowFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        rowFilter === tab.id
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                          : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-[#635BDB]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                {preview.isPreviewTruncated && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Showing first {preview.previewLimit} of {preview.summary.totalDetected} rows (all eligible rows will be imported)
                  </span>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#111827]">
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-3 w-12">Row</th>
                        <th className="py-2.5 px-3">Lead Name</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Phone</th>
                        <th className="py-2.5 px-3">Website</th>
                        <th className="py-2.5 px-3">Address</th>
                        <th className="py-2.5 px-3">City</th>
                        <th className="py-2.5 px-3">Import Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredPreviewRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-slate-500">
                            No rows match this preview filter.
                          </td>
                        </tr>
                      ) : (
                        filteredPreviewRows.map((row) => {
                          const rowBg =
                            row.importStatus === 'invalid'
                              ? 'bg-rose-50/40 dark:bg-rose-950/15'
                              : row.importStatus === 'duplicate' ||
                                  row.importStatus === 'duplicate_in_file'
                                ? 'bg-amber-50/40 dark:bg-amber-950/15'
                                : '';
                          return (
                            <tr key={row.rowNumber} className={rowBg}>
                              <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                                {row.rowNumber}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100 max-w-[170px] truncate">
                                {row.leadName || <span className="text-rose-600 italic">Missing</span>}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300 max-w-[120px] truncate">
                                {row.category || '—'}
                              </td>
                              <td className="py-2 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {row.phone || '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300 max-w-[140px] truncate">
                                {row.website || '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300 max-w-[170px] truncate" title={row.address}>
                                {row.address || '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {row.city || '—'}
                              </td>
                              <td className="py-2 px-3 min-w-[170px]">
                                {row.importStatus === 'valid' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                    Ready · Status: New
                                  </span>
                                )}
                                {row.importStatus === 'will_update' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                                    Will Update
                                  </span>
                                )}
                                {(row.importStatus === 'duplicate' ||
                                  row.importStatus === 'duplicate_in_file') && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                    {row.importStatus === 'duplicate_in_file'
                                      ? 'Duplicate in File'
                                      : 'Duplicate (Skip)'}
                                  </span>
                                )}
                                {row.importStatus === 'invalid' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                                    Invalid
                                  </span>
                                )}
                                {row.importStatus !== 'valid' && (
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                    {row.reason}
                                  </p>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Active Import Progress Bar */}
            {importing && (
              <div className="rounded-xl border border-[#635BDB]/30 bg-[#635BDB]/5 dark:bg-[#635BDB]/15 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Validating &amp; importing leads into MongoDB with status New...</span>
                  </span>
                  <span className="font-mono tabular-nums">{importProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#635BDB] transition-all duration-300"
                    style={{ width: `${importProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Step 2 Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={importing}
                onClick={() => setStep('upload')}
                className={CRM_BTN_SECONDARY}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Change File</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleClose}
                  className={CRM_BTN_SECONDARY}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    importing ||
                    previewing ||
                    mappingDirty ||
                    preview.summary.readyToImport === 0
                  }
                  onClick={handleConfirmImport}
                  className={`${CRM_BTN_PRIMARY} disabled:opacity-50`}
                >
                  {importing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        Confirm Import ({preview.summary.readyToImport}{' '}
                        {preview.summary.readyToImport === 1 ? 'Lead' : 'Leads'})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: IMPORT RESULTS SUMMARY */}
        {step === 'result' && result && (
          <div className="space-y-4">
            <div
              className={`rounded-xl border p-4 flex items-start gap-3 ${
                result.failed > 0 && result.imported === 0 && result.updated === 0
                  ? 'border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30'
                  : result.failed > 0
                    ? 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30'
              }`}
            >
              {result.failed > 0 && result.imported === 0 && result.updated === 0 ? (
                <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              ) : result.failed > 0 ? (
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {result.failed > 0 && result.imported === 0 && result.updated === 0
                    ? 'Import Completed with Errors'
                    : result.failed > 0
                      ? 'Import Completed with Partial Failures'
                      : 'Import Completed Successfully!'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Processed <strong className="font-mono">{result.totalRecords}</strong> record(s) from{' '}
                  <span className="font-mono">{result.fileName}</span>.{' '}
                  {result.imported > 0 && (
                    <>
                      All <strong className="font-mono">{result.imported}</strong> newly imported lead(s) were saved with{' '}
                      <strong>Lead Status: New</strong>.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5">
                <p className="text-[11px] font-medium text-slate-500">Total Records</p>
                <p className="text-xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {result.totalRecords}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  Successfully Imported
                </p>
                <p className="text-xl font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {result.imported}
                  {result.updated > 0 && (
                    <span className="text-xs font-normal ml-1.5">(+{result.updated} updated)</span>
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20 p-3.5">
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-400">
                  Skipped Duplicates
                </p>
                <p className="text-xl font-display font-bold font-mono tabular-nums text-amber-800 dark:text-amber-300 mt-0.5">
                  {result.skippedDuplicates}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/20 p-3.5">
                <p className="text-[11px] font-medium text-rose-700 dark:text-rose-400">
                  Failed Records
                </p>
                <p className="text-xl font-display font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300 mt-0.5">
                  {result.failed}
                </p>
              </div>
            </div>

            {result.failedRecords.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Failed Records ({result.failedRecords.length})
                </p>
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 overflow-hidden bg-white dark:bg-[#111827]">
                  <div className="max-h-52 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-rose-50/70 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/70 text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                        <tr>
                          <th className="py-2 px-3 w-16">Row</th>
                          <th className="py-2 px-3">Lead Name</th>
                          <th className="py-2 px-3">Reason for Failure</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {result.failedRecords.map((item) => (
                          <tr key={`${item.rowNumber}-${item.leadName}`}>
                            <td className="py-2 px-3 font-mono text-slate-500">{item.rowNumber}</td>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {item.leadName}
                            </td>
                            <td className="py-2 px-3 text-rose-700 dark:text-rose-300">
                              {item.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                {result.failedRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadErrorReport}
                    className={CRM_BTN_SECONDARY}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Error Report</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleClose} className={CRM_BTN_SECONDARY}>
                  Close
                </button>
                {(result.imported > 0 || result.updated > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      onViewNewLeads();
                      handleClose();
                    }}
                    className={CRM_BTN_PRIMARY}
                  >
                    <span>View Imported Leads</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
