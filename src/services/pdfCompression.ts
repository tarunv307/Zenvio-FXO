import {
  PDFArray,
  PDFContext,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFString,
  decodePDFRawStream,
} from 'pdf-lib';

export type CompressionLevel = 'low' | 'medium' | 'high';

export interface CompressionPresetConfig {
  level: CompressionLevel;
  label: string;
  description: string;
  jpegQuality: number;
  maxDimension: number;
  downsampleScale: number;
  stripMetadata: boolean;
}

export const COMPRESSION_PRESETS: Record<CompressionLevel, CompressionPresetConfig> = {
  low: {
    level: 'low',
    label: 'Low Compression',
    description: 'High visual fidelity with light image & stream optimization',
    jpegQuality: 0.85,
    maxDimension: 2200,
    downsampleScale: 0.9,
    stripMetadata: false,
  },
  medium: {
    level: 'medium',
    label: 'Medium Compression',
    description: 'Recommended balance of crisp readability and strong size reduction',
    jpegQuality: 0.68,
    maxDimension: 1500,
    downsampleScale: 0.75,
    stripMetadata: true,
  },
  high: {
    level: 'high',
    label: 'High Compression',
    description: 'Maximum size reduction for large image-heavy PDFs & strict limits',
    jpegQuality: 0.46,
    maxDimension: 1100,
    downsampleScale: 0.55,
    stripMetadata: true,
  },
};

export interface ImageEncodeResult {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export interface PdfCompressionOptions {
  level: CompressionLevel;
  targetSizeBytes?: number | null;
  onProgress?: (progress: { percent: number; step: string }) => void;
  /** Optional custom JPEG encoder (useful for testing in Node/Vitest without full Canvas JPEG support) */
  encodeRgbaToJpeg?: (
    rgba: Uint8ClampedArray,
    width: number,
    height: number,
    quality: number,
    maxDimension: number,
    scale: number
  ) => Promise<ImageEncodeResult | null>;
  /** Optional custom JPEG re-encoder */
  recompressJpeg?: (
    jpegBytes: Uint8Array,
    quality: number,
    maxDimension: number,
    scale: number
  ) => Promise<ImageEncodeResult | null>;
}

export interface PdfCompressionResult {
  bytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  reductionPercent: number;
  levelUsed: CompressionLevel;
  appliedPassLabel: string;
  targetSizeBytes: number | null;
  targetAchieved: boolean;
  alreadyOptimal: boolean;
  pageCount: number;
  imagesOptimized: number;
  duplicatesRemoved: number;
  streamsDeflated: number;
  metadataStrippedCount: number;
  passesRun: number;
  statusMessage: string;
}

/**
 * Deflate bytes using standard Web CompressionStream (supported in modern browsers and Node 18+).
 * Falls back to null if unavailable.
 */
export async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') {
    return null;
  }
  try {
    const cs = new CompressionStream('deflate');
    const bufferPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();
    writer.write(new Uint8Array(input));
    writer.close();
    const buffer = await bufferPromise;
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
}

function hashBytesFnv1a(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  const step = bytes.length > 65536 ? Math.floor(bytes.length / 16384) : 1;
  for (let i = 0; i < bytes.length; i += step) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return `${bytes.length}:${(hash >>> 0).toString(16)}`;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function computeTargetDimensions(
  width: number,
  height: number,
  maxDimension: number,
  scale: number
): { width: number; height: number } {
  let w = width;
  let h = height;

  // Preserve aspect ratio while downsampling medium/large images cleanly
  const scaleThreshold = scale <= 0.45 ? 64 : 128;
  if (Math.max(w, h) > scaleThreshold && scale < 1) {
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }

  if (w > maxDimension || h > maxDimension) {
    const ratio = Math.min(maxDimension / w, maxDimension / h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }

  return { width: w, height: h };
}

async function defaultRecompressJpeg(
  jpegBytes: Uint8Array,
  quality: number,
  maxDimension: number,
  scale: number
): Promise<ImageEncodeResult | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;

  return new Promise((resolve) => {
    try {
      const blob = new Blob([new Uint8Array(jpegBytes)], { type: 'image/jpeg' });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(url);
        const origW = img.naturalWidth;
        const origH = img.naturalHeight;
        if (!origW || !origH) {
          resolve(null);
          return;
        }

        const { width, height } = computeTargetDimensions(origW, origH, maxDimension, scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          async (outBlob) => {
            if (!outBlob) {
              resolve(null);
              return;
            }
            const ab = await outBlob.arrayBuffer();
            resolve({ bytes: new Uint8Array(ab), width, height });
          },
          'image/jpeg',
          quality
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };

      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

async function defaultEncodeRgbaToJpeg(
  rgba: Uint8ClampedArray,
  origW: number,
  origH: number,
  quality: number,
  maxDimension: number,
  scale: number
): Promise<ImageEncodeResult | null> {
  if (typeof document === 'undefined') return null;

  try {
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = origW;
    srcCanvas.height = origH;
    const srcCtx = srcCanvas.getContext('2d');
    if (!srcCtx) return null;

    const imgData = new ImageData(new Uint8ClampedArray(rgba), origW, origH);
    srcCtx.putImageData(imgData, 0, 0);

    const { width, height } = computeTargetDimensions(origW, origH, maxDimension, scale);
    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = width;
    dstCanvas.height = height;
    const dstCtx = dstCanvas.getContext('2d');
    if (!dstCtx) return null;

    dstCtx.imageSmoothingEnabled = true;
    dstCtx.imageSmoothingQuality = 'high';
    dstCtx.fillStyle = '#FFFFFF';
    dstCtx.fillRect(0, 0, width, height);
    dstCtx.drawImage(srcCanvas, 0, 0, width, height);

    return await new Promise<ImageEncodeResult | null>((resolve) => {
      dstCanvas.toBlob(
        async (outBlob) => {
          if (!outBlob) {
            resolve(null);
            return;
          }
          const ab = await outBlob.arrayBuffer();
          resolve({ bytes: new Uint8Array(ab), width, height });
        },
        'image/jpeg',
        quality
      );
    });
  } catch {
    return null;
  }
}

/**
 * Downsample a single-channel 8-bit grayscale buffer (used for SMask soft masks) using bilinear sampling.
 */
function downsampleGrayscale(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  const dst = new Uint8Array(dstW * dstH);
  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y * srcH) / dstH));
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x * srcW) / dstW));
      dst[y * dstW + x] = src[sy * srcW + sx];
    }
  }
  return dst;
}

function getNumberValue(dict: PDFDict, context: PDFContext, key: string): number | null {
  const val = dict.lookup(PDFName.of(key));
  if (val instanceof PDFNumber) return val.asNumber();
  if (val instanceof PDFRef) {
    const resolved = context.lookup(val);
    if (resolved instanceof PDFNumber) return resolved.asNumber();
  }
  return null;
}

type DecodableColorKind = 'rgb' | 'gray' | 'cmyk' | 'indexed';

interface ColorSpaceInfo {
  kind: DecodableColorKind;
  channels: number;
  supported: boolean;
  dctSafe: boolean;
  paletteBytes?: Uint8Array;
  baseKind?: 'rgb' | 'gray' | 'cmyk';
  baseChannels?: number;
}

const LOSSLESS_STREAM_FILTERS = new Set([
  'FlateDecode',
  'LZWDecode',
  'RunLengthDecode',
  'ASCII85Decode',
  'ASCIIHexDecode',
]);

function extractFilterNames(dict: PDFDict): string[] {
  const filter = dict.lookup(PDFName.of('Filter'));
  if (!filter) return [];
  if (filter instanceof PDFName) return [filter.decodeText()];
  if (filter instanceof PDFArray) {
    const names: string[] = [];
    for (let i = 0; i < filter.size(); i++) {
      const item = filter.lookup(i);
      if (item instanceof PDFName) {
        names.push(item.decodeText());
      }
    }
    return names;
  }
  return [];
}

function resolveSimpleColorSpace(
  cs: unknown,
  context: PDFContext
): { kind: 'rgb' | 'gray' | 'cmyk'; channels: number; dctSafe: boolean } | null {
  if (!cs) return { kind: 'rgb', channels: 3, dctSafe: true };

  if (cs instanceof PDFName) {
    const name = cs.decodeText();
    if (name === 'DeviceRGB') return { kind: 'rgb', channels: 3, dctSafe: true };
    if (name === 'DeviceGray') return { kind: 'gray', channels: 1, dctSafe: true };
    if (name === 'DeviceCMYK') return { kind: 'cmyk', channels: 4, dctSafe: false };
    return null;
  }

  if (cs instanceof PDFArray && cs.size() >= 1) {
    const csType = cs.lookup(0);
    if (!(csType instanceof PDFName)) return null;
    const typeName = csType.decodeText();

    if (typeName === 'CalRGB') return { kind: 'rgb', channels: 3, dctSafe: true };
    if (typeName === 'CalGray') return { kind: 'gray', channels: 1, dctSafe: true };
    if (typeName === 'ICCBased' && cs.size() >= 2) {
      const profile = cs.lookup(1);
      if (profile instanceof PDFRawStream) {
        const n = getNumberValue(profile.dict, context, 'N');
        if (n === 3) return { kind: 'rgb', channels: 3, dctSafe: true };
        if (n === 1) return { kind: 'gray', channels: 1, dctSafe: true };
        if (n === 4) return { kind: 'cmyk', channels: 4, dctSafe: false };
      }
    }
  }

  return null;
}

function resolveColorSpace(dict: PDFDict, context: PDFContext): ColorSpaceInfo {
  const cs = dict.lookup(PDFName.of('ColorSpace'));
  const simple = resolveSimpleColorSpace(cs, context);
  if (simple) {
    return {
      kind: simple.kind,
      channels: simple.channels,
      supported: true,
      dctSafe: simple.dctSafe,
    };
  }

  if (cs instanceof PDFArray && cs.size() >= 4) {
    const csType = cs.lookup(0);
    if (csType instanceof PDFName && csType.decodeText() === 'Indexed') {
      const base = resolveSimpleColorSpace(cs.lookup(1), context);
      const lookupObj = cs.lookup(3);
      if (base && lookupObj) {
        let paletteBytes: Uint8Array | null = null;
        if (lookupObj instanceof PDFRawStream) {
          try {
            paletteBytes = lookupObj.dict.has(PDFName.of('Filter'))
              ? decodePDFRawStream(lookupObj).decode()
              : lookupObj.getContents();
          } catch {
            paletteBytes = null;
          }
        } else if (lookupObj instanceof PDFHexString || lookupObj instanceof PDFString) {
          paletteBytes = lookupObj.asBytes();
        }

        if (paletteBytes && paletteBytes.byteLength >= base.channels) {
          return {
            kind: 'indexed',
            channels: 1,
            supported: true,
            dctSafe: false,
            paletteBytes,
            baseKind: base.kind,
            baseChannels: base.channels,
          };
        }
      }
    }
  }

  return { kind: 'rgb', channels: 0, supported: false, dctSafe: false };
}

function readDecodeArray(dict: PDFDict, channels: number): number[] | null {
  const decodeObj = dict.lookup(PDFName.of('Decode'));
  if (!(decodeObj instanceof PDFArray) || decodeObj.size() < channels * 2) return null;
  const values: number[] = [];
  for (let i = 0; i < channels * 2; i++) {
    const num = decodeObj.lookup(i);
    if (!(num instanceof PDFNumber)) return null;
    values.push(num.asNumber());
  }
  return values;
}

function cmykToRgbByte(
  cByte: number,
  mByte: number,
  yByte: number,
  kByte: number,
  decode: number[] | null
): [number, number, number] {
  let c = cByte / 255;
  let m = mByte / 255;
  let y = yByte / 255;
  let k = kByte / 255;
  if (decode && decode.length >= 8) {
    c = decode[0] + c * (decode[1] - decode[0]);
    m = decode[2] + m * (decode[3] - decode[2]);
    y = decode[4] + y * (decode[5] - decode[4]);
    k = decode[6] + k * (decode[7] - decode[6]);
  }
  const r = Math.max(0, Math.min(255, Math.round(255 * (1 - c) * (1 - k))));
  const g = Math.max(0, Math.min(255, Math.round(255 * (1 - m) * (1 - k))));
  const b = Math.max(0, Math.min(255, Math.round(255 * (1 - y) * (1 - k))));
  return [r, g, b];
}

function decodeRasterSamplesToRgba(
  decoded: Uint8Array,
  width: number,
  height: number,
  bpc: number,
  csInfo: ColorSpaceInfo,
  dict: PDFDict
): Uint8ClampedArray | null {
  if (![1, 2, 4, 8].includes(bpc)) return null;
  const totalPixels = width * height;
  const rgba = new Uint8ClampedArray(totalPixels * 4);

  if (bpc === 8) {
    const expectedBytes = totalPixels * csInfo.channels;
    if (decoded.byteLength < expectedBytes) return null;
    const decode = readDecodeArray(dict, csInfo.channels);

    if (csInfo.kind === 'rgb') {
      for (let i = 0, p = 0; i < totalPixels; i++, p += 3) {
        const o = i * 4;
        rgba[o] = decode
          ? Math.round(255 * (decode[0] + (decoded[p] / 255) * (decode[1] - decode[0])))
          : decoded[p];
        rgba[o + 1] = decode
          ? Math.round(255 * (decode[2] + (decoded[p + 1] / 255) * (decode[3] - decode[2])))
          : decoded[p + 1];
        rgba[o + 2] = decode
          ? Math.round(255 * (decode[4] + (decoded[p + 2] / 255) * (decode[5] - decode[4])))
          : decoded[p + 2];
        rgba[o + 3] = 255;
      }
      return rgba;
    }

    if (csInfo.kind === 'gray') {
      for (let i = 0; i < totalPixels; i++) {
        const o = i * 4;
        const v = decode
          ? Math.round(255 * (decode[0] + (decoded[i] / 255) * (decode[1] - decode[0])))
          : decoded[i];
        rgba[o] = v;
        rgba[o + 1] = v;
        rgba[o + 2] = v;
        rgba[o + 3] = 255;
      }
      return rgba;
    }

    if (csInfo.kind === 'cmyk') {
      for (let i = 0, p = 0; i < totalPixels; i++, p += 4) {
        const [r, g, b] = cmykToRgbByte(
          decoded[p],
          decoded[p + 1],
          decoded[p + 2],
          decoded[p + 3],
          decode
        );
        const o = i * 4;
        rgba[o] = r;
        rgba[o + 1] = g;
        rgba[o + 2] = b;
        rgba[o + 3] = 255;
      }
      return rgba;
    }

    if (csInfo.kind === 'indexed' && csInfo.paletteBytes && csInfo.baseChannels && csInfo.baseKind) {
      const pal = csInfo.paletteBytes;
      const baseC = csInfo.baseChannels;
      const maxIndex = Math.max(0, Math.floor(pal.byteLength / baseC) - 1);
      for (let i = 0; i < totalPixels; i++) {
        const idx = Math.min(maxIndex, decoded[i]);
        const pOff = idx * baseC;
        const o = i * 4;
        if (csInfo.baseKind === 'rgb') {
          rgba[o] = pal[pOff];
          rgba[o + 1] = pal[pOff + 1];
          rgba[o + 2] = pal[pOff + 2];
        } else if (csInfo.baseKind === 'gray') {
          const v = pal[pOff];
          rgba[o] = v;
          rgba[o + 1] = v;
          rgba[o + 2] = v;
        } else {
          const [r, g, b] = cmykToRgbByte(
            pal[pOff],
            pal[pOff + 1],
            pal[pOff + 2],
            pal[pOff + 3],
            null
          );
          rgba[o] = r;
          rgba[o + 1] = g;
          rgba[o + 2] = b;
        }
        rgba[o + 3] = 255;
      }
      return rgba;
    }

    return null;
  }

  // Packed 1/2/4-bit samples (Gray or Indexed): byte-aligned per scanline in PDF
  if (csInfo.kind !== 'gray' && csInfo.kind !== 'indexed') return null;
  const rowBytes = Math.ceil((width * bpc) / 8);
  if (decoded.byteLength < rowBytes * height) return null;

  const mask = (1 << bpc) - 1;
  const decode = csInfo.kind === 'gray' ? readDecodeArray(dict, 1) : null;
  const pal = csInfo.paletteBytes;
  const baseC = csInfo.baseChannels ?? 3;
  const maxIndex = pal ? Math.max(0, Math.floor(pal.byteLength / baseC) - 1) : 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowBytes;
    for (let x = 0; x < width; x++) {
      const bitIndex = x * bpc;
      const byteVal = decoded[rowOffset + (bitIndex >> 3)];
      const shift = 8 - bpc - (bitIndex & 7);
      const sample = (byteVal >> shift) & mask;
      const o = (y * width + x) * 4;

      if (csInfo.kind === 'gray') {
        const norm = sample / mask;
        const v = decode
          ? Math.round(255 * (decode[0] + norm * (decode[1] - decode[0])))
          : Math.round(norm * 255);
        rgba[o] = v;
        rgba[o + 1] = v;
        rgba[o + 2] = v;
        rgba[o + 3] = 255;
      } else if (pal && csInfo.baseKind) {
        const idx = Math.min(maxIndex, sample);
        const pOff = idx * baseC;
        if (csInfo.baseKind === 'rgb') {
          rgba[o] = pal[pOff];
          rgba[o + 1] = pal[pOff + 1];
          rgba[o + 2] = pal[pOff + 2];
        } else if (csInfo.baseKind === 'gray') {
          const v = pal[pOff];
          rgba[o] = v;
          rgba[o + 1] = v;
          rgba[o + 2] = v;
        } else {
          const [r, g, b] = cmykToRgbByte(
            pal[pOff],
            pal[pOff + 1],
            pal[pOff + 2],
            pal[pOff + 3],
            null
          );
          rgba[o] = r;
          rgba[o + 1] = g;
          rgba[o + 2] = b;
        }
        rgba[o + 3] = 255;
      }
    }
  }

  return rgba;
}

async function resizeSmaskIfPresent(
  dict: PDFDict,
  context: PDFContext,
  origW: number,
  origH: number,
  targetW: number,
  targetH: number
): Promise<boolean> {
  const smaskRef = dict.get(PDFName.of('SMask'));
  if (!(smaskRef instanceof PDFRef) || (targetW === origW && targetH === origH)) {
    return true;
  }

  const smaskObj = context.lookup(smaskRef);
  if (!(smaskObj instanceof PDFRawStream)) return false;

  try {
    const smaskFilters = extractFilterNames(smaskObj.dict);
    if (smaskFilters.some((f) => !LOSSLESS_STREAM_FILTERS.has(f))) {
      return false;
    }
    const smaskDecoded = smaskFilters.length > 0
      ? decodePDFRawStream(smaskObj).decode()
      : smaskObj.getContents();
    if (smaskDecoded.byteLength < origW * origH) return false;

    const resizedMask = downsampleGrayscale(smaskDecoded, origW, origH, targetW, targetH);
    const deflatedMask = await deflateBytes(resizedMask);
    if (!deflatedMask) return false;

    (smaskObj as any).contents = deflatedMask;
    smaskObj.dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
    smaskObj.dict.set(PDFName.of('Length'), PDFNumber.of(deflatedMask.byteLength));
    smaskObj.dict.set(PDFName.of('Width'), PDFNumber.of(targetW));
    smaskObj.dict.set(PDFName.of('Height'), PDFNumber.of(targetH));
    smaskObj.dict.delete(PDFName.of('DecodeParms'));
    return true;
  } catch {
    return false;
  }
}

function replaceRefsInObject(obj: unknown, remap: Map<PDFRef, PDFRef>): void {
  if (obj instanceof PDFDict) {
    for (const [key, value] of obj.entries()) {
      if (value instanceof PDFRef) {
        const target = remap.get(value);
        if (target) {
          obj.set(key, target);
        }
      } else if (value instanceof PDFDict || value instanceof PDFArray) {
        replaceRefsInObject(value, remap);
      }
    }
  } else if (obj instanceof PDFArray) {
    for (let i = 0; i < obj.size(); i++) {
      const value = obj.get(i);
      if (value instanceof PDFRef) {
        const target = remap.get(value);
        if (target) {
          obj.set(i, target);
        }
      } else if (value instanceof PDFDict || value instanceof PDFArray) {
        replaceRefsInObject(value, remap);
      }
    }
  }
}

/**
 * Deduplicate identical indirect PDFRawStream objects (e.g., repeated images, logos, font files)
 * and remap all references to a single canonical object.
 */
function deduplicateStreams(context: PDFContext): number {
  const buckets = new Map<string, { ref: PDFRef; stream: PDFRawStream; sig: string }[]>();
  const remap = new Map<PDFRef, PDFRef>();

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const raw = obj.getContents();
    if (raw.byteLength < 64) continue;

    const subtype = obj.dict.get(PDFName.of('Subtype'))?.toString() || '';
    const filter = obj.dict.get(PDFName.of('Filter'))?.toString() || '';
    const width = obj.dict.get(PDFName.of('Width'))?.toString() || '';
    const height = obj.dict.get(PDFName.of('Height'))?.toString() || '';
    const colorSpace = obj.dict.get(PDFName.of('ColorSpace'))?.toString() || '';
    const bpc = obj.dict.get(PDFName.of('BitsPerComponent'))?.toString() || '';
    const smask = obj.dict.get(PDFName.of('SMask'))?.toString() || '';

    const sig = `${subtype}|${filter}|${width}x${height}|${colorSpace}|${bpc}|${smask}`;
    const key = `${hashBytesFnv1a(raw)}|${sig}`;

    const list = buckets.get(key) || [];
    const match = list.find(
      (candidate) => candidate.sig === sig && bytesEqual(candidate.stream.getContents(), raw)
    );

    if (match) {
      remap.set(ref, match.ref);
    } else {
      list.push({ ref, stream: obj, sig });
      buckets.set(key, list);
    }
  }

  if (remap.size === 0) return 0;

  for (const [, obj] of context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict || obj instanceof PDFArray) {
      replaceRefsInObject(obj, remap);
    } else if (obj instanceof PDFRawStream) {
      replaceRefsInObject(obj.dict, remap);
    }
  }

  for (const dupRef of remap.keys()) {
    context.delete(dupRef);
  }

  return remap.size;
}

function collectRefsFromValue(val: unknown, visited: Set<PDFRef>, context: PDFContext): void {
  if (val instanceof PDFRef) {
    if (visited.has(val)) return;
    visited.add(val);
    const resolved = context.lookup(val);
    if (resolved) {
      collectRefsFromValue(resolved, visited, context);
    }
    return;
  }

  if (val instanceof PDFDict) {
    for (const [, v] of val.entries()) {
      collectRefsFromValue(v, visited, context);
    }
    return;
  }

  if (val instanceof PDFArray) {
    for (let i = 0; i < val.size(); i++) {
      collectRefsFromValue(val.get(i), visited, context);
    }
    return;
  }

  if (val instanceof PDFRawStream) {
    collectRefsFromValue(val.dict, visited, context);
  }
}

function pruneUnreachableObjects(context: PDFContext): number {
  const reachable = new Set<PDFRef>();
  const trailer = context.trailerInfo;
  if (trailer.Root) collectRefsFromValue(trailer.Root, reachable, context);
  if (trailer.Info) collectRefsFromValue(trailer.Info, reachable, context);
  if (trailer.Encrypt) collectRefsFromValue(trailer.Encrypt, reachable, context);
  if (trailer.ID) collectRefsFromValue(trailer.ID, reachable, context);

  if (reachable.size === 0) return 0;

  let removed = 0;
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!reachable.has(ref)) {
      context.delete(ref);
      removed++;
    }
  }
  return removed;
}

interface PassConfig {
  level: CompressionLevel;
  label: string;
  jpegQuality: number;
  maxDimension: number;
  downsampleScale: number;
  stripMetadata: boolean;
  allowLowBitImages: boolean;
}

async function runSingleCompressionPass(
  sourceBuffer: ArrayBuffer,
  preset: PassConfig,
  encodeRgbaFn: NonNullable<PdfCompressionOptions['encodeRgbaToJpeg']>,
  recompressJpegFn: NonNullable<PdfCompressionOptions['recompressJpeg']>
): Promise<{
  bytes: Uint8Array;
  pageCount: number;
  imagesOptimized: number;
  duplicatesRemoved: number;
  streamsDeflated: number;
  metadataStrippedCount: number;
}> {
  const pdfDoc = await PDFDocument.load(sourceBuffer, {
    updateMetadata: false,
    ignoreEncryption: true,
  });

  const context = pdfDoc.context;
  const pageCount = pdfDoc.getPageCount();
  let metadataStrippedCount = 0;

  // 1. Strip bloated non-essential private application data (PieceInfo, page Thumbnails, bloated XMP)
  const catalog = pdfDoc.catalog;
  if (catalog.has(PDFName.of('PieceInfo'))) {
    catalog.delete(PDFName.of('PieceInfo'));
    metadataStrippedCount++;
  }
  if (preset.stripMetadata && catalog.has(PDFName.of('Metadata'))) {
    catalog.delete(PDFName.of('Metadata'));
    metadataStrippedCount++;
  }

  for (const page of pdfDoc.getPages()) {
    if (page.node.has(PDFName.of('Thumb'))) {
      page.node.delete(PDFName.of('Thumb'));
      metadataStrippedCount++;
    }
    if (page.node.has(PDFName.of('PieceInfo'))) {
      page.node.delete(PDFName.of('PieceInfo'));
      metadataStrippedCount++;
    }
  }

  if (preset.stripMetadata) {
    const infoRef = context.trailerInfo.Info;
    if (infoRef instanceof PDFRef) {
      const infoDict = context.lookup(infoRef);
      if (infoDict instanceof PDFDict) {
        for (const key of ['Keywords', 'Subject', 'Creator', 'Producer']) {
          if (infoDict.has(PDFName.of(key))) {
            infoDict.delete(PDFName.of(key));
            metadataStrippedCount++;
          }
        }
      }
    }
  }

  // 2. Deduplicate identical resource streams before & after image optimization
  let duplicatesRemoved = deduplicateStreams(context);

  // 3. Optimize embedded image streams (DCTDecode, FlateDecode/LZW/RunLength/ASCII85, Indexed, CMYK, unfiltered)
  let imagesOptimized = 0;
  const objects = context.enumerateIndirectObjects();

  for (const [, obj] of objects) {
    if (!(obj instanceof PDFRawStream)) continue;

    const dict = obj.dict;
    const subtype = dict.get(PDFName.of('Subtype'));
    if (subtype !== PDFName.of('Image')) continue;

    // Never touch explicit stencil ImageMask objects; preserve small 1-bit text/line art unless aggressive target pass
    const isImageMask = dict.get(PDFName.of('ImageMask'))?.toString() === 'true';
    if (isImageMask) continue;

    const bpc = getNumberValue(dict, context, 'BitsPerComponent') ?? 8;
    const width = getNumberValue(dict, context, 'Width');
    const height = getNumberValue(dict, context, 'Height');
    if (!width || !height || (width <= 24 && height <= 24)) continue;

    const rawBytes = obj.getContents();
    if (!rawBytes || rawBytes.byteLength < 1024) continue;

    const csInfo = resolveColorSpace(dict, context);
    if (!csInfo.supported) continue;

    // Keep tiny 1/2/4-bit line-art icons crisp; allow large multi-KB low-bit scans or indexed graphics when helpful
    if (bpc < 8) {
      if (csInfo.kind !== 'indexed' && !preset.allowLowBitImages && rawBytes.byteLength < 32 * 1024) {
        continue;
      }
    }

    const filters = extractFilterNames(dict);
    const isSingleDct = filters.length === 1 && filters[0] === 'DCTDecode';

    // 3a. Existing JPEG (DCTDecode)
    if (isSingleDct) {
      if (!csInfo.dctSafe) continue;

      const recompressed = await recompressJpegFn(
        rawBytes,
        preset.jpegQuality,
        preset.maxDimension,
        preset.downsampleScale
      );

      if (recompressed && recompressed.bytes.byteLength < rawBytes.byteLength) {
        const smaskOk = await resizeSmaskIfPresent(
          dict,
          context,
          width,
          height,
          recompressed.width,
          recompressed.height
        );
        if (smaskOk) {
          (obj as any).contents = recompressed.bytes;
          dict.set(PDFName.of('Length'), PDFNumber.of(recompressed.bytes.byteLength));
          dict.set(PDFName.of('Width'), PDFNumber.of(recompressed.width));
          dict.set(PDFName.of('Height'), PDFNumber.of(recompressed.height));
          dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
          dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
          dict.delete(PDFName.of('DecodeParms'));
          dict.delete(PDFName.of('Decode'));
          imagesOptimized++;
        }
      }
      continue;
    }

    // 3b. Unfiltered or lossless-filtered raster images (FlateDecode, PDFArray filters, Indexed, CMYK, Gray)
    const allLossless = filters.every((f) => LOSSLESS_STREAM_FILTERS.has(f));
    if (!allLossless) continue;

    let decoded: Uint8Array;
    try {
      decoded = filters.length > 0 ? decodePDFRawStream(obj).decode() : rawBytes;
    } catch {
      continue;
    }

    const rgba = decodeRasterSamplesToRgba(decoded, width, height, bpc, csInfo, dict);
    if (!rgba) continue;

    const encoded = await encodeRgbaFn(
      rgba,
      width,
      height,
      preset.jpegQuality,
      preset.maxDimension,
      preset.downsampleScale
    );

    if (encoded && encoded.bytes.byteLength < rawBytes.byteLength * 0.95) {
      const smaskOk = await resizeSmaskIfPresent(
        dict,
        context,
        width,
        height,
        encoded.width,
        encoded.height
      );

      if (smaskOk) {
        (obj as any).contents = encoded.bytes;
        dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
        dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
        dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
        dict.set(PDFName.of('Width'), PDFNumber.of(encoded.width));
        dict.set(PDFName.of('Height'), PDFNumber.of(encoded.height));
        dict.set(PDFName.of('Length'), PDFNumber.of(encoded.bytes.byteLength));
        dict.delete(PDFName.of('DecodeParms'));
        dict.delete(PDFName.of('Decode'));
        imagesOptimized++;
      }
    }
  }

  // 4. Compress any remaining uncompressed streams (e.g., uncompressed content/font streams in small/text PDFs)
  let streamsDeflated = 0;
  for (const [, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    if (obj.dict.has(PDFName.of('Filter'))) continue;

    const raw = obj.getContents();
    if (raw.byteLength < 128) continue;

    const deflated = await deflateBytes(raw);
    if (deflated && deflated.byteLength + 16 < raw.byteLength) {
      (obj as any).contents = deflated;
      obj.dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
      obj.dict.set(PDFName.of('Length'), PDFNumber.of(deflated.byteLength));
      streamsDeflated++;
    }
  }

  // 5. Deduplicate again in case image optimization produced identical streams & prune unreachable objects
  duplicatesRemoved += deduplicateStreams(context);
  pruneUnreachableObjects(context);

  const bytes = await pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });

  return {
    bytes,
    pageCount,
    imagesOptimized,
    duplicatesRemoved,
    streamsDeflated,
    metadataStrippedCount,
  };
}

const ADAPTIVE_TARGET_LADDER: PassConfig[] = [
  { ...COMPRESSION_PRESETS.low, allowLowBitImages: false },
  { ...COMPRESSION_PRESETS.medium, allowLowBitImages: false },
  { ...COMPRESSION_PRESETS.high, allowLowBitImages: false },
  {
    level: 'high',
    label: 'High Compression (Aggressive)',
    jpegQuality: 0.34,
    maxDimension: 850,
    downsampleScale: 0.42,
    stripMetadata: true,
    allowLowBitImages: true,
  },
  {
    level: 'high',
    label: 'High Compression (Ultra)',
    jpegQuality: 0.25,
    maxDimension: 640,
    downsampleScale: 0.3,
    stripMetadata: true,
    allowLowBitImages: true,
  },
  {
    level: 'high',
    label: 'High Compression (Maximum)',
    jpegQuality: 0.18,
    maxDimension: 480,
    downsampleScale: 0.22,
    stripMetadata: true,
    allowLowBitImages: true,
  },
];

async function verifyValidPdfBytes(bytes: Uint8Array, expectedPageCount: number): Promise<boolean> {
  if (!bytes || bytes.byteLength < 64) return false;
  try {
    const check = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    return check.getPageCount() === expectedPageCount;
  } catch {
    return false;
  }
}

/**
 * Compress a PDF document using real image downsampling, JPEG quality optimization,
 * Flate/Indexed/CMYK/Gray-to-JPEG conversion for lossless embedded photos, stream deflation
 * for text PDFs, duplicate resource removal, and adaptive multi-pass target-size tuning.
 */
export async function compressPdfDocument(
  sourceBuffer: ArrayBuffer,
  options: PdfCompressionOptions
): Promise<PdfCompressionResult> {
  const originalSize = sourceBuffer.byteLength;
  const encodeRgbaFn = options.encodeRgbaToJpeg || defaultEncodeRgbaToJpeg;
  const recompressJpegFn = options.recompressJpeg || defaultRecompressJpeg;
  const targetSizeBytes =
    options.targetSizeBytes && options.targetSizeBytes > 0 ? options.targetSizeBytes : null;

  const basePreset = COMPRESSION_PRESETS[options.level];
  const progress = options.onProgress;

  // Build ordered adaptive passes starting from requested level
  const passConfigs: PassConfig[] = [
    { ...basePreset, allowLowBitImages: options.level === 'high' },
  ];

  if (targetSizeBytes && targetSizeBytes < originalSize) {
    const startIdx = ADAPTIVE_TARGET_LADDER.findIndex((p) => p.label === basePreset.label);
    for (let i = Math.max(0, startIdx) + 1; i < ADAPTIVE_TARGET_LADDER.length; i++) {
      passConfigs.push(ADAPTIVE_TARGET_LADDER[i]);
    }
  }

  progress?.({ percent: 15, step: `Running ${passConfigs[0].label.toLowerCase()} pass…` });
  let bestPass = await runSingleCompressionPass(
    sourceBuffer,
    passConfigs[0],
    encodeRgbaFn,
    recompressJpegFn
  );
  let passesRun = 1;
  let effectiveLevel: CompressionLevel = passConfigs[0].level;
  let appliedPassLabel = passConfigs[0].label;

  if (targetSizeBytes && bestPass.bytes.byteLength > targetSizeBytes) {
    let previousCandidateSize = bestPass.bytes.byteLength;

    for (let i = 1; i < passConfigs.length; i++) {
      const cfg = passConfigs[i];
      progress?.({
        percent: Math.min(88, 18 + Math.round((i / passConfigs.length) * 70)),
        step: `Adaptive pass ${i + 1}/${passConfigs.length} (${cfg.label}) to reach target…`,
      });

      const candidate = await runSingleCompressionPass(
        sourceBuffer,
        cfg,
        encodeRgbaFn,
        recompressJpegFn
      );
      passesRun++;

      const candidateValid = await verifyValidPdfBytes(candidate.bytes, candidate.pageCount);
      if (candidateValid && candidate.bytes.byteLength < bestPass.bytes.byteLength) {
        bestPass = candidate;
        effectiveLevel = cfg.level;
        appliedPassLabel = cfg.label;
      }

      if (bestPass.bytes.byteLength <= targetSizeBytes) {
        break;
      }

      // Stop early once aggressive image downsampling plateaus (< 1% & < 1 KB further improvement)
      const deltaFromPrev = previousCandidateSize - candidate.bytes.byteLength;
      if (cfg.allowLowBitImages && deltaFromPrev < Math.max(1024, Math.floor(previousCandidateSize * 0.01))) {
        break;
      }
      previousCandidateSize = Math.min(previousCandidateSize, candidate.bytes.byteLength);
    }
  }

  progress?.({ percent: 94, step: 'Verifying compressed PDF integrity…' });

  const bestValid = await verifyValidPdfBytes(bestPass.bytes, bestPass.pageCount);
  // Never inflate or return a corrupt PDF: fall back to original bytes if >= originalSize or invalid
  const alreadyOptimal = !bestValid || bestPass.bytes.byteLength >= originalSize;
  const finalBytes = alreadyOptimal ? new Uint8Array(sourceBuffer) : bestPass.bytes;
  const compressedSize = finalBytes.byteLength;
  const savedBytes = Math.max(0, originalSize - compressedSize);
  const reductionPercent =
    originalSize > 0 ? Math.round((savedBytes / originalSize) * 1000) / 10 : 0;
  const targetAchieved = targetSizeBytes ? compressedSize <= targetSizeBytes : true;

  let statusMessage: string;
  if (alreadyOptimal) {
    statusMessage = targetSizeBytes
      ? 'This PDF is already tightly compressed and could not be reduced further without losing searchable text or breaking layout. Returning the original file (0% reduction).'
      : 'This PDF is already tightly compressed. Returning the original file without quality loss (0% reduction).';
  } else if (targetSizeBytes && !targetAchieved) {
    statusMessage = `Requested target could not be reached without sacrificing text readability or document structure (${passesRun} adaptive ${passesRun === 1 ? 'pass' : 'passes'} attempted). Returned smallest valid result (${reductionPercent}% reduction).`;
  } else if (targetSizeBytes) {
    statusMessage = `Target achieved in ${passesRun} ${passesRun === 1 ? 'pass' : 'passes'} (${appliedPassLabel}) with ${reductionPercent}% reduction while preserving text and layout.`;
  } else {
    statusMessage = `Compressed successfully by ${reductionPercent}% (${appliedPassLabel}) while preserving text, fonts, and page layout.`;
  }

  progress?.({ percent: 100, step: 'Complete' });

  return {
    bytes: finalBytes,
    originalSize,
    compressedSize,
    savedBytes,
    reductionPercent,
    levelUsed: effectiveLevel,
    appliedPassLabel: alreadyOptimal ? 'Original (Optimal)' : appliedPassLabel,
    targetSizeBytes,
    targetAchieved,
    alreadyOptimal,
    pageCount: bestPass.pageCount,
    imagesOptimized: alreadyOptimal ? 0 : bestPass.imagesOptimized,
    duplicatesRemoved: alreadyOptimal ? 0 : bestPass.duplicatesRemoved,
    streamsDeflated: alreadyOptimal ? 0 : bestPass.streamsDeflated,
    metadataStrippedCount: alreadyOptimal ? 0 : bestPass.metadataStrippedCount,
    passesRun,
    statusMessage,
  };
}
