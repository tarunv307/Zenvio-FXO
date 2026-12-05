import React, { useState } from 'react';
import {
  Download,
  FileText,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  Layers,
  Edit3,
  Eye,
  ScanText,
} from 'lucide-react';
import { FileUploadZone } from '../../components/ui/FileUpload';
import { Button } from '../../components/ui/FormElements';
import { downloadBlob, formatBytes } from '../../utils/file';
import { inspectPdfDocument } from '../../services/documentConversion/pdfRenderer';
import { convertPdfToDocx } from '../../services/documentConversion/pdfToDocx';
import type {
  ConversionResult,
  ConversionProgress,
  DocxConversionMode,
} from '../../services/documentConversion/types';

export function PDFToWord() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfInfo, setPdfInfo] = useState<{
    pageCount: number;
    firstPageWidthPt: number;
    firstPageHeightPt: number;
    thumbnailDataUrl: string;
    pageThumbnails: string[];
    hasDigitalText: boolean;
  } | null>(null);

  const [mode, setMode] = useState<DocxConversionMode>('editable-content');
  const [enableOcr, setEnableOcr] = useState<boolean>(true);
  const [processing, setProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setResult(null);
    setError(null);
    setProgress(null);

    try {
      const buffer = await f.arrayBuffer();
      const info = await inspectPdfDocument(buffer);
      setPdfInfo(info);
    } catch (err: any) {
      console.error('Error inspecting PDF:', err);
      setError('Could not inspect PDF document. The file may be password protected or invalid.');
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setProcessing(true);
    setError(null);
    setProgress({ stage: 'Extracting text and structure...', percent: 10 });

    try {
      const buffer = await file.arrayBuffer();
      const convResult = await convertPdfToDocx(buffer, file.name, {
        mode,
        includeImages: true,
        detectTables: true,
        enableOcr,
        onProgress: (p) => setProgress(p),
      });

      setResult(convResult);
    } catch (err: any) {
      console.error('Conversion failed:', err);
      setError(err?.message || 'Failed to convert PDF to Word document.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPdfInfo(null);
    setResult(null);
    setError(null);
    setProgress(null);
  };

  return (
    <div className="space-y-6">
      {!file ? (
        <div className="space-y-4">
          <FileUploadZone
            accept={{ 'application/pdf': ['.pdf'] }}
            onFilesSelect={handleFileSelect}
            label="Drop your PDF here to convert to editable Word (.docx)"
            description="Reconstructs headings, paragraphs, lists, and formatting for Microsoft Word. Up to 50 MB."
          />

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <h4 className="text-sm font-semibold text-slate-800 mb-1 flex items-center gap-2">
              <FileText className="size-4 text-blue-600" />
              Accurate Typography & Flow
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Maintains clean document flow so you can edit text in Microsoft Word, Google Docs, or LibreOffice without broken lines or misplaced margins.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-start gap-3.5">
              {pdfInfo?.thumbnailDataUrl ? (
                <img
                  src={pdfInfo.thumbnailDataUrl}
                  alt="First page preview"
                  className="w-14 h-14 object-cover rounded-lg border border-slate-200 shadow-xs"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <FileText className="size-6" />
                </div>
              )}
              <div>
                <h3 className="font-semibold text-slate-900 text-base">{file.name}</h3>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                  <span>{formatBytes(file.size)}</span>
                  <span>•</span>
                  <span>{pdfInfo?.pageCount || 1} pages</span>
                  {pdfInfo && (
                    <>
                      <span>•</span>
                      <span>
                        {Math.round(pdfInfo.firstPageWidthPt)}×{Math.round(pdfInfo.firstPageHeightPt)} pt
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={handleReset} disabled={processing}>
              Change File
            </Button>
          </div>

          {!result && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Select Conversion Mode
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMode('preserve-layout')}
                    className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      mode === 'preserve-layout'
                        ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <Layers className="size-4 text-blue-600" />
                        <span className="text-sm font-bold text-slate-900">Visually Faithful</span>
                      </div>
                      {mode === 'preserve-layout' && <div className="size-2 rounded-full bg-blue-600" />}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Inserts a high-resolution image for every page matching original PDF size & proportions. Best for brochures/scans (not directly text-editable).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('editable-content')}
                    className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      mode === 'editable-content'
                        ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <Edit3 className="size-4 text-indigo-600" />
                        <span className="text-sm font-bold text-slate-900">Editable Output</span>
                      </div>
                      {mode === 'editable-content' && <div className="size-2 rounded-full bg-blue-600" />}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Reconstructs styled paragraphs, font sizes, colors, bold/italic, alignment, 2-column layouts, tables, and images into editable Word elements.
                    </p>
                  </button>
                </div>
              </div>

              {mode === 'editable-content' && (
                <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center gap-2.5">
                    <ScanText className="size-4 text-slate-700" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">OCR for Scanned Pages</p>
                      <p className="text-[11px] text-slate-500">
                        Extract editable text from image-only pages (falls back to page image if none found)
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableOcr}
                      onChange={(e) => setEnableOcr(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                  </label>
                </div>
              )}

              <div className="flex items-start gap-3 p-3.5 bg-blue-50/60 border border-blue-100 rounded-xl text-blue-900">
                <Info className="size-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  {mode === 'preserve-layout'
                    ? 'Visually Faithful mode preserves exact appearance and page proportions; text inside embedded page images cannot be directly edited in Word.'
                    : 'Editable Output preserves exact page size, inferred margins, colors, fonts, alignment, tables, and embedded images. Proprietary fonts not installed locally fall back to system equivalents.'}
                </p>
              </div>

              {processing && progress && (
                <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-blue-900">
                    <span>{progress.stage}</span>
                    <span>{progress.percent}%</span>
                  </div>
                  <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={processing}
                  onClick={handleConvert}
                  className="w-full sm:w-auto"
                >
                  {processing ? (
                    <>
                      <RefreshCw className="size-4 mr-2 animate-spin" />
                      Converting to Word (.docx)...
                    </>
                  ) : (
                    <>
                      <FileText className="size-4 mr-2" />
                      Convert to Word (.docx)
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-6">
              <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="size-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-emerald-950">Word Document Ready!</h4>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      {result.filename} • {formatBytes(result.metadata?.convertedSize || 0)} •{' '}
                      {mode === 'preserve-layout' ? 'Visually faithful' : 'Editable document'}
                    </p>
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => downloadBlob(result.blob, result.filename)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white w-full sm:w-auto"
                >
                  <Download className="size-4 mr-2" />
                  Download Word (.docx)
                </Button>
              </div>

              {pdfInfo?.pageThumbnails && pdfInfo.pageThumbnails.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
                    <Eye className="size-3.5 text-blue-600" /> Source Page Preview ({pdfInfo.pageThumbnails.length} of {pdfInfo.pageCount} pages)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {pdfInfo.pageThumbnails.map((thumb, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden p-1.5">
                        <img
                          src={thumb}
                          alt={`Page ${idx + 1} preview`}
                          className="w-full h-28 object-contain rounded-lg bg-white"
                        />
                        <p className="text-[11px] font-medium text-slate-600 text-center mt-1">
                          Page {idx + 1}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.warnings && result.warnings.length > 0 && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Info className="size-3.5 text-slate-500" />
                    Formatting Notes
                  </div>
                  <ul className="text-xs text-slate-600 list-disc list-inside space-y-1">
                    {result.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-center pt-2">
                <Button variant="outline" size="sm" onClick={handleReset}>
                  Convert Another Document
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

