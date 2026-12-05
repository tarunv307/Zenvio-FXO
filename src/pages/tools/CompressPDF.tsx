import React, { useState, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Download,
  Minimize2,
  RefreshCw,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  ShieldCheck,
  Eye,
  Info,
} from 'lucide-react';
import { FileUploadZone } from '../../components/ui/FileUpload';
import { Button, Input, Select } from '../../components/ui/FormElements';
import { downloadBlob, formatBytes } from '../../utils/file';
import {
  COMPRESSION_PRESETS,
  compressPdfDocument,
  type CompressionLevel,
  type PdfCompressionResult,
} from '../../services/pdfCompression';

type CompressionMode = CompressionLevel | 'target';

export function CompressPDF() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [processing, setProcessing] = useState<boolean>(false);
  const [progressStep, setProgressStep] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [result, setResult] = useState<PdfCompressionResult | null>(null);
  const [error, setError] = useState<string>('');

  // Compression Options
  const [compressionMode, setCompressionMode] = useState<CompressionMode>('medium');
  const [targetSizeVal, setTargetSizeVal] = useState<number>(5);
  const [targetUnit, setTargetUnit] = useState<'MB' | 'KB'>('MB');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelect = async (files: File[]) => {
    if (files.length > 0) {
      const selected = files[0];
      setFile(selected);
      setCompressedBlob(null);
      setResult(null);
      setError('');
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }

      const originalBytes = selected.size;
      const originalMB = originalBytes / (1024 * 1024);

      if (originalMB > 8) {
        setTargetSizeVal(5);
        setTargetUnit('MB');
      } else if (originalMB >= 1) {
        setTargetSizeVal(Math.max(0.2, Math.round(originalMB * 0.5 * 10) / 10));
        setTargetUnit('MB');
      } else {
        const kb = Math.round((originalBytes / 1024) * 0.5);
        setTargetSizeVal(Math.max(20, kb));
        setTargetUnit('KB');
      }

      try {
        const buf = await selected.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        setPageCount(doc.getPageCount());
      } catch (err) {
        console.warn('Could not inspect PDF page count', err);
        setPageCount(1);
      }
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setProcessing(true);
    setError('');
    setProgressPercent(5);
    setProgressStep('Reading PDF structure…');

    try {
      const buffer = await file.arrayBuffer();
      const isTargetMode = compressionMode === 'target';
      const targetBytes = isTargetMode
        ? Math.max(1024, Math.round(targetSizeVal * (targetUnit === 'MB' ? 1024 * 1024 : 1024)))
        : null;

      const startingLevel: CompressionLevel = isTargetMode
        ? targetBytes && targetBytes > buffer.byteLength * 0.65
          ? 'low'
          : 'medium'
        : compressionMode;

      const compressed = await compressPdfDocument(buffer, {
        level: startingLevel,
        targetSizeBytes: targetBytes,
        onProgress: ({ percent, step }) => {
          setProgressPercent(percent);
          setProgressStep(step);
        },
      });

      const finalBlob = new Blob([new Uint8Array(compressed.bytes)], { type: 'application/pdf' });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const newPreviewUrl = URL.createObjectURL(finalBlob);

      setCompressedBlob(finalBlob);
      setPreviewUrl(newPreviewUrl);
      setResult(compressed);
    } catch (err: any) {
      console.error('Compression failed', err);
      setError(
        err?.message ||
          'Could not compress this PDF. The document may be corrupted or strongly encrypted.'
      );
    } finally {
      setProcessing(false);
      setProgressStep('');
      setProgressPercent(0);
    }
  };

  const currentOriginalMB = file ? file.size / (1024 * 1024) : 0;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {!file ? (
        <FileUploadZone
          accept={{ 'application/pdf': ['.pdf'] }}
          onFilesSelect={handleFileSelect}
          label="Drop your PDF here to compress"
          description="Optimizes embedded images, deduplicates resources, and compresses streams while preserving text, fonts, and page layout"
        />
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-xl space-y-6">
          {/* File Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <FileText className="size-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base truncate max-w-md">
                  {file.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Original Size:{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatBytes(file.size)}
                  </span>{' '}
                  • {pageCount} {pageCount === 1 ? 'Page' : 'Pages'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFile(null);
                setCompressedBlob(null);
                setResult(null);
                setError('');
              }}
            >
              Choose Different PDF
            </Button>
          </div>

          {/* Compression Mode Selector: Low / Medium / High / Target Size */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Compression Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(['low', 'medium', 'high'] as CompressionLevel[]).map((lvl) => {
                const preset = COMPRESSION_PRESETS[lvl];
                const badge =
                  lvl === 'low' ? 'Best Quality' : lvl === 'medium' ? 'Recommended' : 'Smallest Size';
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCompressionMode(lvl)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      compressionMode === lvl
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-600'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-bold text-sm text-slate-900 dark:text-white capitalize">
                        {lvl}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                        {badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-snug">{preset.description}</p>
                    <p className="mt-2 text-[10px] font-mono text-slate-400">
                      JPEG {Math.round(preset.jpegQuality * 100)}% • Max {preset.maxDimension}px
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCompressionMode('target')}
                className={`p-4 rounded-xl border text-left transition-all ${
                  compressionMode === 'target'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-600'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 hover:border-slate-300'
                }`}
              >
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sliders className="size-3.5 text-blue-600" />
                    Target Size
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                    Adaptive
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-snug">
                  Progressively adapts image compression until your requested MB/KB goal is reached
                </p>
                <p className="mt-2 text-[10px] font-mono text-blue-600 dark:text-blue-400 font-semibold">
                  Goal: {targetSizeVal} {targetUnit}
                </p>
              </button>
            </div>
          </div>

          {/* Target File Size Goal Configuration */}
          {compressionMode === 'target' && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="size-3.5 text-blue-600" />
                  Target Size Goal
                </span>
                <span className="text-[11px] text-slate-500">
                  Adaptive multi-pass compression stops automatically once target is reached
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <Input
                    label="Requested Target File Size"
                    type="number"
                    min="0.1"
                    step={targetUnit === 'MB' ? '0.5' : '50'}
                    value={targetSizeVal}
                    onChange={(e) => setTargetSizeVal(Math.max(0.05, parseFloat(e.target.value) || 0))}
                    placeholder="e.g. 5"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">
                    Unit
                  </label>
                  <Select
                    value={targetUnit}
                    onChange={(e) => setTargetUnit(e.target.value as 'MB' | 'KB')}
                    options={[
                      { value: 'MB', label: 'Megabytes (MB)' },
                      { value: 'KB', label: 'Kilobytes (KB)' },
                    ]}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { label: '1 MB', val: 1, unit: 'MB' as const },
                  { label: '2 MB', val: 2, unit: 'MB' as const },
                  { label: '5 MB', val: 5, unit: 'MB' as const },
                  { label: '10 MB', val: 10, unit: 'MB' as const },
                  {
                    label: '50% of Original',
                    val: Math.max(0.2, Math.round(currentOriginalMB * 0.5 * 10) / 10),
                    unit: 'MB' as const,
                  },
                  { label: '500 KB', val: 500, unit: 'KB' as const },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTargetSizeVal(preset.val);
                      setTargetUnit(preset.unit);
                    }}
                    className={`px-3 py-1 text-xs font-medium rounded-lg border transition-all ${
                      targetSizeVal === preset.val && targetUnit === preset.unit
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Vector Text & Font Preservation Note */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400">
            <ShieldCheck className="size-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Text, Font & Layout Preservation:
              </span>{' '}
              Embedded JPEG and lossless raster images are downsampled & optimized, duplicate objects are merged,
              uncompressed streams are deflated, and bloated metadata/thumbnails are stripped — all vector text, fonts,
              and selectable content stay intact.
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Action Button */}
          <div className="pt-1 space-y-2">
            <Button
              variant="primary"
              size="lg"
              className="w-full justify-center text-sm py-3.5 font-bold shadow-md shadow-blue-500/10"
              disabled={processing}
              onClick={handleCompress}
            >
              {processing ? (
                <>
                  <RefreshCw className="size-5 mr-2 animate-spin" />
                  {progressStep || 'Compressing PDF…'}
                </>
              ) : (
                <>
                  <Minimize2 className="size-5 mr-2" />
                  {compressionMode === 'target'
                    ? `Compress PDF (Target: ${targetSizeVal} ${targetUnit})`
                    : `Compress PDF (${COMPRESSION_PRESETS[compressionMode].label})`}
                </>
              )}
            </Button>

            {processing && progressPercent > 0 && (
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}
          </div>

          {/* Results Card */}
          {compressedBlob && result && (
            <div
              className={`mt-6 p-6 rounded-2xl border space-y-5 animate-in fade-in duration-300 ${
                result.alreadyOptimal || (result.targetSizeBytes && !result.targetAchieved)
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div
                  className={`flex items-center gap-2 font-bold text-base ${
                    result.alreadyOptimal || (result.targetSizeBytes && !result.targetAchieved)
                      ? 'text-amber-900 dark:text-amber-200'
                      : 'text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {result.alreadyOptimal || (result.targetSizeBytes && !result.targetAchieved) ? (
                    <Info className="size-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  ) : (
                    <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span>
                    {result.alreadyOptimal
                      ? 'Already Optimally Compressed'
                      : result.targetSizeBytes && !result.targetAchieved
                      ? 'Best Achievable Compression Returned (Target Not Reached)'
                      : 'PDF Compressed Successfully'}
                  </span>
                </div>

                {previewUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPreviewModal(true)}
                    className="border-slate-300 text-slate-800 hover:bg-white"
                  >
                    <Eye className="size-3.5 mr-1" />
                    Preview PDF
                  </Button>
                )}
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {result.statusMessage}
              </p>

              {/* Stats Comparison Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Original
                  </span>
                  <span className="text-base font-bold text-slate-800 dark:text-slate-200">
                    {formatBytes(result.originalSize)}
                  </span>
                </div>

                {result.targetSizeBytes !== null && (
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Target
                    </span>
                    <span className="text-base font-bold text-slate-800 dark:text-slate-200">
                      {formatBytes(result.targetSizeBytes)}
                    </span>
                  </div>
                )}

                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-emerald-200 dark:border-emerald-800 ring-2 ring-emerald-500/20">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                    Compressed
                  </span>
                  <span className="text-base font-black text-emerald-700 dark:text-emerald-300">
                    {formatBytes(result.compressedSize)}
                  </span>
                </div>

                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Reduction
                  </span>
                  <span className="text-base font-black text-blue-600 dark:text-blue-400">
                    {result.reductionPercent}%
                  </span>
                </div>

                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Quality Level
                  </span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize">
                    {result.appliedPassLabel}
                  </span>
                </div>

                {result.targetSizeBytes !== null ? (
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Target Reached
                    </span>
                    <span
                      className={`text-base font-black ${
                        result.targetAchieved
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {result.targetAchieved ? 'Yes' : 'No'}
                    </span>
                  </div>
                ) : (
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Bytes Saved
                    </span>
                    <span className="text-base font-bold text-slate-700 dark:text-slate-300">
                      {formatBytes(result.savedBytes)}
                    </span>
                  </div>
                )}
              </div>

              {/* Technical breakdown */}
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Images optimized: <strong>{result.imagesOptimized}</strong></span>
                <span>• Duplicate resources removed: <strong>{result.duplicatesRemoved}</strong></span>
                <span>• Streams deflated: <strong>{result.streamsDeflated}</strong></span>
                <span>• Passes: <strong>{result.passesRun}</strong></span>
              </div>

              {/* Download Button */}
              <div className="flex gap-3 pt-1">
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full justify-center font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20"
                  onClick={() =>
                    downloadBlob(
                      compressedBlob,
                      `${file.name.replace(/\.pdf$/i, '')}-compressed-${result.levelUsed}.pdf`
                    )
                  }
                >
                  <Download className="size-5 mr-2" />
                  Download Compressed PDF ({formatBytes(compressedBlob.size)})
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PDF Quality Preview Modal */}
      {showPreviewModal && previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-emerald-600" />
                <span className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  Compressed PDF Preview ({formatBytes(compressedBlob?.size || 0)})
                </span>
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-700 dark:text-slate-200"
              >
                Close Preview
              </button>
            </div>
            <div className="flex-1 bg-slate-100 dark:bg-slate-950 p-2">
              <iframe
                src={`${previewUrl}#toolbar=0`}
                title="Compressed PDF Preview"
                className="w-full h-full rounded-xl border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center bg-white dark:bg-slate-800">
              <span className="text-xs text-slate-500">
                Verify text sharpness, fonts, and layout before downloading.
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (compressedBlob && file) {
                    downloadBlob(
                      compressedBlob,
                      `${file.name.replace(/\.pdf$/i, '')}-compressed-${result?.levelUsed || compressionMode}.pdf`
                    );
                  }
                }}
              >
                <Download className="size-4 mr-1.5" />
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
