import React, { useState, useEffect } from 'react';
import { DropZone } from '../../components/ui/FileUpload';
import { ImageComparisonSlider } from '../../components/image/ImageComparisonSlider';
import {
  checkImageAIStatus,
  loadImage,
  processImageViaServer,
} from '../../lib/imageClient';
import { removeBackgroundSmart } from '../../lib/backgroundRemoval';
import { Sparkles, Sliders, AlertCircle, RefreshCw, Layers, ShieldCheck, Zap } from 'lucide-react';
import { formatBytes } from '../../utils/file';

type EngineMode = 'browser-ai' | 'smart-local' | 'cloud-ai';

export function BackgroundRemover() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string>('');
  const [processedUrl, setProcessedUrl] = useState<string>('');
  const [origDims, setOrigDims] = useState<{ width: number; height: number } | null>(null);
  const [outDims, setOutDims] = useState<{ width: number; height: number } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [engineMode, setEngineMode] = useState<EngineMode>('smart-local');
  const [tolerance, setTolerance] = useState<number>(32);
  const [edgeFeather, setEdgeFeather] = useState<number>(2);
  const [refineEdges, setRefineEdges] = useState<boolean>(true);
  const [serverAIConfigured, setServerAIConfigured] = useState<boolean | null>(null);
  const [engineUsedLabel, setEngineUsedLabel] = useState<string>('');
  const [settingsDirty, setSettingsDirty] = useState<boolean>(false);

  useEffect(() => {
    checkImageAIStatus().then((status) => {
      setServerAIConfigured(status.configured);
      if (status.configured) {
        setEngineMode('cloud-ai');
      }
    });
  }, []);

  const handleFiles = (files: File[]) => {
    if (files.length === 0) return;
    const selected = files[0];
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(selected.type)) {
      setError('Please upload a valid PNG, JPG, JPEG, or WEBP image.');
      return;
    }

    setError('');
    setFile(selected);
    setOutDims(null);
    setEngineUsedLabel('');
    setSettingsDirty(false);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      setOriginalUrl(dataUrl);
      setProcessedUrl('');
      try {
        const img = await loadImage(dataUrl);
        setOrigDims({ width: img.naturalWidth, height: img.naturalHeight });
      } catch {
        setOrigDims(null);
      }
    };
    reader.readAsDataURL(selected);
  };

  const handleProcess = async () => {
    if (!originalUrl) return;
    setProcessing(true);
    setError('');
    setProgress('Analyzing foreground subject and edge contours…');

    try {
      if (engineMode === 'cloud-ai' && serverAIConfigured) {
        setProgress('Processing via Secure Server AI Provider…');
        const res = await processImageViaServer({
          task: 'remove-background',
          image: originalUrl,
        });

        if (res.ok && res.output) {
          setProcessedUrl(res.output);
          const outImg = await loadImage(res.output);
          setOutDims({ width: outImg.naturalWidth, height: outImg.naturalHeight });
          setEngineUsedLabel(res.provider || 'AI Cloud API');
        } else {
          setError(res.error || 'AI background removal failed.');
        }
      } else {
        const result = await removeBackgroundSmart(originalUrl, {
          tolerance,
          edgeFeather,
          refineEdges,
          subjectFocus: 'all',
          mode: engineMode === 'browser-ai' ? 'browser-ai' : 'smart-local',
          onProgress: (msg) => setProgress(msg),
        });
        setProcessedUrl(result.dataUrl);
        setOutDims({ width: result.width, height: result.height });
        setSettingsDirty(false);
        setEngineUsedLabel(
          result.engineUsed === 'browser-ai'
            ? 'Browser Neural AI + RGB Guided Matting'
            : 'Edge-Guarded Segmentation + RGB Guided Matting'
        );
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during background removal.');
    } finally {
      setProcessing(false);
      setProgress('');
    }
  };

  const handleReset = () => {
    setFile(null);
    setOriginalUrl('');
    setProcessedUrl('');
    setOrigDims(null);
    setOutDims(null);
    setEngineUsedLabel('');
    setSettingsDirty(false);
    setError('');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Engine Selection & Status Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <Sparkles className="size-4 text-[#2563EB]" />
            Background Removal Engine
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Preserves complete foreground subjects, hair, and fine details at original resolution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setEngineMode('smart-local')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              engineMode === 'smart-local'
                ? 'bg-white text-[#2563EB] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Smart Local Engine
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('browser-ai')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              engineMode === 'browser-ai'
                ? 'bg-white text-[#2563EB] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Browser Neural AI
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('cloud-ai')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              engineMode === 'cloud-ai'
                ? 'bg-white text-[#2563EB] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            AI Cloud API
          </button>
        </div>
      </div>

      {engineMode === 'cloud-ai' && serverAIConfigured === false && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertCircle className="size-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">AI Cloud Provider Key Not Configured on Server</p>
            <p className="text-amber-800 leading-relaxed">
              Add <code>REMOVEBG_API_KEY</code> or <code>CLIPDROP_API_KEY</code> to your server environment variables,
              or switch to <strong>Smart Local Engine</strong> or <strong>Browser Neural AI</strong> to run directly in
              your browser with zero server uploads.
            </p>
          </div>
        </div>
      )}

      {/* Upload or Preview */}
      {!originalUrl ? (
        <DropZone
          onFiles={handleFiles}
          accept="image/png,image/jpeg,image/webp"
          maxSizeMB={25}
          hint="Supports PNG, JPG, JPEG, WEBP up to 25 MB"
        />
      ) : (
        <div className="space-y-6">
          {/* File summary */}
          <div className="flex items-center justify-between p-3.5 bg-white border border-[#E2E8F0] rounded-xl text-xs">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center font-bold">
                IMG
              </div>
              <div>
                <p className="font-semibold text-[#0F172A] truncate max-w-xs">
                  {file?.name || 'Uploaded image'}
                </p>
                <p className="text-[#64748B]">
                  {file ? formatBytes(file.size) : ''}
                  {origDims ? ` • ${origDims.width} × ${origDims.height} px (Original Resolution)` : ''}
                </p>
              </div>
            </div>
            <button
              onClick={handleReset}
              className="text-xs font-semibold text-[#DC2626] hover:underline"
            >
              Upload another
            </button>
          </div>

          {/* Refinement Parameters for local / browser AI engines */}
          {engineMode !== 'cloud-ai' && (
            <div className="p-4 bg-white border border-[#E2E8F0] rounded-xl space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                      <Sliders className="size-3.5 text-[#2563EB]" /> Background Sensitivity:
                    </span>
                    <span className="font-mono text-[#2563EB] font-bold">{tolerance}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={tolerance}
                    onChange={(e) => {
                      setTolerance(Number(e.target.value));
                      if (processedUrl) setSettingsDirty(true);
                    }}
                    className="w-full accent-[#2563EB]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                      <Layers className="size-3.5 text-[#2563EB]" /> Edge Smoothing / Feather:
                    </span>
                    <span className="font-mono text-[#2563EB] font-bold">{edgeFeather} px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="6"
                    step="1"
                    value={edgeFeather}
                    onChange={(e) => {
                      setEdgeFeather(Number(e.target.value));
                      if (processedUrl) setSettingsDirty(true);
                    }}
                    className="w-full accent-[#2563EB]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={refineEdges}
                    onChange={(e) => {
                      setRefineEdges(e.target.checked);
                      if (processedUrl) setSettingsDirty(true);
                    }}
                    className="size-4 rounded text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  Guided Filter Hair Refinement & Color Decontamination
                </label>
                <span className="text-[11px] text-[#64748B]">
                  {settingsDirty
                    ? 'Settings changed — click Re-process to update preview & download.'
                    : 'Preserves all disconnected objects, shadows & interior highlights cleanly.'}
                </span>
              </div>
            </div>
          )}

          {/* Processing Trigger */}
          {!processedUrl && (
            <div className="text-center">
              <button
                type="button"
                onClick={handleProcess}
                disabled={processing || (engineMode === 'cloud-ai' && !serverAIConfigured)}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#2563EB] text-white font-semibold rounded-xl hover:bg-[#1D4ED8] transition-colors shadow-sm disabled:opacity-50"
              >
                {processing ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    Removing Background…
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Remove Background Now
                  </>
                )}
              </button>
              {progress && <p className="mt-3 text-xs text-[#2563EB] animate-pulse">{progress}</p>}
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Result Comparison */}
          {processedUrl && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <Layers className="size-4 text-[#16A34A]" />
                    Before / After Comparison
                  </h3>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {engineUsedLabel}
                    {outDims ? ` • Output: ${outDims.width} × ${outDims.height} px` : ''}
                  </p>
                </div>
                <button
                  onClick={handleProcess}
                  disabled={processing}
                  className={`text-xs font-semibold flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors ${
                    settingsDirty
                      ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                      : 'text-[#2563EB] hover:underline'
                  }`}
                >
                  <RefreshCw className={`size-3.5 ${processing ? 'animate-spin' : ''}`} /> Re-process with current settings
                </button>
              </div>

              <ImageComparisonSlider
                originalSrc={originalUrl}
                processedSrc={processedUrl}
                originalLabel="Original Photo"
                processedLabel="Background Removed"
                isTransparent={true}
                downloadFilename={`${file?.name.replace(/\.[^/.]+$/, '') || 'image'}-transparent.png`}
              />
            </div>
          )}
        </div>
      )}

      {/* Feature Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E2E8F0] text-xs text-[#475569]">
        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
          <ShieldCheck className="size-5 text-[#2563EB] mb-2" />
          <h4 className="font-semibold text-[#0F172A] mb-1">Subject-Safe Geodesic Masking</h4>
          <p>Only border-connected backgrounds are removed, protecting faces, clothing, and interior highlights.</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
          <Zap className="size-5 text-[#2563EB] mb-2" />
          <h4 className="font-semibold text-[#0F172A] mb-1">Original Resolution & Hair Detail</h4>
          <p>Guided-filter alpha matting smooths transitions and preserves crisp edges at full resolution.</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
          <Sparkles className="size-5 text-[#2563EB] mb-2" />
          <h4 className="font-semibold text-[#0F172A] mb-1">Local AI & Cloud Ready</h4>
          <p>Run in-browser neural segmentation, fast local geodesic matting, or optional server AI providers.</p>
        </div>
      </div>
    </div>
  );
}
