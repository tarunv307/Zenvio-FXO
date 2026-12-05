import * as pdfjsLib from 'pdfjs-dist';
import type {
  ExtractedGraphicRegion,
  ExtractedTable,
  ExtractedTextBlock,
  ExtractedTextItem,
  RenderedPdfPage,
} from './types';

// Ensure worker is configured cleanly in browser environments
if (typeof window !== 'undefined') {
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    } catch {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
    }
  }
}

/**
 * Load a PDF document from an ArrayBuffer or Uint8Array.
 */
export async function loadPdfDocument(
  data: ArrayBuffer | Uint8Array
): Promise<pdfjsLib.PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
  });
  return await loadingTask.promise;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    clamp(r).toString(16).padStart(2, '0') +
    clamp(g).toString(16).padStart(2, '0') +
    clamp(b).toString(16).padStart(2, '0')
  ).toUpperCase();
}

function normalizePdfColorArg(colorArg: unknown): string | undefined {
  if (typeof colorArg === 'string') {
    const clean = colorArg.trim().replace(/^#/, '').toUpperCase();
    if (/^[0-9A-F]{6}$/.test(clean)) return clean;
    if (/^[0-9A-F]{3}$/.test(clean)) {
      return clean
        .split('')
        .map((c) => c + c)
        .join('');
    }
  }
  if (Array.isArray(colorArg) || colorArg instanceof Uint8ClampedArray) {
    if (colorArg.length >= 3) {
      const r = Number(colorArg[0]);
      const g = Number(colorArg[1]);
      const b = Number(colorArg[2]);
      const scale = r <= 1 && g <= 1 && b <= 1 ? 255 : 1;
      return rgbToHex(r * scale, g * scale, b * scale);
    }
  }
  return undefined;
}

function resolveFontMetadata(
  internalFontName: string | undefined,
  page: pdfjsLib.PDFPageProxy,
  styles?: Record<string, { fontFamily?: string }>
): { fontFamily: string; bold: boolean; italic: boolean; rawFontName?: string } {
  let rawName = '';
  if (internalFontName) {
    try {
      const fontObj = (page as any).commonObjs?.get?.(internalFontName);
      if (fontObj?.name && typeof fontObj.name === 'string') {
        rawName = fontObj.name;
      }
    } catch {
      // Font object might not be loaded yet; fallback to textContent.styles below
    }
  }

  const styleFamily = internalFontName ? styles?.[internalFontName]?.fontFamily || '' : '';
  const combined = `${rawName} ${styleFamily}`.trim();
  const cleanRaw = rawName.replace(/^[A-Z]{6}\+/, '');
  const lower = combined.toLowerCase();

  const bold =
    /\b(bold|semibold|semi-bold|demibold|demi|heavy|black|extrabold|700|800|900)\b|[-_,](bd|b|bold|semibold)/i.test(
      lower
    );
  const italic = /\b(italic|oblique|slant)\b|[-_,](it|ob|i)\b/i.test(lower);

  let fontFamily = 'Calibri';
  if (/times|serif|garamond|cambria|palatino|baskerville/i.test(lower) && !/sans/i.test(lower)) {
    fontFamily = /georgia/i.test(lower) ? 'Georgia' : 'Times New Roman';
  } else if (/courier|consolas|mono|menlo|fira.?code|jetbrains/i.test(lower)) {
    fontFamily = 'Courier New';
  } else if (/arial|helvetica/i.test(lower)) {
    fontFamily = 'Arial';
  } else if (/calibri/i.test(lower)) {
    fontFamily = 'Calibri';
  } else if (/segoe/i.test(lower)) {
    fontFamily = 'Segoe UI';
  } else if (/verdana/i.test(lower)) {
    fontFamily = 'Verdana';
  } else if (/tahoma/i.test(lower)) {
    fontFamily = 'Tahoma';
  } else if (/trebuchet/i.test(lower)) {
    fontFamily = 'Trebuchet MS';
  } else if (/inter|roboto|open.?sans|lato|montserrat|poppins|nunito|work.?sans/i.test(lower)) {
    // Strip weight/style suffix while keeping exact readable font name if installed locally
    const familyBase = cleanRaw.split(/[-_,]/)[0]?.trim();
    fontFamily = familyBase && familyBase.length >= 3 ? familyBase : 'Calibri';
  } else if (cleanRaw) {
    const familyBase = cleanRaw.split(/[-_,]/)[0]?.trim();
    if (familyBase && !/^g_d\d+/i.test(familyBase)) {
      fontFamily = familyBase;
    }
  }

  return { fontFamily, bold, italic, rawFontName: cleanRaw || internalFontName };
}

/**
 * Sample true foreground text color and local background color directly from the rendered canvas.
 * Falls back cleanly if canvas isn't available.
 */
function sampleTextColorsFromCanvas(
  ctx: CanvasRenderingContext2D | null,
  canvasWidth: number,
  canvasHeight: number,
  scale: number,
  xPt: number,
  yPt: number,
  wPt: number,
  hPt: number
): { color?: string; bgColor?: string } {
  if (!ctx || canvasWidth <= 0 || canvasHeight <= 0 || wPt <= 0 || hPt <= 0) {
    return {};
  }

  const px = Math.max(0, Math.floor(xPt * scale));
  const py = Math.max(0, Math.floor(yPt * scale));
  const pw = Math.max(2, Math.min(canvasWidth - px, Math.ceil(wPt * scale)));
  const ph = Math.max(2, Math.min(canvasHeight - py, Math.ceil(hPt * scale)));
  if (pw <= 1 || ph <= 1) return {};

  // Sample 2px padded region so outer ring represents local background
  const pad = Math.max(2, Math.round(scale * 2));
  const rx = Math.max(0, px - pad);
  const ry = Math.max(0, py - pad);
  const rw = Math.min(canvasWidth - rx, pw + pad * 2);
  const rh = Math.min(canvasHeight - ry, ph + pad * 2);

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(rx, ry, rw, rh).data;
  } catch {
    return {};
  }

  // Average perimeter pixels as local background estimate
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgCnt = 0;
  for (let yy = 0; yy < rh; yy++) {
    for (let xx = 0; xx < rw; xx++) {
      if (yy === 0 || yy === rh - 1 || xx === 0 || xx === rw - 1) {
        const i = (yy * rw + xx) * 4;
        bgR += data[i];
        bgG += data[i + 1];
        bgB += data[i + 2];
        bgCnt++;
      }
    }
  }
  if (bgCnt === 0) return {};
  bgR /= bgCnt;
  bgG /= bgCnt;
  bgB /= bgCnt;
  const bgColor = rgbToHex(bgR, bgG, bgB);

  // Collect inner pixels and rank by distance from background color to find solid glyph ink
  const candidates: { dist: number; r: number; g: number; b: number }[] = [];
  const stepY = ph > 28 ? 2 : 1;
  const stepX = pw > 120 ? 2 : 1;
  for (let yy = pad; yy < rh - pad; yy += stepY) {
    for (let xx = pad; xx < rw - pad; xx += stepX) {
      const i = (yy * rw + xx) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      if (dist > 14) {
        candidates.push({ dist, r, g, b });
      }
    }
  }

  if (candidates.length === 0) {
    return { bgColor };
  }

  candidates.sort((a, b) => b.dist - a.dist);
  const topCount = Math.max(1, Math.min(candidates.length, Math.ceil(candidates.length * 0.25)));
  let fgR = 0;
  let fgG = 0;
  let fgB = 0;
  for (let k = 0; k < topCount; k++) {
    fgR += candidates[k].r;
    fgG += candidates[k].g;
    fgB += candidates[k].b;
  }

  return {
    color: rgbToHex(fgR / topCount, fgG / topCount, fgB / topCount),
    bgColor,
  };
}

function sampleDominantPageBgColor(ctx: CanvasRenderingContext2D | null, w: number, h: number): string {
  if (!ctx || w < 4 || h < 4) return 'FFFFFF';
  try {
    const pts: [number, number][] = [
      [2, 2],
      [w - 3, 2],
      [2, h - 3],
      [w - 3, h - 3],
      [Math.floor(w * 0.5), 2],
    ];
    let r = 0;
    let g = 0;
    let b = 0;
    for (const [px, py] of pts) {
      const d = ctx.getImageData(px, py, 1, 1).data;
      r += d[0];
      g += d[1];
      b += d[2];
    }
    return rgbToHex(r / pts.length, g / pts.length, b / pts.length);
  } catch {
    return 'FFFFFF';
  }
}

/**
 * Render a single PDF page to an off-screen HTML5 Canvas at crisp high DPI.
 */
export async function renderPageToCanvas(
  page: pdfjsLib.PDFPageProxy,
  scale = 2.0
): Promise<{
  canvas: HTMLCanvasElement;
  dataUrl: string;
  width: number;
  height: number;
  renderScale: number;
}> {
  const baseVp = page.getViewport({ scale: 1.0 });
  const maxSide = Math.max(baseVp.width, baseVp.height) || 1;
  // Cap maximum canvas dimension at 2600px to keep huge poster PDFs fast and within memory limits
  const effectiveScale = Math.min(scale, 2600 / maxSide);

  const viewport = page.getViewport({ scale: effectiveScale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const renderContext: any = {
    canvasContext: ctx,
    viewport,
    canvas,
  };

  await page.render(renderContext).promise;
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);

  return {
    canvas,
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    renderScale: effectiveScale,
  };
}

/**
 * Extract embedded raster image regions and vector rectangle shapes using pdf.js operator list,
 * cropping images from the rendered high-DPI canvas at exact viewport-transformed coordinates.
 */
async function extractPageGraphics(
  page: pdfjsLib.PDFPageProxy,
  viewport: pdfjsLib.PageViewport,
  renderedCanvas: HTMLCanvasElement | null,
  renderScale: number,
  pageBgHex: string
): Promise<ExtractedGraphicRegion[]> {
  const graphics: ExtractedGraphicRegion[] = [];
  let opList: { fnArray: number[]; argsArray: any[] };
  try {
    opList = await page.getOperatorList();
  } catch {
    return graphics;
  }

  const OPS = pdfjsLib.OPS;
  const Util = pdfjsLib.Util;
  const ctx = renderedCanvas?.getContext('2d', { willReadFrequently: true }) || null;

  interface GState {
    ctm: number[];
    fillColor: string;
    strokeColor: string;
    lineWidth: number;
  }

  const stack: GState[] = [];
  let state: GState = {
    ctm: [1, 0, 0, 1, 0, 0],
    fillColor: '000000',
    strokeColor: '000000',
    lineWidth: 1,
  };

  const toViewportRect = (x0: number, y0: number, x1: number, y1: number) => {
    const m = Util.transform(viewport.transform, state.ctm);
    const applyAffine = (x: number, y: number): [number, number] => [
      m[0] * x + m[2] * y + m[4],
      m[1] * x + m[3] * y + m[5],
    ];
    const corners = [
      applyAffine(x0, y0),
      applyAffine(x1, y0),
      applyAffine(x0, y1),
      applyAffine(x1, y1),
    ];
    const xs = corners.map((c) => c[0]);
    const ys = corners.map((c) => c[1]);
    const minX = Math.max(0, Math.min(...xs));
    const maxX = Math.min(viewport.width, Math.max(...xs));
    const minY = Math.max(0, Math.min(...ys));
    const maxY = Math.min(viewport.height, Math.max(...ys));
    return {
      x: minX,
      y: minY,
      width: Math.max(0, maxX - minX),
      height: Math.max(0, maxY - minY),
    };
  };

  const seenBoxes = new Set<string>();

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i];

    if (fn === OPS.save) {
      stack.push({
        ctm: [...state.ctm],
        fillColor: state.fillColor,
        strokeColor: state.strokeColor,
        lineWidth: state.lineWidth,
      });
    } else if (fn === OPS.restore) {
      const prev = stack.pop();
      if (prev) state = prev;
    } else if (fn === OPS.transform && Array.isArray(args) && args.length === 6) {
      state.ctm = Util.transform(state.ctm, args);
    } else if (fn === OPS.setLineWidth && Array.isArray(args)) {
      state.lineWidth = Number(args[0]) || 1;
    } else if (fn === OPS.setFillRGBColor && Array.isArray(args)) {
      const hex = normalizePdfColorArg(args[0] ?? args);
      if (hex) state.fillColor = hex;
    } else if (fn === OPS.setStrokeRGBColor && Array.isArray(args)) {
      const hex = normalizePdfColorArg(args[0] ?? args);
      if (hex) state.strokeColor = hex;
    } else if (fn === OPS.setFillGray && Array.isArray(args)) {
      const g = Number(args[0]);
      const v = g <= 1 ? g * 255 : g;
      state.fillColor = rgbToHex(v, v, v);
    } else if (fn === OPS.setStrokeGray && Array.isArray(args)) {
      const g = Number(args[0]);
      const v = g <= 1 ? g * 255 : g;
      state.strokeColor = rgbToHex(v, v, v);
    } else if (fn === OPS.setFillCMYKColor && Array.isArray(args) && args.length >= 4) {
      const [c, m, y, k] = args.map(Number);
      state.fillColor = rgbToHex(
        255 * (1 - c) * (1 - k),
        255 * (1 - m) * (1 - k),
        255 * (1 - y) * (1 - k)
      );
    } else if (
      fn === OPS.paintImageXObject ||
      fn === OPS.paintInlineImageXObject ||
      fn === OPS.paintImageMaskXObject
    ) {
      const box = toViewportRect(0, 0, 1, 1);
      if (box.width < 10 || box.height < 10) continue;

      const dedupKey = `img:${Math.round(box.x)}:${Math.round(box.y)}:${Math.round(box.width)}:${Math.round(box.height)}`;
      if (seenBoxes.has(dedupKey)) continue;
      seenBoxes.add(dedupKey);

      if (renderedCanvas && ctx) {
        const sx = Math.max(0, Math.floor(box.x * renderScale));
        const sy = Math.max(0, Math.floor(box.y * renderScale));
        const sw = Math.min(renderedCanvas.width - sx, Math.ceil(box.width * renderScale));
        const sh = Math.min(renderedCanvas.height - sy, Math.ceil(box.height * renderScale));
        if (sw >= 8 && sh >= 8) {
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = sw;
          cropCanvas.height = sh;
          const cropCtx = cropCanvas.getContext('2d');
          if (cropCtx) {
            cropCtx.drawImage(renderedCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
            graphics.push({
              type: 'image',
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              imageDataUrl: cropCanvas.toDataURL('image/png'),
            });
          }
        }
      }
    } else if (fn === OPS.constructPath && Array.isArray(args) && args.length >= 3) {
      const pathOp = args[0];
      const minMax = args[2];
      const isFill =
        pathOp === OPS.fill ||
        pathOp === OPS.eoFill ||
        pathOp === OPS.fillStroke ||
        pathOp === OPS.eoFillStroke ||
        pathOp === OPS.closeFillStroke ||
        pathOp === OPS.closeEOFillStroke;
      const isStroke =
        pathOp === OPS.stroke ||
        pathOp === OPS.closeStroke ||
        pathOp === OPS.fillStroke ||
        pathOp === OPS.eoFillStroke ||
        pathOp === OPS.closeFillStroke ||
        pathOp === OPS.closeEOFillStroke;

      if (!isFill && !isStroke) continue;
      if (!Array.isArray(minMax) || minMax.length < 4) continue;

      const [minX, minY, maxX, maxY] = minMax;
      const box = toViewportRect(minX, minY, maxX, maxY);
      const area = box.width * box.height;
      const pageArea = viewport.width * viewport.height;

      // Keep colored panels/cards/dividers/lines; skip tiny glyph paths (< 12pt wide/tall except divider lines) or blank full-page background
      const isLineShape =
        (box.width >= 20 && box.height <= 4) || (box.height >= 20 && box.width <= 4);
      if (!isLineShape && (box.width < 12 || box.height < 8 || area < 120)) continue;
      if (area >= pageArea * 0.94 && isFill && state.fillColor === pageBgHex) continue;

      const dedupKey = `shp:${Math.round(box.x)}:${Math.round(box.y)}:${Math.round(box.width)}:${Math.round(box.height)}`;
      if (seenBoxes.has(dedupKey)) continue;
      seenBoxes.add(dedupKey);

      graphics.push({
        type: 'shape',
        x: box.x,
        y: box.y,
        width: Math.max(1, box.width),
        height: Math.max(1, box.height),
        fillColor: isFill ? state.fillColor : undefined,
        strokeColor: isStroke ? state.strokeColor : undefined,
        lineWidthPt: isStroke ? Math.max(0.5, state.lineWidth) : 0,
      });
    }
  }

  return graphics.slice(0, 60);
}

/**
 * Extract raw text items with accurate viewport-transformed coordinates, font styling,
 * rotation, and real rendered colors from a PDF page.
 */
export async function extractPageText(
  page: pdfjsLib.PDFPageProxy,
  viewport: pdfjsLib.PageViewport,
  renderedCanvas?: HTMLCanvasElement | null,
  renderScale = 1.0
): Promise<ExtractedTextItem[]> {
  const textContent = await page.getTextContent();
  const styles = (textContent as any).styles as Record<string, { fontFamily?: string }> | undefined;
  const canvasCtx = renderedCanvas?.getContext('2d', { willReadFrequently: true }) || null;
  const items: ExtractedTextItem[] = [];

  for (const item of textContent.items) {
    if ('str' in item && typeof item.str === 'string') {
      // Transform item coordinates directly via viewport.transform so MediaBox offsets & page rotations work cleanly
      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const fontSize = Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 12;
      const rotationRad = Math.atan2(tx[1], tx[0]);
      const rotationDeg = Math.round((rotationRad * 180) / Math.PI);

      const x = Math.max(0, Math.min(viewport.width, tx[4]));
      const yFromTop = Math.max(0, Math.min(viewport.height, tx[5] - fontSize * 0.85));
      const width = Math.max(4, (item.width || item.str.length * fontSize * 0.5) * viewport.scale);
      const height = Math.max(fontSize * 0.9, (item.height || fontSize) * viewport.scale);

      const fontMeta = resolveFontMetadata(item.fontName, page, styles);
      let color: string | undefined;
      let bgColor: string | undefined;

      if (item.str.trim().length > 0 && renderedCanvas && canvasCtx) {
        const sampled = sampleTextColorsFromCanvas(
          canvasCtx,
          renderedCanvas.width,
          renderedCanvas.height,
          renderScale,
          x,
          yFromTop,
          width,
          height
        );
        color = sampled.color;
        bgColor = sampled.bgColor;
      }

      items.push({
        text: item.str,
        x,
        y: yFromTop,
        width,
        height,
        fontSize,
        fontFamily: fontMeta.fontFamily,
        rawFontName: fontMeta.rawFontName,
        bold: fontMeta.bold,
        italic: fontMeta.italic,
        color,
        bgColor,
        rotationDeg: Math.abs(rotationDeg) > 3 ? rotationDeg : 0,
        hasEol: item.hasEOL,
      });
    }
  }

  return items;
}

/**
 * Group raw text items into column-aware blocks while preserving inline formatting,
 * colors, alignments, and line spacing.
 */
export function groupTextIntoBlocks(
  items: ExtractedTextItem[],
  pageWidth: number,
  _pageHeight: number
): ExtractedTextBlock[] {
  if (items.length === 0) return [];

  const cleanItems = items.filter((it) => it.text.trim().length > 0);
  if (cleanItems.length === 0) return [];

  // Sort items primarily by Y (top to bottom), then X (left to right)
  const sorted = [...cleanItems].sort((a, b) => {
    const yDiff = a.y - b.y;
    const tol = Math.min(a.fontSize, b.fontSize) * 0.45;
    if (Math.abs(yDiff) > Math.max(3, tol)) return yDiff;
    return a.x - b.x;
  });

  const avgFontSize = sorted.reduce((acc, it) => acc + it.fontSize, 0) / sorted.length;

  // Step 1: Assemble visual horizontal runs ONLY within the same column (avoid merging across wide column gaps!)
  interface LineRun {
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    fontFamily?: string;
    color?: string;
    bgColor?: string;
    bold: boolean;
    italic: boolean;
    rotationDeg: number;
    text: string;
    spans: ExtractedTextItem[];
  }

  const lineRuns: LineRun[] = [];
  for (const item of sorted) {
    const last = lineRuns[lineRuns.length - 1];
    const sameRow =
      last &&
      Math.abs(item.y - last.y) <= Math.max(3.5, Math.min(item.fontSize, last.fontSize) * 0.45) &&
      (item.rotationDeg || 0) === last.rotationDeg;

    // Horizontal gap threshold prevents merging two separate columns on the same horizontal row!
    const gapX = last ? item.x - (last.x + last.width) : 999;
    const maxInlineGap = last ? Math.max(last.fontSize * 1.9, 24) : 0;

    if (sameRow && gapX >= -last.fontSize * 0.5 && gapX <= maxInlineGap) {
      const needsSpace = gapX > last.fontSize * 0.16 && !last.text.endsWith(' ') && !item.text.startsWith(' ');
      last.text += (needsSpace ? ' ' : '') + item.text;
      last.width = Math.max(last.width, item.x + item.width - last.x);
      last.height = Math.max(last.height, item.height);
      last.spans.push(item);
      if (item.fontSize > last.fontSize) {
        last.fontSize = item.fontSize;
        last.fontFamily = item.fontFamily;
      }
      if (!last.color && item.color) last.color = item.color;
    } else {
      lineRuns.push({
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        fontSize: item.fontSize,
        fontFamily: item.fontFamily,
        color: item.color,
        bgColor: item.bgColor,
        bold: Boolean(item.bold),
        italic: Boolean(item.italic),
        rotationDeg: item.rotationDeg || 0,
        text: item.text,
        spans: [item],
      });
    }
  }

  // Mark short aligned multi-column table runs so Step 2 preserves distinct table rows cleanly
  const tabularIndices = new Set<number>();
  {
    const rowBuckets: number[][] = [];
    for (let k = 0; k < lineRuns.length; k++) {
      const r = lineRuns[k];
      const bucket = rowBuckets[rowBuckets.length - 1];
      if (bucket && Math.abs(r.y - lineRuns[bucket[0]].y) <= Math.max(5, r.fontSize * 0.5)) {
        bucket.push(k);
      } else {
        rowBuckets.push([k]);
      }
    }
    for (let b = 0; b < rowBuckets.length; b++) {
      const currRow = rowBuckets[b];
      if (currRow.length < 2 || currRow.length > 8) continue;
      const allShort = currRow.every((idx) => lineRuns[idx].text.trim().length < 55);
      if (!allShort) continue;

      const neighbors = [rowBuckets[b - 1], rowBuckets[b + 1]].filter(
        (nb): nb is number[] => Boolean(nb && nb.length >= 2 && nb.length <= 8)
      );
      const alignedWithNeighbor = neighbors.some((nb) => {
        const yDist = Math.abs(lineRuns[nb[0]].y - lineRuns[currRow[0]].y);
        if (yDist > 45) return false;
        let matches = 0;
        for (const ci of currRow) {
          if (nb.some((ni) => Math.abs(lineRuns[ni].x - lineRuns[ci].x) <= 24)) {
            matches++;
          }
        }
        return matches >= 2;
      });

      if (alignedWithNeighbor) {
        currRow.forEach((idx) => tabularIndices.add(idx));
      }
    }
  }

  // Step 2: Merge stacked vertical lines belonging to the same aligned column/paragraph
  const blocks: ExtractedTextBlock[] = [];
  const used = new Uint8Array(lineRuns.length);

  for (let i = 0; i < lineRuns.length; i++) {
    if (used[i]) continue;
    used[i] = 1;

    const head = lineRuns[i];
    const group: LineRun[] = [head];

    let curBottom = head.y + head.height;
    let curX = head.x;
    let curRight = head.x + head.width;
    let totalGap = 0;
    let gapCount = 0;

    const headIsHeading = head.fontSize > avgFontSize * 1.28 || (head.bold && head.fontSize >= avgFontSize * 1.08 && head.text.length < 90);

    if (!headIsHeading && !tabularIndices.has(i)) {
      for (let j = i + 1; j < lineRuns.length; j++) {
        if (used[j] || tabularIndices.has(j)) continue;
        const next = lineRuns[j];

        const vGap = next.y - curBottom;
        if (vGap > head.fontSize * 1.85) break; // sorted roughly top-to-bottom; stop early when far below
        if (vGap < -head.fontSize * 0.4) continue;

        const sameFontSize = Math.abs(next.fontSize - head.fontSize) <= Math.max(2.0, head.fontSize * 0.16);
        if (!sameFontSize || next.rotationDeg !== head.rotationDeg) continue;

        // Do not swallow bullet list items together into one blob unless both are non-bullets
        const isNextBullet = /^[\u2022•\-\*\u25AA]\s/.test(next.text.trim());
        const isHeadBullet = /^[\u2022•\-\*\u25AA]\s/.test(head.text.trim());
        if (isNextBullet && !isHeadBullet) continue;
        if (isNextBullet && isHeadBullet) continue; // keep distinct list bullets separate

        // Column alignment match: either left-aligned, center-aligned, or right-aligned within column
        const leftMatch = Math.abs(next.x - curX) <= Math.max(22, head.fontSize * 1.8);
        const centerDiff = Math.abs(next.x + next.width / 2 - (curX + (curRight - curX) / 2));
        const rightDiff = Math.abs(next.x + next.width - curRight);
        const horizontalOverlap = Math.min(curRight, next.x + next.width) - Math.max(curX, next.x);

        if (
          (leftMatch || centerDiff <= 18 || rightDiff <= 18) &&
          horizontalOverlap >= -head.fontSize
        ) {
          used[j] = 1;
          group.push(next);
          totalGap += Math.max(0, next.y - group[group.length - 2].y);
          gapCount++;
          curBottom = Math.max(curBottom, next.y + next.height);
          curX = Math.min(curX, next.x);
          curRight = Math.max(curRight, next.x + next.width);
        }
      }
    }

    const minX = Math.min(...group.map((g) => g.x));
    const maxR = Math.max(...group.map((g) => g.x + g.width));
    const minY = Math.min(...group.map((g) => g.y));
    const maxB = Math.max(...group.map((g) => g.y + g.height));
    const blockW = Math.max(12, maxR - minX);
    const blockH = Math.max(head.fontSize, maxB - minY);

    // Infer alignment cleanly
    let alignment: 'left' | 'center' | 'right' = 'left';
    const blockCenter = minX + blockW / 2;
    if (group.length === 1 && pageWidth > 0) {
      const distFromPageCenter = Math.abs(blockCenter - pageWidth / 2);
      if (distFromPageCenter <= pageWidth * 0.06 && minX > pageWidth * 0.14) {
        alignment = 'center';
      } else if (minX > pageWidth * 0.62 && maxR > pageWidth * 0.78) {
        alignment = 'right';
      }
    } else if (group.length > 1) {
      const leftSpread = Math.max(...group.map((g) => g.x)) - Math.min(...group.map((g) => g.x));
      const rightSpread =
        Math.max(...group.map((g) => g.x + g.width)) - Math.min(...group.map((g) => g.x + g.width));
      const centerSpread =
        Math.max(...group.map((g) => g.x + g.width / 2)) -
        Math.min(...group.map((g) => g.x + g.width / 2));
      if (centerSpread < leftSpread * 0.5 && centerSpread < 12) {
        alignment = 'center';
      } else if (rightSpread < leftSpread * 0.5 && rightSpread < 12) {
        alignment = 'right';
      }
    }

    const lines = group.map((g) => g.text);
    const lineItems = group.map((g) => g.spans);
    const isListItem = /^[\u2022•\-\*\u25AA]\s/.test(lines[0].trim());

    blocks.push({
      text: lines.join('\n'),
      x: minX,
      y: minY,
      width: blockW,
      height: blockH,
      fontSize: head.fontSize,
      fontFamily: head.fontFamily,
      color: head.color,
      bgColor: head.bgColor,
      bold: head.bold,
      italic: head.italic,
      alignment,
      lineHeightPt: gapCount > 0 ? totalGap / gapCount : head.fontSize * 1.2,
      rotationDeg: head.rotationDeg,
      isHeading: headIsHeading,
      isListItem,
      lines,
      lineItems,
    });
  }

  return blocks;
}

/**
 * Inspect a PDF document and return summary metadata, first page thumbnail,
 * page dimensions, and whether it has digital text.
 */
export async function inspectPdfDocument(buffer: ArrayBuffer): Promise<{
  pageCount: number;
  firstPageWidthPt: number;
  firstPageHeightPt: number;
  aspectRatio: number;
  thumbnailDataUrl: string;
  pageThumbnails: string[];
  hasDigitalText: boolean;
  totalTextLength: number;
}> {
  const pdfDoc = await loadPdfDocument(buffer);
  const pageCount = pdfDoc.numPages;

  if (pageCount === 0) {
    throw new Error('PDF has no pages');
  }

  const firstPage = await pdfDoc.getPage(1);
  const viewport = firstPage.getViewport({ scale: 1.0 });
  const widthPt = viewport.width;
  const heightPt = viewport.height;
  const aspectRatio = widthPt / (heightPt || 1);

  const renderThumb = async (p: pdfjsLib.PDFPageProxy) => {
    const thumbViewport = p.getViewport({ scale: 0.45 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(thumbViewport.width));
    canvas.height = Math.max(1, Math.floor(thumbViewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await p.render({ canvasContext: ctx, viewport: thumbViewport, canvas } as any).promise;
    }
    return canvas.toDataURL('image/jpeg', 0.85);
  };

  const firstThumb = await renderThumb(firstPage);
  const pageThumbnails: string[] = [firstThumb];
  const previewLimit = Math.min(pageCount, 8);
  for (let pNum = 2; pNum <= previewLimit; pNum++) {
    const page = await pdfDoc.getPage(pNum);
    pageThumbnails.push(await renderThumb(page));
  }

  const textContent = await firstPage.getTextContent();
  let totalChars = 0;
  for (const item of textContent.items) {
    if ('str' in item) {
      totalChars += item.str.trim().length;
    }
  }

  return {
    pageCount,
    firstPageWidthPt: widthPt,
    firstPageHeightPt: heightPt,
    aspectRatio,
    thumbnailDataUrl: firstThumb,
    pageThumbnails,
    hasDigitalText: totalChars > 25,
    totalTextLength: totalChars,
  };
}

/**
 * Detect aligned multi-column table regions cleanly from extracted page items.
 */
export function detectTablesFromBlocks(blocks: ExtractedTextBlock[]): {
  tables: ExtractedTable[];
  consumedBlocks: Set<ExtractedTextBlock>;
} {
  const tables: ExtractedTable[] = [];
  const consumedBlocks = new Set<ExtractedTextBlock>();
  const singleLineCells = blocks.filter(
    (b) => b.lines.length === 1 && !b.isHeading && b.text.length < 70
  );
  if (singleLineCells.length < 4) return { tables, consumedBlocks };

  // Bucket single-line cells by vertical Y rows (tolerance 7pt)
  const sorted = [...singleLineCells].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: ExtractedTextBlock[][] = [];
  for (const cell of sorted) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(cell.y - lastRow[0].y) <= Math.max(7, cell.fontSize * 0.6)) {
      lastRow.push(cell);
    } else {
      rows.push([cell]);
    }
  }

  // Find consecutive runs of >= 2 rows each having >= 2 separated cells at shared X positions
  let runStart = -1;
  const flushRun = (start: number, end: number) => {
    if (end - start + 1 < 2) return;
    const runRows = rows.slice(start, end + 1).map((r) => [...r].sort((a, b) => a.x - b.x));
    const maxCols = Math.max(...runRows.map((r) => r.length));
    if (maxCols < 2 || maxCols > 8) return;

    // Collect canonical column X anchors
    const anchors: number[] = [];
    for (const r of runRows) {
      for (const c of r) {
        if (!anchors.some((ax) => Math.abs(ax - c.x) <= 22)) {
          anchors.push(c.x);
        }
      }
    }
    anchors.sort((a, b) => a - b);
    if (anchors.length < 2 || anchors.length > 8) return;

    const tableRows = runRows.map((r) => {
      const cells = anchors.map(() => ({ text: '' }));
      for (const item of r) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let k = 0; k < anchors.length; k++) {
          const d = Math.abs(anchors[k] - item.x);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = k;
          }
        }
        cells[bestIdx].text = cells[bestIdx].text
          ? `${cells[bestIdx].text} ${item.text}`
          : item.text;
        consumedBlocks.add(item);
      }
      return cells;
    });

    const allCells = runRows.flat();
    const minX = Math.min(...allCells.map((c) => c.x));
    const maxR = Math.max(...allCells.map((c) => c.x + c.width));
    const minY = Math.min(...allCells.map((c) => c.y));
    const maxB = Math.max(...allCells.map((c) => c.y + c.height));

    tables.push({
      rows: tableRows,
      x: minX,
      y: minY,
      width: Math.max(40, maxR - minX),
      height: Math.max(20, maxB - minY),
    });
  };

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const looksTabular = r.length >= 2 && r.length <= 8;
    const prev = i > 0 ? rows[i - 1] : null;
    const closeVertically = prev ? r[0].y - (prev[0].y + prev[0].height) < 36 : false;

    if (looksTabular) {
      if (runStart === -1) {
        runStart = i;
      } else if (!closeVertically) {
        flushRun(runStart, i - 1);
        runStart = i;
      }
    } else {
      if (runStart !== -1) {
        flushRun(runStart, i - 1);
        runStart = -1;
      }
    }
  }
  if (runStart !== -1) {
    flushRun(runStart, rows.length - 1);
  }

  return { tables, consumedBlocks };
}

/**
 * Process and extract a full page with rendered canvas, text colors, font styles, graphics, and tables.
 */
export async function processFullPdfPage(
  page: pdfjsLib.PDFPageProxy,
  pageNumber: number,
  scale = 2.0
): Promise<RenderedPdfPage> {
  const unscaledViewport = page.getViewport({ scale: 1.0 });
  const { canvas, dataUrl, renderScale } = await renderPageToCanvas(page, scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pageBgColor = sampleDominantPageBgColor(ctx, canvas.width, canvas.height);

  const textItems = await extractPageText(page, unscaledViewport, canvas, renderScale);
  const textBlocks = groupTextIntoBlocks(textItems, unscaledViewport.width, unscaledViewport.height);
  const graphics = await extractPageGraphics(page, unscaledViewport, canvas, renderScale, pageBgColor);
  const { tables } = detectTablesFromBlocks(textBlocks);

  let totalChars = 0;
  for (const it of textItems) {
    totalChars += it.text.trim().length;
  }

  return {
    pageNumber,
    widthPt: unscaledViewport.width,
    heightPt: unscaledViewport.height,
    aspectRatio: unscaledViewport.width / (unscaledViewport.height || 1),
    canvas,
    imageDataUrl: dataUrl,
    pageBgColor,
    textItems,
    textBlocks,
    graphics,
    tables,
    hasDigitalText: totalChars > 20,
    totalTextLength: totalChars,
  };
}
